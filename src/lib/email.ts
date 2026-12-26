import "server-only";
import { secretDb } from "./supabase";

export const siteUrl = () => (process.env.SITE_URL ?? "https://apricottally.com").replace(/\/$/, "");

const { RESEND_API_KEY: key, EMAIL_FROM: from, RESEND_API_URL: api = "https://api.resend.com" } = process.env;

/** Until an email service is connected, sign-in uses the authenticator app, so nobody is locked out. */
export const emailReady = () => Boolean(key && from);

export async function sendEmail(to: string, subject: string, text: string) {
  if (!key || !from) throw new Error("Email isn't set up yet.");
  const res = await fetch(`${api}/emails`, {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject: subject.replace(/[\r\n]+/g, " ").slice(0, 150), text }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`The email service answered ${res.status}.`);
}

/** Tells the team about a lead. The lead is already saved, so a failure here is recorded, never lost. */
export async function alertTeam(leadId: string, subject: string, lines: [string, unknown][]) {
  const db = secretDb();
  let ok = false;
  try {
    const { data } = await db.from("site_settings").select("lead_email").single();
    if (!data?.lead_email) throw new Error("There is no address for leads yet.");
    const text = [...lines.filter(([, v]) => v != null && v !== "").map(([k, v]) => `${k}: ${v}`), "", `Open it: ${siteUrl()}/admin/leads/${leadId}`].join("\n");
    await sendEmail(data.lead_email, subject, text);
    ok = true;
  } catch (e) {
    console.error("Lead alert failed:", e instanceof Error ? e.message : e);
  }
  const { error } = await db.from("leads").update({ alert: ok ? "sent" : "failed" }).eq("id", leadId);
  if (error) console.error("Lead alert status not saved:", error.message);
}
