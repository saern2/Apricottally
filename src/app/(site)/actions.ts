"use server";

import { createHmac, timingSafeEqual } from "node:crypto";
import { after } from "next/server";
import { z } from "zod";
import { alertTeam } from "@/lib/email";
import { underLimit, visitorIp } from "@/lib/limit";
import { software, states } from "@/lib/options";
import { secretDb } from "@/lib/supabase";

const First = z.object({
  name: z.string().trim().min(1, "Enter your name.").max(100, "Keep this under 100 characters."),
  email: z.string().trim().max(200).regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, "Enter an email like name@company.com."),
  doors: z.string().trim().regex(/^[1-9]\d{0,4}$/, "Enter a number of doors.").transform(Number),
  software: z.enum(software, "Choose one from the list."),
});
const blank = (max: number) => z.string().trim().max(max, `Keep this under ${max.toLocaleString("en-US")} characters.`).transform((s) => s || null);
const Second = z.object({
  company: blank(160),
  state: z.union([z.literal("").transform(() => null), z.enum(states)], "Choose one from the list."),
  months_behind: z.string().trim().regex(/^\d{0,3}$/, "Enter a number, or leave it empty.").transform((s) => (s ? Number(s) : null)).refine((n) => n === null || n <= 240, "Enter a number up to 240."),
  current_setup: blank(1000),
  message: blank(3000),
});

export type LeadState = { step?: 2 | 3; ticket?: string; booking?: string | null; error?: string; fields?: Record<string, string> };

const read = (form: FormData, keys: string[]) => Object.fromEntries(keys.map((k) => [k, String(form.get(k) ?? "")]));
const problems = (e: z.ZodError) => Object.fromEntries(e.issues.map((i) => [String(i.path[0]), i.message]).reverse());

/** Step two may only add to the lead this visitor just created, for two hours. */
const sign = (body: string) => createHmac("sha256", process.env.SUPABASE_SECRET_KEY!).update(`lead:${body}`).digest("hex");
const makeTicket = (id: string) => { const body = `${id}.${Date.now() + 7_200_000}`; return `${body}.${sign(body)}`; };
function openTicket(ticket: string) {
  const [id, until, mark] = ticket.split(".");
  if (!id || !until || !mark || Number(until) < Date.now()) return null;
  const a = Buffer.from(mark), b = Buffer.from(sign(`${id}.${until}`));
  return a.length === b.length && timingSafeEqual(a, b) ? id : null;
}

function bookingLink(base: string | null, lead: { id: string; name: string; email: string }) {
  if (!base) return null;
  const url = new URL(base);
  url.searchParams.set("name", lead.name);
  url.searchParams.set("email", lead.email);
  url.searchParams.set("metadata[lead]", lead.id);
  return url.toString();
}

export async function sendLead(_: LeadState, form: FormData): Promise<LeadState> {
  const parsed = First.safeParse(read(form, ["name", "email", "doors", "software"]));
  if (!parsed.success) return { fields: problems(parsed.error) };
  if (form.get("website")) return { step: 3 }; // Only bots fill in the hidden field.
  if (!(await underLimit(["lead", await visitorIp(), 5, 3600]))) return { error: "We’ve had several requests from you already. Please try again in an hour." };
  const db = secretDb();
  const { data: s } = await db.from("site_settings").select("leads_open, booking_url").single();
  if (!s?.leads_open) return { error: "This form isn’t open yet, so nothing was sent." };
  const from = String(form.get("from") ?? "/");
  const { data, error } = await db.from("leads").insert({ ...parsed.data, source_page: /^\/[a-z0-9/-]{0,150}$/.test(from) ? from : "/" }).select("id").single();
  if (error) {
    console.error("Lead not saved:", error.message);
    return { error: "That didn’t go through. Please try again." };
  }
  const { name, email, doors, software: tool } = parsed.data;
  after(() => alertTeam(data.id, `New lead: ${name}, ${doors} doors`, [["Name", name], ["Email", email], ["Doors", doors], ["Software", tool]]));
  return { step: 2, ticket: makeTicket(data.id), booking: bookingLink(s.booking_url, { id: data.id, name, email }) };
}

export async function addDetails(prev: LeadState, form: FormData): Promise<LeadState> {
  const parsed = Second.safeParse(read(form, ["company", "state", "months_behind", "current_setup", "message"]));
  if (!parsed.success) return { ...prev, error: undefined, fields: problems(parsed.error) };
  const id = openTicket(prev.ticket ?? "");
  if (!id) return { ...prev, fields: undefined, error: "This page was open too long to add more. We still have your first details." };
  if (Object.values(parsed.data).every((v) => v === null)) return { step: 3, booking: prev.booking };
  const { data, error } = await secretDb().from("leads").update({ ...parsed.data, step: 2 }).eq("id", id).eq("step", 1).select("name");
  if (error) {
    console.error("Lead details not saved:", error.message);
    return { ...prev, fields: undefined, error: "That didn’t go through. Please try again. We still have your first details." };
  }
  const d = parsed.data;
  if (data.length) after(() => alertTeam(id, `More details from ${data[0].name}`, [["Company", d.company], ["State", d.state], ["Months behind", d.months_behind], ["Current setup", d.current_setup], ["Message", d.message]]));
  return { step: 3, booking: prev.booking };
}
