"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { getSession, nextPage } from "@/lib/auth";
import { checkCode, dropStrayApps, removeApps, sendCode } from "@/lib/codes";
import { emailReady, sendEmail, siteUrl } from "@/lib/email";
import { clearLimit, underLimit, visitorIp } from "@/lib/limit";
import { secretDb, userDb } from "@/lib/supabase";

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
  const { data, error } = await db.auth.signInWithPassword({ email, password });
  if (error) return { error: "That email and password don’t match." };
  await clearLimit("login", `${email}|${ip}`);
  if (emailReady()) {
    const [{ data: token }, { data: profile }] = await Promise.all([
      db.auth.getClaims(data.session.access_token),
      db.from("profiles").select("email, active").eq("id", data.user.id).maybeSingle(),
    ]);
    // If the email fails, the next page offers to send it again.
    if (token && profile?.active) await sendCode({ sessionId: String(token.claims.session_id), userId: data.user.id, email: profile.email });
  }
  redirect("/admin/mfa");
}

export async function emailCode(): Promise<State> {
  const s = await getSession();
  if (!s?.profile?.active) redirect("/admin/login");
  if (s.passed) redirect("/admin");
  if (s.needsApp) redirect("/admin/mfa");
  const error = await sendCode({ sessionId: s.sessionId, userId: s.user.id, email: s.profile.email });
  return error ? { error } : { done: "A new code is on its way. Only the newest one works." };
}

export async function verifyCode(_: State, form: FormData): Promise<State> {
  const s = await getSession();
  if (!s?.profile?.active) redirect("/admin/login");
  const code = text(form, "code").replace(/\s/g, "");
  if (!/^\d{6}$/.test(code)) return { error: "Enter the 6 digits from the email." };
  if (!(await underLimit(["code", s.user.id, 10, 900]))) return { error: tooMany };
  if (!(await checkCode({ sessionId: s.sessionId, userId: s.user.id, email: s.profile.email }, code))) return { error: "That code didn’t work. Use the newest email, or send a new code." };
  await Promise.all([clearLimit("code", s.user.id), clearLimit("code-send", s.user.id), dropStrayApps(s.user.id, s.user.factors)]);
  redirect(nextPage(form.get("next")));
}

/** Someone may add an app once they've passed the email code, or as their first step while email isn't set up. */
const mayAddApp = (s: { passed: boolean }) => s.passed || !emailReady();

/** Creates the code to scan with an authenticator app. */
export async function startMfa(): Promise<State> {
  const s = await getSession();
  if (!s?.profile?.active) redirect("/admin/login");
  if (s.hasApp || !mayAddApp(s)) redirect("/admin/mfa");
  await dropStrayApps(s.user.id, s.user.factors);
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
  const factorId = (s.hasApp ? s.user.factors?.find((f) => f.status === "verified") : s.user.factors?.at(-1))?.id;
  if (!factorId || !(s.hasApp || mayAddApp(s))) redirect("/admin/mfa");
  const { error } = await s.db.auth.mfa.challengeAndVerify({ factorId, code });
  if (error) return { ...prev, error: "That code didn’t work. Use the newest one in your app." };
  if (!s.hasApp && (await secretDb().from("approved_apps").insert({ factor_id: factorId, user_id: s.user.id })).error) return { ...prev, error: "That didn’t work. Please try again." };
  await clearLimit("mfa", s.user.id);
  redirect(nextPage(form.get("next")));
}

export async function removeApp(): Promise<{ error?: string } | void> {
  const s = await getSession();
  if (!s?.passed || !s.profile?.active) redirect("/admin/login");
  if (!emailReady()) return { error: "Email codes aren’t switched on yet, so you still need the app." };
  if (!s.usedApp) redirect("/admin/mfa?by=app&next=security");
  if (!(await removeApps(s.user.id))) return { error: "That didn’t work. Please try again." };
  redirect("/admin/security");
}

export async function forgot(_: State, form: FormData): Promise<State> {
  const email = text(form, "email").toLowerCase();
  if (!/^\S+@\S+\.\S+$/.test(email)) return { error: "Enter an email like name@company.com." };
  if (!(await underLimit(["forgot", email, 3, 3600], ["forgot-ip", await visitorIp(), 10, 3600]))) return { error: "Too many requests. Try again in an hour." };
  // Sent after the answer, so the time it takes gives nothing away either.
  if (emailReady())
    after(async () => {
      const { data, error } = await secretDb().auth.admin.generateLink({ type: "recovery", email });
      if (error) return;
      const link = `${siteUrl()}/auth/confirm?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=recovery`;
      await sendEmail(email, "Reset your Apricot Tally password", `Someone asked to reset the password for this email address.\n\nChoose a new password: ${link}\n\nThe link works once and lasts an hour. If it wasn’t you, ignore this email and your password stays the same.`)
        .catch((e) => console.error("Password reset email failed:", e instanceof Error ? e.message : e));
    });
  else {
    const { error } = await (await userDb()).auth.resetPasswordForEmail(email);
    if (error) console.error("Password reset email failed:", error.message);
  }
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
  if (s.hasApp && !s.usedApp) redirect("/admin/mfa?by=app&next=password");
  const password = String(form.get("password") ?? "");
  if (password.length < 12 || !/[a-z]/i.test(password) || !/\d/.test(password)) return { error: "Use at least 12 characters, with letters and a number." };
  if (password !== form.get("again")) return { error: "The two passwords don’t match." };
  const { error } = await s.db.auth.updateUser({ password });
  if (error) return { error: error.code === "same_password" ? "Choose a password you haven’t used here." : "That password wasn’t accepted. Try a longer one." };
  await s.db.auth.signOut({ scope: "others" });
  if (!s.passed && emailReady()) await sendCode({ sessionId: s.sessionId, userId: s.user.id, email: s.profile.email });
  redirect("/admin");
}

export async function logout() {
  await (await userDb()).auth.signOut({ scope: "local" });
  redirect("/admin/login");
}
