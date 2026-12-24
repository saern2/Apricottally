export const leadStatuses = { new: "New", contacted: "Contacted", booked: "Booked", won: "Won", lost: "Lost" } as const;
export type LeadStatus = keyof typeof leadStatuses;
export type Lead = {
  id: string; name: string; email: string; company: string | null; doors: number | null; software: string | null; state: string | null;
  months_behind: number | null; current_setup: string | null; message: string | null; source_page: string | null; step: number; booking_at: string | null; alert: "waiting" | "sent" | "failed"; status: LeadStatus; created_at: string;
};
export const isLeadStatus = (s: unknown): s is LeadStatus => typeof s === "string" && Object.hasOwn(leadStatuses, s);
export const when = (iso: string) => new Date(iso).toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/New_York" }) + " ET";

/** Text that starts like a formula is prefixed, so a spreadsheet never runs something a visitor typed. */
export function cell(v: unknown) {
  let s = v == null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return `"${s.replaceAll('"', '""')}"`;
}
