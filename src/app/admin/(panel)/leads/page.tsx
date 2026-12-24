import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { isLeadStatus, leadStatuses, when, type Lead } from "@/lib/leads";

export const metadata: Metadata = { title: "Leads" };
const size = 50;

export default async function Page({ searchParams }: PageProps<"/admin/leads">) {
  const { db, me } = await requireStaff();
  const q = await searchParams;
  const status = isLeadStatus(q.status) ? q.status : undefined;
  const page = Math.max(1, Math.min(1000, Number(q.page) || 1));
  let query = db.from("leads").select("*", { count: "exact" }).order("created_at", { ascending: false }).range((page - 1) * size, page * size - 1);
  if (status) query = query.eq("status", status);
  if (q.alert === "failed") query = query.eq("alert", "failed");
  const { data: byState } = await db.from("leads_by_state").select("state, leads, won");
  const { data, count } = await query;
  const leads = (data ?? []) as Lead[];
  const link = (s?: string, p = 1) => "/admin/leads?" + new URLSearchParams({ ...(s && { status: s }), ...(p > 1 && { page: String(p) }) });
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <h1>Leads</h1>
        {me.role === "owner" && <a className="button-plain" href={`/admin/leads-export${status ? `?status=${status}` : ""}`} download>Download as CSV</a>}
      </div>
      <nav aria-label="Filter leads" className="mt-6 flex flex-wrap gap-2">
        {[undefined, ...Object.keys(leadStatuses)].map((s) => (
          <Link key={s ?? "all"} href={link(s)} aria-current={s === status ? "true" : undefined} className={`inline-flex min-h-11 items-center rounded-md px-4 ${s === status ? "bg-navy font-semibold text-white" : "bg-mist hover:bg-line"}`}>{s ? leadStatuses[s as keyof typeof leadStatuses] : "All"}</Link>
        ))}
      </nav>
      {leads.length === 0 ? <p className="mt-10">{status ? "No leads with this status." : "No leads yet. They appear here when someone fills in the form on the site."}</p> : (
        <div className="mt-8 overflow-x-auto" tabIndex={0} role="region" aria-label="Leads">
          <table className="w-full min-w-[720px] border-collapse text-base">
            <thead><tr className="border-b-2 border-navy text-left">{["Name", "Doors", "Software", "State", "Received", "Status"].map((h) => <th key={h} className="py-2.5 pr-4 font-semibold">{h}</th>)}</tr></thead>
            <tbody>
              {leads.map((l) => (
                <tr key={l.id} className="border-b border-line align-top">
                  <td className="py-3 pr-4"><Link className="font-semibold underline decoration-apricot decoration-2 underline-offset-4" href={`/admin/leads/${l.id}`}>{l.name}</Link><br /><span className="text-soft">{l.company ?? l.email}</span>{l.alert === "failed" && <><br /><span className="font-semibold text-bad">Email alert not sent</span></>}</td>
                  <td className="py-3 pr-4 tabular-nums">{l.doors ?? ""}</td><td className="py-3 pr-4">{l.software}</td><td className="py-3 pr-4">{l.state}</td>
                  <td className="py-3 pr-4 whitespace-nowrap">{when(l.created_at)}</td><td className="py-3 font-semibold">{leadStatuses[l.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!!byState?.length && (
        <section className="mt-12 max-w-md">
          <h2>Leads by state</h2>
          <table className="mt-4 w-full border-collapse text-base">
            <thead><tr className="border-b-2 border-navy text-left"><th className="py-2.5 font-semibold">State</th><th className="py-2.5 text-right font-semibold">Leads</th><th className="py-2.5 text-right font-semibold">Won</th></tr></thead>
            <tbody>{byState.map((s) => <tr key={s.state} className="border-b border-line"><td className="py-2.5">{s.state}</td><td className="py-2.5 text-right tabular-nums">{s.leads}</td><td className="py-2.5 text-right tabular-nums">{s.won}</td></tr>)}</tbody>
          </table>
        </section>
      )}
      {(count ?? 0) > size && <p className="mt-6 flex gap-4">{page > 1 && <Link className="button-plain" href={link(status, page - 1)}>Newer</Link>}{page * size < count! && <Link className="button-plain" href={link(status, page + 1)}>Older</Link>}</p>}
    </>
  );
}
