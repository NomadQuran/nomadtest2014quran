/** Minimal Cloudflare R2 (S3-compatible) helpers shared by edge functions. */
import { AwsClient } from "https://esm.sh/aws4fetch@1.0.20";

export const R2_PREFIX = "r2:";

const endpoint = (Deno.env.get("R2_ENDPOINT") ?? "").replace(/\/$/, "");
const bucket = Deno.env.get("R2_BUCKET_NAME") ?? "";

const aws = new AwsClient({
  accessKeyId: Deno.env.get("R2_ACCESS_KEY_ID") ?? "",
  secretAccessKey: Deno.env.get("R2_SECRET_ACCESS_KEY") ?? "",
  service: "s3",
  region: "auto",
});

const objectUrl = (key: string) =>
  `${endpoint}/${bucket}/${key.split("/").map(encodeURIComponent).join("/")}`;

export async function r2Put(key: string, body: ArrayBuffer, contentType: string) {
  const res = await aws.fetch(objectUrl(key), {
    method: "PUT",
    headers: { "Content-Type": contentType },
    body,
  });
  if (!res.ok) throw new Error(`Storage upload failed (${res.status})`);
}

export async function r2Delete(key: string) {
  const res = await aws.fetch(objectUrl(key), { method: "DELETE" });
  if (!res.ok && res.status !== 404) throw new Error(`Storage delete failed (${res.status})`);
}

/** Private read through the signed S3 API; returns null when missing. */
export async function r2GetText(key: string): Promise<string | null> {
  const res = await aws.fetch(objectUrl(key), { method: "GET" });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Storage read failed (${res.status})`);
  return await res.text();
}
