#!/usr/bin/env node
/**
 * Idempotent, resumable migration & verification script for all 164 Mushaf and
 * Qa'idah static assets into Cloudflare R2.
 *
 * Usage:
 *   # Copy missing/mismatched assets to R2 and verify all 164 + page 50:
 *   R2_ENDPOINT=... R2_BUCKET_NAME=... R2_ACCESS_KEY_ID=... R2_SECRET_ACCESS_KEY=... \
 *     node scripts/migrate-assets-to-r2.mjs
 *
 *   # Verify public R2 URLs only (no write credentials required):
 *   node scripts/migrate-assets-to-r2.mjs --verify-only
 */

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { AwsClient } from 'aws4fetch';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ASSETS_DIR = path.join(ROOT, 'src', 'assets');

const SOURCE_HOST = 'https://id-preview--5d990ba6-166f-491a-bd1b-b635584e3b15.lovable.app';
const R2_PUBLIC_BASE = (process.env.R2_PUBLIC_BASE || 'https://pub-8cc401943ebb49b7a5754805ddbf29ac.r2.dev').replace(/\/$/, '');
const MUSHAF_PREFIX = 'mushaf/digitalkhatt/v1';
const QAIDA_PREFIX = 'qaida/pages/v1';
const CACHE_CONTROL = 'public, max-age=31536000, immutable';
const CONCURRENCY = 4;
const MAX_RETRIES = 4;

const VERIFY_ONLY = process.argv.includes('--verify-only');

function collectManifest() {
  const items = [];

  // 1. 122 DigitalKhatt Mushaf bundles
  const dkDir = path.join(ASSETS_DIR, 'digitalkhatt');
  for (const name of fs.readdirSync(dkDir).sort()) {
    if (!name.endsWith('.asset.json')) continue;
    const pointer = JSON.parse(fs.readFileSync(path.join(dkDir, name), 'utf8'));
    const filename = name.replace(/\.asset\.json$/, '');
    items.push({
      label: filename,
      sourceUrl: `${SOURCE_HOST}${pointer.url}`,
      r2Key: `${MUSHAF_PREFIX}/${filename}`,
      publicUrl: `${R2_PUBLIC_BASE}/${MUSHAF_PREFIX}/${filename}`,
      expectedSize: pointer.size,
      contentType: pointer.content_type || 'application/gzip',
    });
  }

  // 2. Surah header font & Tajweed glyph coordinates
  for (const name of ['sura_names.woff2', 'tajweed_glyphs.json']) {
    const pointer = JSON.parse(fs.readFileSync(path.join(ASSETS_DIR, `${name}.asset.json`), 'utf8'));
    items.push({
      label: name,
      sourceUrl: `${SOURCE_HOST}${pointer.url}`,
      r2Key: `${MUSHAF_PREFIX}/${name}`,
      publicUrl: `${R2_PUBLIC_BASE}/${MUSHAF_PREFIX}/${name}`,
      expectedSize: pointer.size,
      contentType: pointer.content_type,
    });
  }

  // 3. 39 Qa'idah scans (canonical qaida-XX.webp filenames, stripping -clean)
  const qaidaDir = path.join(ASSETS_DIR, 'qaida');
  for (const name of fs.readdirSync(qaidaDir).sort()) {
    if (!name.endsWith('.asset.json')) continue;
    const pointer = JSON.parse(fs.readFileSync(path.join(qaidaDir, name), 'utf8'));
    const filename = name.replace(/\.asset\.json$/, '');
    items.push({
      label: filename,
      sourceUrl: `${SOURCE_HOST}${pointer.url}`,
      r2Key: `${QAIDA_PREFIX}/${filename}`,
      publicUrl: `${R2_PUBLIC_BASE}/${QAIDA_PREFIX}/${filename}`,
      expectedSize: pointer.size,
      contentType: pointer.content_type || 'image/webp',
    });
  }

  // 4. Qa'idah PDF
  const pdfName = 'qaida-noorania-markaz-al-furqan.pdf';
  const pdfPointer = JSON.parse(fs.readFileSync(path.join(ASSETS_DIR, `${pdfName}.asset.json`), 'utf8'));
  items.push({
    label: pdfName,
    sourceUrl: `${SOURCE_HOST}${pdfPointer.url}`,
    r2Key: `${QAIDA_PREFIX}/${pdfName}`,
    publicUrl: `${R2_PUBLIC_BASE}/${QAIDA_PREFIX}/${pdfName}`,
    expectedSize: pdfPointer.size,
    contentType: pdfPointer.content_type || 'application/pdf',
  });

  return items;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function withRetries(label, fn) {
  let lastErr;
  for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
    try {
      return await fn(attempt);
    } catch (err) {
      lastErr = err;
      if (attempt < MAX_RETRIES) {
        await sleep(500 * Math.pow(2, attempt - 1));
      }
    }
  }
  throw new Error(`${label} failed after ${MAX_RETRIES} attempts: ${lastErr?.message || lastErr}`);
}

