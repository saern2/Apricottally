import "server-only";
import { randomInt } from "node:crypto";
import { sendEmail } from "./email";
import { scramble, underLimit } from "./limit";
import { secretDb } from "./supabase";

type Who = { sessionId: string; userId: string; email: string };
const sealed = (w: Who, code: string) => scramble(`${w.sessionId}:${code}`);

/** Emails a code that only works for this sign-in. Returns what went wrong, if anything. */
export async function sendCode(w: Who): Promise<string | undefined> {
  if (!(await underLimit(["code-send", w.userId, 5, 900]))) return "That’s a lot of codes. Wait 15 minutes, then try again.";
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  const table = secretDb().from("sign_in_codes");
  const row = { session_id: w.sessionId, user_id: w.userId, code: sealed(w, code), expires_at: new Date(Date.now() + 600_000).toISOString(), tries: 0, passed_at: null };
  try {
    const { error } = await table.upsert(row);
    if (error) throw new Error(error.message);
    await sendEmail(w.email, "Your Apricot Tally sign-in code", `Your sign-in code is ${code}\n\nIt works for 10 minutes. Never share it. We’ll never ask you for it.\n\nIf you didn’t just sign in, someone may know your password. Change it now.`);
  } catch (e) {
    console.error("Sign-in code not sent:", e instanceof Error ? e.message : e);
    await secretDb().from("sign_in_codes").delete().eq("session_id", w.sessionId);
    return "The email couldn’t be sent. Please try again in a minute.";
  }
}

export async function checkCode(w: Who, code: string) {
  const { data, error } = await secretDb().rpc("check_code", { p_session: w.sessionId, p_user: w.userId, p_code: sealed(w, code) });
  if (error) console.error("Sign-in code check failed:", error.message);
  return data === true;
}

/** Removes authenticator apps that were added without passing the second step first. */
export async function dropStrayApps(userId: string, factors: { id: string }[] = []) {
  const db = secretDb();
  const { data, error } = await db.from("approved_apps").select("factor_id").eq("user_id", userId);
  if (error) return;
  const known = new Set(data.map((a) => a.factor_id));
  for (const f of factors) if (!known.has(f.id)) await db.auth.admin.mfa.deleteFactor({ id: f.id, userId });
}

export async function removeApps(userId: string) {
  const db = secretDb();
  const { data, error } = await db.auth.admin.mfa.listFactors({ userId });
  if (error) return false;
  for (const f of data.factors) if ((await db.auth.admin.mfa.deleteFactor({ id: f.id, userId })).error) return false;
  return !(await db.from("approved_apps").delete().eq("user_id", userId)).error;
}
