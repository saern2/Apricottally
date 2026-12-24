"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireOwner, requireStaff } from "@/lib/auth";
import { isLeadStatus } from "@/lib/leads";

export async function setLeadStatus(id: string, status: string) {
  const { db } = await requireStaff();
  if (!isLeadStatus(status)) return { error: "Choose a status." };
  const { data, error } = await db.from("leads").update({ status }).eq("id", id).select("id");
  if (error || !data.length) return { error: "That wasn’t saved. Please try again." };
  revalidatePath("/admin/leads", "layout");
}

/** Someone has seen a lead whose email never arrived, so the warning can go. */
export async function clearAlert(id: string) {
  const { db } = await requireStaff();
  const { data, error } = await db.from("leads").update({ alert: "sent" }).eq("id", id).select("id");
  if (error || !data.length) return { error: "That wasn’t saved. Please try again." };
  revalidatePath("/admin/leads", "layout");
}

export async function addNote(id: string, _: { error?: string }, form: FormData): Promise<{ error?: string }> {
  const { db, me } = await requireStaff();
  const detail = String(form.get("note") ?? "").trim();
  if (!detail || detail.length > 3000) return { error: detail ? "Keep notes under 3,000 characters." : "Write a note first." };
  const { error } = await db.from("lead_events").insert({ lead_id: id, kind: "note", detail, actor: me.id });
  if (error) return { error: "That wasn’t saved. Please try again." };
  revalidatePath(`/admin/leads/${id}`);
  return {};
}

export async function deleteLead(id: string) {
  const { db } = await requireOwner();
  const { data, error } = await db.from("leads").delete().eq("id", id).select("id");
  if (error || !data.length) return { error: "That wasn’t deleted. Please try again." };
  redirect("/admin/leads");
}
