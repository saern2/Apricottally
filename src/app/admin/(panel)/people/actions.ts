"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { secretDb } from "@/lib/supabase";

type R = { error?: string; done?: string };

export async function invite(_: R, form: FormData): Promise<R> {
  await requireOwner();
  const name = String(form.get("name") ?? "").trim(), email = String(form.get("email") ?? "").trim().toLowerCase();
  const role = form.get("role") === "owner" ? "owner" : "editor";
  if (!name || name.length > 100 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter their name and an email like name@company.com." };
  const db = secretDb();
  const { data, error } = await db.auth.admin.inviteUserByEmail(email);
  if (error) {
    console.error("Invite failed:", error.message);
    return { error: error.code === "email_exists" ? "This person already has an account." : "The invite couldn’t be sent. Please try again." };
  }
  // Inviting the same address again resends the email and keeps the existing profile.
  const saved = await db.from("profiles").upsert({ id: data.user.id, name, email, role }, { ignoreDuplicates: true });
  if (saved.error) {
    console.error("Profile not saved:", saved.error.message);
    return { error: "The invite was sent, but their account isn’t ready. Invite them again to fix it." };
  }
  revalidatePath("/admin/people");
  return { done: `Invite sent to ${email}. The link lasts an hour.` };
}

async function change(id: string, values: { role?: string; active?: boolean }): Promise<R | void> {
  const { db } = await requireOwner();
  const { data, error } = await db.from("profiles").update(values).eq("id", id).select("id");
  if (error || !data.length) return { error: error?.code === "P0001" ? error.message : "That wasn’t saved. Please try again." };
  revalidatePath("/admin/people");
}
export const setRole = async (id: string, role: string) => change(id, { role: role === "owner" ? "owner" : "editor" });
export const setActive = async (id: string, active: boolean) => change(id, { active: active === true });

export async function resetMfa(id: string): Promise<R | void> {
  const { me } = await requireOwner();
  if (id === me.id) return { error: "Ask another owner to reset yours." };
  const mfa = secretDb().auth.admin.mfa;
  const { data, error } = await mfa.listFactors({ userId: id });
  if (error) return { error: "That didn’t work. Please try again." };
  for (const f of data.factors) if ((await mfa.deleteFactor({ id: f.id, userId: id })).error) return { error: "That didn’t work. Please try again." };
}
