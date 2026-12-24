import { connection } from "next/server";
import { publicDb } from "@/lib/supabase";

/** For an uptime monitor: answers 200 only when the site can reach its database. */
export async function GET() {
  await connection();
  const { error } = await publicDb().from("site_settings").select("id").single();
  if (error) console.error("Health check failed:", error.message);
  return Response.json({ ok: !error }, { status: error ? 503 : 200, headers: { "Cache-Control": "no-store" } });
}
