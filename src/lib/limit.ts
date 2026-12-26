import "server-only";
import { createHmac } from "node:crypto";
import { headers } from "next/headers";
import { secretDb } from "./supabase";

/** Addresses are stored scrambled, never as plain text. */
export const scramble = (s: string) => createHmac("sha256", process.env.SUPABASE_SECRET_KEY!).update(s).digest("hex").slice(0, 32);

export async function visitorIp() {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
}

/** True while under every limit. If the check itself fails, the request is refused. */
export async function underLimit(...rules: [name: string, who: string, max: number, seconds: number][]) {
  const db = secretDb();
  const results = await Promise.all(
    rules.map(([name, who, max, seconds]) =>
      db.rpc("under_limit", { p_key: `${name}:${scramble(who)}`, p_max: max, p_seconds: seconds }),
    ),
  );
  for (const r of results) if (r.error) console.error("Rate limit check failed:", r.error.message);
  return results.every((r) => r.data === true);
}

export async function clearLimit(name: string, who: string) {
  await secretDb().from("rate_limits").delete().eq("key", `${name}:${scramble(who)}`);
}
