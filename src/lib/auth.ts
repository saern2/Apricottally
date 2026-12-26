import "server-only";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { userDb } from "./supabase";

export type Profile = { id: string; name: string; email: string; role: "owner" | "editor"; active: boolean };

export const getSession = cache(async () => {
  const db = await userDb();
  const { data } = await db.auth.getUser();
  if (!data.user) return null;
  const [{ data: token }, { data: step }, { data: profile }] = await Promise.all([
    db.auth.getClaims(),
    db.rpc("my_sign_in").single<{ passed: boolean; has_app: boolean; code_sent: boolean }>(),
    db.from("profiles").select("id, name, email, role, active").eq("id", data.user.id).maybeSingle<Profile>(),
  ]);
  return {
    db,
    user: data.user,
    profile,
    sessionId: String(token?.claims.session_id),
    /** Passed the second step, by email code or app. The database decides, and checks it again on every request. */
    passed: step?.passed === true,
    hasApp: step?.has_app === true,
    codeSent: step?.code_sent === true,
    /** Came in through an emailed link and has an app, so an email code isn't enough. */
    needsApp: step?.has_app === true && !token?.claims.amr?.some((m) => (typeof m === "string" ? m : m.method) === "password"),
    /** Used the authenticator app in this sign-in. */
    usedApp: token?.claims.aal === "aal2",
  };
});

/** Where to go after the second step. */
export const nextPage = (next: unknown) => (next === "password" ? "/admin/new-password" : next === "security" ? "/admin/security" : "/admin");

/** Every admin page and action starts here: signed in, active, and past the second step. */
export async function requireStaff() {
  const s = await getSession();
  if (!s) redirect("/admin/login");
  if (!s.profile?.active) redirect("/admin/login?off=1");
  if (!s.passed) redirect("/admin/mfa");
  return { ...s, me: s.profile };
}

export async function requireOwner() {
  const s = await requireStaff();
  if (s.me.role !== "owner") notFound();
  return s;
}
