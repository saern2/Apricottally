import "server-only";
import { randomUUID } from "node:crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import sharp from "sharp";

const allowed = ["jpeg", "png", "webp", "heif"];

/** Re-encodes the picture, which shrinks it and drops hidden data such as the location it was taken. */
export async function toWebp(file: File, size = 2000) {
  const input = sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 80_000_000 });
  const { format } = await input.metadata();
  if (!format || !allowed.includes(format)) throw new Error("format");
  return input
    .autoOrient()
    .resize({ width: size, height: size, fit: "inside", withoutEnlargement: true })
    .webp({ quality: 80 })
    .toBuffer({ resolveWithObject: true });
}

export async function saveImage(db: SupabaseClient, file: File, alt: string) {
  const { data, info } = await toWebp(file);
  const path = `${randomUUID()}.webp`;
  const up = await db.storage.from("media").upload(path, data, { contentType: "image/webp", cacheControl: "31536000" });
  if (up.error) throw up.error;
  const row = await db.from("media").insert({ path, alt, width: info.width, height: info.height }).select("id").single();
  if (row.error) {
    await db.storage.from("media").remove([path]);
    throw row.error;
  }
  return row.data.id as string;
}

/** Removes an image nobody uses any more. The database refuses if something still points at it. */
export async function dropImage(db: SupabaseClient, id: string | null | undefined) {
  if (!id) return;
  const { data } = await db.from("media").delete().eq("id", id).select("path").maybeSingle();
  if (data) await db.storage.from("media").remove([data.path]);
}

/** PDFs are kept as they are, after checking they really are PDFs. Proof can also be a picture. */
export async function saveFile(db: SupabaseClient, bucket: "downloads" | "permissions", file: File) {
  const raw = Buffer.from(await file.arrayBuffer());
  const pdf = raw.subarray(0, 5).toString("latin1") === "%PDF-";
  if (!pdf && bucket === "downloads") throw new Error("format");
  const body = pdf ? raw : (await toWebp(file, 2400)).data;
  const path = `${randomUUID()}.${pdf ? "pdf" : "webp"}`;
  const up = await db.storage.from(bucket).upload(path, body, { contentType: pdf ? "application/pdf" : "image/webp" });
  if (up.error) throw up.error;
  return path;
}