async function headMatches(url, expectedSize, headers) {
  const res = await fetch(url, { method: 'HEAD', headers });
  if (!res.ok) return { ok: false, status: res.status, length: null };
  const lenHeader = res.headers.get('content-length');
  const length = lenHeader !== null ? Number(lenHeader) : null;
  const sizeOk = length === null || Number.isNaN(length) || length === expectedSize;
  return { ok: sizeOk, status: res.status, length };
}

function makeR2Client() {
  const endpoint = (process.env.R2_ENDPOINT || '').replace(/\/$/, '');
  const bucket = process.env.R2_BUCKET_NAME || '';
  const accessKeyId = process.env.R2_ACCESS_KEY_ID || '';
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY || '';
  const missing = [
    !endpoint && 'R2_ENDPOINT',
    !bucket && 'R2_BUCKET_NAME',
    !accessKeyId && 'R2_ACCESS_KEY_ID',
    !secretAccessKey && 'R2_SECRET_ACCESS_KEY',
  ].filter(Boolean);
  if (missing.length) {
    console.error(`Missing required environment variable(s): ${missing.join(', ')}`);
    console.error('Set them in your environment (or run with --verify-only to check public R2 URLs).');
    process.exit(1);
  }
  const aws = new AwsClient({ accessKeyId, secretAccessKey, service: 's3', region: 'auto' });
  const objectUrl = (key) =>
    `${endpoint}/${bucket}/${key.split('/').map(encodeURIComponent).join('/')}`;
  return { aws, objectUrl };
}

async function runPool(items, concurrency, worker) {
  let next = 0;
  const results = [];
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (next < items.length) {
      const idx = next++;
      results[idx] = await worker(items[idx], idx);
    }
  });
  await Promise.all(runners);
  return results;
}

async function verifyPage50() {
  const checks = [
    { edition: 'madani_1421', filename: 'new-madina-041.json.gz', expectOld: false },
    { edition: 'madani_1405', filename: 'old-madina-041.json.gz', expectOld: true },
  ];
  let allOk = true;
  for (const check of checks) {
    const url = `${R2_PUBLIC_BASE}/${MUSHAF_PREFIX}/${check.filename}`;
    try {
      const res = await fetch(url);
      if (!res.ok) {
        console.error(`[PAGE 50 FAIL] ${check.edition} (${url}) -> HTTP ${res.status}`);
        allOk = false;
        continue;
      }
      const buf = Buffer.from(await res.arrayBuffer());
      const isGzip = buf[0] === 0x1f && buf[1] === 0x8b;
      const text = isGzip ? zlib.gunzipSync(buf).toString('utf8') : buf.toString('utf8');
      const bundle = JSON.parse(text);
      const page50 = bundle['50'];
      const hasEngine = page50?.svg?.includes('data-engine="digitalkhatt"');
      const isOld = page50?.svg?.includes('data-layout="old-madina"');
      if (!page50 || page50.meta?.page !== 50 || !hasEngine || isOld !== check.expectOld) {
        console.error(`[PAGE 50 FAIL] ${check.edition} payload validation failed`);
        allOk = false;
      } else {
        console.log(`[PAGE 50 OK]   ${check.edition} (${check.filename}) — ${page50.svg.length} SVG bytes, gzip=${isGzip}`);
      }
    } catch (err) {
      console.error(`[PAGE 50 FAIL] ${check.edition}: ${err.message}`);
      allOk = false;
    }
  }
  return allOk;
}

