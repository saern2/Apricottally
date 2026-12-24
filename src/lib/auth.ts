import "server-only";
import { notFound, redirect } from "next/navigation";
import { cache } from "react";
import { userDb } from "./supabase";

export type Profile = { id: string; name: string; email: string; role: "owner" | "editor"; active: boolean };

export const getSession = cache(async () => {
  const db = await userDb();
  const { data } = await db.auth.getUser();
  if (!data.user) return null;
  const [{ data: level }, { data: profile }] = await Promise.all([
    db.auth.mfa.getAuthenticatorAssuranceLevel(),
    db.from("profiles").select("id, name, email, role, active").eq("id", data.user.id).maybeSingle<Profile>(),
  ]);
  return {
    db,
    user: data.user,
    profile,
    passedMfa: level?.currentLevel === "aal2",
    hasMfa: data.user.factors?.some((f) => f.status === "verified") ?? false,
  };
});

/** Every admin page and action starts here: signed in, active, and past the second step. */
export async function requireStaff() {
  const s = await getSession();
  if (!s) redirect("/admin/login");
  if (!s.profile?.active) redirect("/admin/login?off=1");
  if (!s.passedMfa) redirect("/admin/mfa");
  return { db: s.db, me: s.profile };
}

export async function requireOwner() {
  const s = await requireStaff();
  if (s.me.role !== "owner") notFound();
  return s;
}
