"use server";

import { revalidatePath } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { siteUrl } from "@/lib/email";
import { secretDb } from "@/lib/supabase";

type R = { error?: string; link?: string };

/** Makes a private sign-up link instead of sending an email. Supabase refuses if they have already joined. */
async function inviteLink(email: string) {
  const { data, error } = await secretDb().auth.admin.generateLink({ type: "invite", email });
  if (error) {
    console.error("Invite link failed:", error.message);
    return { error: error.code === "email_exists" ? "This person already has an account." : "The link couldn’t be made. Please try again." };
  }
  return { id: data.user.id, link: `${siteUrl()}/auth/confirm?token_hash=${encodeURIComponent(data.properties.hashed_token)}&type=invite` };
}

export async function invite(_: R, form: FormData): Promise<R> {
  await requireOwner();
  const name = String(form.get("name") ?? "").trim(), email = String(form.get("email") ?? "").trim().toLowerCase();
  const role = form.get("role") === "owner" ? "owner" : "editor";
  if (!name || name.length > 100 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { error: "Enter their name and an email like name@company.com." };
  const made = await inviteLink(email);
  if (!made.link) return { error: made.error };
  // Inviting the same address again makes a new link and keeps the existing profile.
  const saved = await secretDb().from("profiles").upsert({ id: made.id, name, email, role }, { ignoreDuplicates: true });
  if (saved.error) {
    console.error("Profile not saved:", saved.error.message);
    return { error: "Their account isn’t ready yet. Please try again." };
  }
  revalidatePath("/admin/people");
  return { link: made.link };
}

/** A fresh link for someone who hasn't joined yet. The one before it stops working. */
export async function newLink(id: string): Promise<R> {
  const { db } = await requireOwner();
  const { data } = await db.from("profiles").select("email, active").eq("id", id).maybeSingle();
  if (!data?.active) return { error: "Switch this person on first." };
  const { error, link } = await inviteLink(data.email);
  return { error, link };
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
