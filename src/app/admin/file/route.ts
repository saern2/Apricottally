import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";

/** Opens a private file for one minute, for signed-in staff only. */
export async function GET(request: Request) {
  const { db } = await requireStaff();
  const q = new URL(request.url).searchParams;
  const path = q.get("path") ?? "";
  if (!/^[0-9a-f-]{36}\.(pdf|webp)$/.test(path)) return new Response("Not found", { status: 404 });
  const { data } = await db.storage.from(q.get("kind") === "pdf" ? "downloads" : "permissions").createSignedUrl(path, 60);
  if (!data) return new Response("Not found", { status: 404 });
  redirect(data.signedUrl);
}
