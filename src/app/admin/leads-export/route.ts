import { requireOwner } from "@/lib/auth";
import { cell, isLeadStatus, type Lead } from "@/lib/leads";

const columns = ["created_at", "status", "name", "email", "company", "doors", "software", "state", "months_behind", "current_setup", "message", "source_page", "booking_at"] as const;

export async function GET(request: Request) {
  const { db } = await requireOwner();
  const status = new URL(request.url).searchParams.get("status");
  const rows: Lead[] = [];
  for (let from = 0; ; from += 1000) {
    let q = db.from("leads").select(columns.join(",")).order("created_at", { ascending: false }).order("id").range(from, from + 999);
    if (isLeadStatus(status)) q = q.eq("status", status);
    const { data, error } = await q;
    if (error) return new Response("The export failed. Please try again.", { status: 500 });
    rows.push(...(data as unknown as Lead[]));
    if (data.length < 1000) break;
  }
  const csv = "\uFEFF" + [columns.join(","), ...rows.map((r) => columns.map((c) => cell(r[c as keyof Lead])).join(","))].join("\r\n");
  return new Response(csv, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": 'attachment; filename="apricot-tally-leads.csv"', "Cache-Control": "no-store" },
  });
}
