"use server";

import { updateTag } from "next/cache";
import { requireOwner } from "@/lib/auth";
import { dropImage, saveImage } from "@/lib/images";

export type SettingsState = { error?: string; ok?: boolean; fields?: Record<string, string> };
const texts = ["legal_name", "contact_email", "phone", "hours", "booking_url", "linkedin_url", "disclaimer", "lead_email"] as const;

export async function saveSettings(_: SettingsState, form: FormData): Promise<SettingsState> {
  const { db } = await requireOwner();
  const row: Record<string, unknown> = {}, fields: Record<string, string> = {};
  for (const k of texts) row[k] = String(form.get(k) ?? "").trim() || null;
  for (const k of ["contact_email", "lead_email"]) if (row[k] && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(row[k]))) fields[k] = "Enter an email like name@company.com.";
  for (const k of ["booking_url", "linkedin_url"]) if (row[k] && !URL.canParse(String(row[k])) || (row[k] && !String(row[k]).startsWith("https://"))) fields[k] = "Enter a full address that starts with https://";
  if (!row.disclaimer) fields.disclaimer = "This can’t be empty.";
  row.legal_approved = form.get("legal_approved") === "on";
  row.leads_open = form.get("leads_open") === "on";
  if (row.leads_open && (!row.legal_name || !row.lead_email)) fields.leads_open = "First name who is responsible for people’s details, and where new leads are sent.";
  else if (row.leads_open && !row.legal_approved) fields.leads_open = "First approve the legal pages below, so people can read the privacy page before they send their details.";

  const { data: before } = await db.from("site_settings").select("team_photo_id").single();
  const file = form.get("team_photo_id"), alt = String(form.get("team_photo_id__alt") ?? "").trim();
  const remove = form.get("team_photo_id__remove") === "on";
  const hasFile = file instanceof File && file.size > 0;
  if ((hasFile || (before?.team_photo_id && !remove)) && (alt.length < 3 || alt.length > 300)) fields.team_photo_id = "Describe the photo in a few words, for people who can’t see it.";
  if (Object.keys(fields).length) return { error: "Please fix the marked fields.", fields };

  let added: string | undefined;
  if (hasFile) {
    try {
      row.team_photo_id = added = await saveImage(db, file, alt);
    } catch {
      return { error: "Please fix the marked fields.", fields: { team_photo_id: "That file couldn’t be read. Use a JPG, PNG or WebP picture." } };
    }
  } else if (remove) row.team_photo_id = null;
  else if (before?.team_photo_id) await db.from("media").update({ alt }).eq("id", before.team_photo_id);

  const { data, error } = await db.from("site_settings").update(row).eq("id", true).select("id");
  if (error || !data.length) {
    await dropImage(db, added);
    console.error("Settings not saved:", error?.message);
    return { error: "That wasn’t saved. Please check the text isn’t too long and try again." };
  }
  if ("team_photo_id" in row) await dropImage(db, before?.team_photo_id);
  updateTag("content");
  return { ok: true };
}
