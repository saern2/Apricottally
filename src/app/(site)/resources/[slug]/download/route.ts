import { underLimit, visitorIp } from "@/lib/limit";
import { secretDb } from "@/lib/supabase";

/** Opens a published PDF and counts it once per visitor per hour. */
export async function GET(_: Request, { params }: RouteContext<"/resources/[slug]/download">) {
  const { slug } = await params;
  const db = secretDb();
  const { data } = await db.from("resources").select("id, file_path, file_name").eq("slug", slug).eq("status", "published").maybeSingle();
  if (!data?.file_path) return new Response("Not found", { status: 404 });
  const { data: link } = await db.storage.from("downloads").createSignedUrl(data.file_path, 60, { download: data.file_name ?? true });
  if (!link) return new Response("That file isn't available right now.", { status: 503 });
  if (await underLimit(["download", `${data.id}|${await visitorIp()}`, 1, 3600])) await db.rpc("count_download", { p_id: data.id });
  return new Response(null, { status: 307, headers: { Location: link.signedUrl, "Cache-Control": "no-store" } });
}
