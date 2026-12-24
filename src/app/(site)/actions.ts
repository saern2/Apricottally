"use server";

import { z } from "zod";
import { underLimit, visitorIp } from "@/lib/limit";
import { secretDb } from "@/lib/supabase";
import { software } from "./software";

const Lead = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(100, "Keep this under 100 characters."),
  email: z.string().trim().max(200).regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "Enter an email like name@company.com."),
  doors: z.string().trim().regex(/^[1-9]\d{0,4}$/, "Enter a number of doors.").transform(Number),
  software: z.enum(software),
});
export type LeadState = { sent?: boolean; booking?: string | null; error?: string; fields?: Record<string, string> };

export async function sendLead(_: LeadState, form: FormData): Promise<LeadState> {
  const parsed = Lead.safeParse(Object.fromEntries(["name", "email", "doors", "software"].map((k) => [k, String(form.get(k) ?? "")])));
  if (!parsed.success) return { fields: Object.fromEntries(parsed.error.issues.map((i) => [String(i.path[0]), i.message]).reverse()) };
  if (form.get("website")) return { sent: true }; // Only bots fill in the hidden field.
  if (!(await underLimit(["lead", await visitorIp(), 5, 3600]))) return { error: "We’ve had several requests from you already. Please try again in an hour." };
  const db = secretDb();
  const { data: s } = await db.from("site_settings").select("leads_open, booking_url").single();
  if (!s?.leads_open) return { error: "This form isn’t open yet, so nothing was sent." };
  const { error } = await db.from("leads").insert({ ...parsed.data, source_page: "/" });
  if (error) {
    console.error("Lead not saved:", error.message);
    return { error: "That didn’t go through. Please try again." };
  }
  return { sent: true, booking: s.booking_url };
}
