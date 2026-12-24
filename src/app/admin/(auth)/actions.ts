"use server";

import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { clearLimit, underLimit, visitorIp } from "@/lib/limit";
import { userDb } from "@/lib/supabase";

export type State = { error?: string; done?: string; qr?: string; secret?: string; factorId?: string };

const text = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const tooMany = "Too many attempts. Wait 15 minutes, then try again.";

export async function login(_: State, form: FormData): Promise<State> {
  const email = text(form, "email").toLowerCase();
  const password = String(form.get("password") ?? "");
  if (!email || !password) return { error: "Enter your email and password." };
  const ip = await visitorIp();
  const ok = await underLimit(["login", `${email}|${ip}`, 5, 900], ["login-ip", ip, 20, 900], ["login-email", email, 30, 3600]);
  if (!ok) return { error: tooMany };
  const db = await userDb();
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) return { error: "That email and password don’t match." };
  await clearLimit("login", `${email}|${ip}`);
  redirect("/admin/mfa");
}

/** First time only: creates the code for the person's authenticator app. */
export async function startMfa(): Promise<State> {
  const s = await getSession();
  if (!s?.profile?.active) redirect("/admin/login");
  if (s.hasMfa) redirect("/admin/mfa");
  for (const f of s.user.factors ?? []) await s.db.auth.mfa.unenroll({ factorId: f.id });
  const { data, error } = await s.db.auth.mfa.enroll({ factorType: "totp", issuer: "Apricot Tally", friendlyName: "Authenticator app" });
  if (error) return { error: "That didn’t work. Please try again." };
  return { qr: data.totp.qr_code, secret: data.totp.secret, factorId: data.id };
}

export async function verifyMfa(prev: State, form: FormData): Promise<State> {
  const s = await getSession();
  if (!s?.profile?.active) redirect("/admin/login");
  const code = text(form, "code").replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) return { ...prev, error: "Enter the 6 digits from your app." };
  if (!(await underLimit(["mfa", s.user.id, 6, 900]))) return { ...prev, error: tooMany };
  const factorId = s.user.factors?.find((f) => f.status === "verified")?.id ?? s.user.factors?.at(-1)?.id;
  if (!factorId) redirect("/admin/mfa");
  const { error } = await s.db.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) return { ...prev, error: "That code didn’t work. Use the newest one in your app." };
  await clearLimit("mfa", s.user.id);
  redirect(form.get("next") === "password" ? "/admin/new-password" : "/admin");
}

export async function forgot(_: State, form: FormData): Promise<State> {
  const email = text(form, "email").toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Enter an email like name@company.com." };
  if (!(await underLimit(["forgot", email, 3, 3600], ["forgot-ip", await visitorIp(), 10, 3600]))) return { error: "Too many requests. Try again in an hour." };
  const { error } = await (await userDb()).auth.resetPasswordForEmail(email);
  if (error) console.error("Password reset email failed:", error.message);
  // Same answer either way, so this can't be used to find out who has an account.
  return { done: "If that address has an account, a link is on its way. It works once and lasts an hour." };
}

/** The emailed link opens a page with a button, because some email scanners open links and would use it up. */
export async function useEmailLink(_: State, form: FormData): Promise<State> {
  const type = form.get("type") === "invite" ? "invite" : "recovery";
  if (!(await underLimit(["link", await visitorIp(), 20, 3600]))) return { error: tooMany };
  const db = await userDb();
  const { error } = await db.auth.verifyOtp({ type, token_hash: text(form, "token_hash") });
  if (error) return { error: "This link has expired or was already used. Ask for a new one." };
  redirect("/admin/new-password");
}

export async function setPassword(_: State, form: FormData): Promise<State> {
  const s = await getSession();
  if (!s?.profile?.active) redirect("/admin/login");
  if (s.hasMfa && !s.passedMfa) redirect("/admin/mfa?next=password");
  const password = String(form.get("password") ?? "");
  if (password.length < 12 || !/[a-z]/i.test(password) || !/\d/.test(password)) return { error: "Use at least 12 characters, with letters and a number." };
  if (password !== form.get("again")) return { error: "The two passwords don’t match." };
  const { error } = await s.db.auth.updateUser({ password });
  if (error) return { error: error.code === "same_password" ? "Choose a password you haven’t used here." : "That password wasn’t accepted. Try a longer one." };
  await s.db.auth.signOut({ scope: "others" });
  redirect("/admin");
}

export async function logout() {
  await (await userDb()).auth.signOut({ scope: "local" });
  redirect("/admin/login");
}
