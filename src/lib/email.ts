import "server-only";
import { secretDb } from "./supabase";

export const siteUrl = () => (process.env.SITE_URL ?? "https://apricottally.com").replace(/\/$/, "");

/** Tells the team about a lead. The lead is already saved, so a failure here is recorded, never lost. */
export async function alertTeam(leadId: string, subject: string, lines: [string, unknown][]) {
  const db = secretDb();
  let ok = false;
  try {
    const { data } = await db.from("site_settings").select("lead_email").single();
    const { RESEND_API_KEY: key, EMAIL_FROM: from, RESEND_API_URL: api = "https://api.resend.com" } = process.env;
    if (!key || !from || !data?.lead_email) throw new Error("Email isn't set up yet.");
    const text = [...lines.filter(([, v]) => v != null && v !== "").map(([k, v]) => `${k}: ${v}`), "", `Open it: ${siteUrl()}/admin/leads/${leadId}`].join("\n");
    const res = await fetch(`${api}/emails`, {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [data.lead_email], subject: subject.replace(/[\r\n]+/g, " ").slice(0, 150), text }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error(`The email service answered ${res.status}.`);
    ok = true;
  } catch (e) {
    console.error("Lead alert failed:", e instanceof Error ? e.message : e);
  }
  const { error } = await db.from("leads").update({ alert: ok ? "sent" : "failed" }).eq("id", leadId);
  if (error) console.error("Lead alert status not saved:", error.message);
}
