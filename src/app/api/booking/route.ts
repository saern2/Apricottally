import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { alertTeam } from "@/lib/email";
import { secretDb } from "@/lib/supabase";

const Event = z.object({
  triggerEvent: z.string(),
  payload: z.object({
    uid: z.string().min(1).max(200),
    rescheduleUid: z.string().max(200).nullish(),
    startTime: z.iso.datetime({ offset: true }),
    attendees: z.array(z.object({ email: z.string().max(200), name: z.string().nullish() })).min(1),
    metadata: z.record(z.string(), z.unknown()).nullish(),
  }),
});
const uuid = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;

/** Cal.com tells us when a call is booked, moved or cancelled. The signature proves it really is Cal.com. */
export async function POST(request: Request) {
  const secret = process.env.CAL_WEBHOOK_SECRET;
  if (!secret) return new Response("Not set up", { status: 503 });
  const raw = await request.text();
  const given = Buffer.from(request.headers.get("x-cal-signature-256") ?? "");
  const wanted = Buffer.from(createHmac("sha256", secret).update(raw).digest("hex"));
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return new Response("Bad signature", { status: 401 });

  let json: unknown;
  try { json = JSON.parse(raw); } catch { return new Response("Not readable", { status: 400 }); }
  const parsed = Event.safeParse(json);
  if (!parsed.success) return new Response("Ignored"); // Such as the test message Cal.com sends on setup.
  const { triggerEvent: kind, payload: p } = parsed.data;
  if (!["BOOKING_CREATED", "BOOKING_RESCHEDULED", "BOOKING_CANCELLED"].includes(kind)) return new Response("Ignored");

  const db = secretDb();
  const failed = (message: string) => { console.error("Booking not saved:", message); return new Response("Not saved", { status: 500 }); };
  if (kind === "BOOKING_CANCELLED") {
    const { error } = await db.from("leads").update({ booking_at: null }).eq("booking_id", p.uid);
    return error ? failed(error.message) : new Response("OK");
  }

  type Found = { id: string; status: string; booking_id: string | null };
  const find = async (column: string, value: string) => (await db.from("leads").select("id, status, booking_id").eq(column, value).order("created_at", { ascending: false }).limit(1).maybeSingle()).data as Found | null;
  const person = p.attendees[0], email = person.email.trim().toLowerCase(), tagged = p.metadata?.lead;
  let lead = (await find("booking_id", p.uid))
    ?? (p.rescheduleUid ? await find("booking_id", p.rescheduleUid) : null)
    ?? (typeof tagged === "string" && uuid.test(tagged) ? await find("id", tagged) : null)
    ?? ((await db.from("leads").select("id, status, booking_id").ilike("email", email.replace(/[\\%_]/g, "\\$&")).order("created_at", { ascending: false }).limit(1).maybeSingle()).data as Found | null);
  const repeat = lead?.booking_id === p.uid;
  if (!lead) {
    const { data, error } = await db.from("leads").insert({ name: person.name?.trim().slice(0, 100) || email, email, source_page: "calendar" }).select("id, status, booking_id").single();
    if (error) return failed(error.message);
    lead = data as Found;
  }
  const { error } = await db.from("leads").update({
    booking_id: p.uid, booking_at: p.startTime,
    ...(["new", "contacted"].includes(lead.status) && { status: "booked" }),
  }).eq("id", lead.id);
  if (error) return failed(error.message);
  if (!repeat) await alertTeam(lead.id, `Call booked: ${person.name || email}`, [["Name", person.name], ["Email", email], ["Time", new Date(p.startTime).toLocaleString("en-US", { dateStyle: "full", timeStyle: "short", timeZone: "America/New_York" }) + " ET"]]);
  return new Response("OK");
}