async function main() {
  const items = collectManifest();
  const totalBytes = items.reduce((sum, i) => sum + (i.expectedSize || 0), 0);
  console.log(`Manifest: ${items.length} assets (${(totalBytes / 1024 / 1024).toFixed(1)} MB)`);
  console.log(`Mode: ${VERIFY_ONLY ? 'verify-only (public R2 HEAD + page 50 check)' : 'upload + verify'}`);
  console.log(`Public R2 base: ${R2_PUBLIC_BASE}`);

  const r2 = VERIFY_ONLY ? null : makeR2Client();
  let uploaded = 0;
  let skipped = 0;
  let verified = 0;
  const failures = [];

  await runPool(items, CONCURRENCY, async (item, idx) => {
    const tag = `[${String(idx + 1).padStart(3, ' ')}/${items.length}] ${item.r2Key}`;
    try {
      const existing = await headMatches(item.publicUrl, item.expectedSize);
      if (VERIFY_ONLY) {
        if (existing.ok) {
          verified++;
        } else {
          failures.push(`${tag} -> HTTP ${existing.status}${existing.length !== null ? ` (got ${existing.length}B, expected ${item.expectedSize}B)` : ''}`);
        }
        return;
      }

      if (existing.ok) {
        skipped++;
        verified++;
        console.log(`SKIP     ${tag} (${item.expectedSize}B already verified)`);
        return;
      }

      // Download from source with retries and exact byte-length validation
      const body = await withRetries(`download ${item.label}`, async () => {
        const res = await fetch(item.sourceUrl);
        if (!res.ok) throw new Error(`HTTP ${res.status} from ${item.sourceUrl}`);
        const buf = Buffer.from(await res.arrayBuffer());
        if (buf.byteLength !== item.expectedSize) {
          throw new Error(`size mismatch (got ${buf.byteLength}B, expected ${item.expectedSize}B)`);
        }
        return buf;
      });

      // Upload to R2 via signed S3 PUT (no Content-Encoding on .json.gz)
      await withRetries(`upload ${item.r2Key}`, async () => {
        const res = await r2.aws.fetch(r2.objectUrl(item.r2Key), {
          method: 'PUT',
          headers: {
            'Content-Type': item.contentType,
            'Cache-Control': CACHE_CONTROL,
            'Content-Length': String(body.byteLength),
          },
          body,
        });
        if (!res.ok) {
          const detail = await res.text().catch(() => '');
          throw new Error(`HTTP ${res.status} ${detail.slice(0, 200)}`);
        }
      });

      // Verify the public R2 URL serves HTTP 200 with matching Content-Length
      await withRetries(`verify ${item.r2Key}`, async () => {
        const check = await headMatches(item.publicUrl, item.expectedSize);
        if (!check.ok) {
          throw new Error(`public HEAD HTTP ${check.status} (got ${check.length}B, expected ${item.expectedSize}B)`);
        }
      });

      uploaded++;
      verified++;
      console.log(`UPLOADED ${tag} (${item.expectedSize}B)`);
    } catch (err) {
      failures.push(`${tag} -> ${err.message}`);
      console.error(`FAILED   ${tag}: ${err.message}`);
    }
  });

  console.log('\n--- Summary ---');
  if (!VERIFY_ONLY) {
    console.log(`Uploaded: ${uploaded}, Skipped (already present): ${skipped}`);
  }
  console.log(`Verified: ${verified}/${items.length}`);

  if (failures.length) {
    console.error(`Missing/failed: ${failures.length}`);
    for (const f of failures.slice(0, 15)) console.error(`  - ${f}`);
    if (failures.length > 15) console.error(`  ... and ${failures.length - 15} more`);
  }

  const page50Ok = await verifyPage50();
  if (failures.length || !page50Ok) {
    process.exit(1);
  }
  console.log('\nAll 164 assets and both page 50 editions verified on R2.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
