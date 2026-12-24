/** Minimal Cloudflare R2 (S3-compatible) helpers for server functions. */
import { AwsClient } from "aws4fetch";

export const R2_PREFIX = "r2:";

function client() {
  const endpoint = (process.env["R2_ENDPOINT"] ?? "").replace(/\/$/, "");
  const bucket = process.env["R2_BUCKET_NAME"] ?? "";
  const aws = new AwsClient({
    accessKeyId: process.env["R2_ACCESS_KEY_ID"] ?? "",
    secretAccessKey: process.env["R2_SECRET_ACCESS_KEY"] ?? "",
    service: "s3",
    region: "auto",
  });
  const objectUrl = (key: string) =>
    `${endpoint}/${bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;
  return { aws, objectUrl };
}

export async function r2Put(key: string, body: ArrayBuffer, contentType: string) {
  const { aws, objectUrl } = client();
  const res = await aws.fetch(objectUrl(key), {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body,
  });
  if (!res.ok) throw new Error(`Storage upload failed (${res.status})`);
}

export async function r2Delete(key: string) {
  const { aws, objectUrl } = client();
  const res = await aws.fetch(objectUrl(key), { method: "DELETE" });
  if (!res.ok && res.status !== 404) throw new Error(`Storage delete failed (${res.status})`);
}

/** Private read through the signed S3 API; returns null when missing. */
export async function r2GetText(key: string): Promise<string | null> {
  const { aws, objectUrl } = client();
  const res = await aws.fetch(objectUrl(key), { method: "GET" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Storage read failed (${res.status})`);
  return await res.text();
}
