import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { leadStatuses, when, type Lead, type LeadStatus } from "@/lib/leads";
import { clearAlert, deleteLead, setLeadStatus } from "../actions";
import { ActionButton, ConfirmButton, Fresh } from "../../ui";
import { NoteForm } from "./note";

export const metadata: Metadata = { title: "Lead" };

export default async function Page({ params }: PageProps<"/admin/leads/[id]">) {
  const { db, me } = await requireStaff();
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/.test(id)) notFound();
  const [{ data }, { data: events }] = await Promise.all([
    db.from("leads").select("*").eq("id", id).maybeSingle(),
    db.from("lead_events").select("id, kind, detail, created_at, profiles(name)").eq("lead_id", id).order("id", { ascending: false }),
  ]);
  if (!data) notFound();
  const l = data as Lead;
  const facts: [string, React.ReactNode][] = [
    ["Email", <a key="e" className="underline underline-offset-4" href={`mailto:${l.email}`}>{l.email}</a>],
    ["Call booked for", l.booking_at && when(l.booking_at)], ["Company", l.company], ["Doors", l.doors], ["Software", l.software], ["State", l.state], ["Months behind", l.months_behind],
    ["Current setup", l.current_setup], ["Message", l.message], ["Came from", l.source_page], ["Received", when(l.created_at)],
  ];
  return (
    <>
      <Link className="font-semibold underline underline-offset-4" href="/admin/leads">Leads</Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <h1>{l.name}</h1>
        {me.role === "owner" && <ConfirmButton run={deleteLead.bind(null, id)} title="Delete this lead?" body="Their details and all notes are removed for good." yes="Delete it">Delete</ConfirmButton>}
      </div>
      {l.alert === "failed" && <div className="mt-6 flex flex-wrap items-center gap-4 border-l-4 border-bad bg-[#fdf0ee] px-4 py-3"><p className="flex-1">The email alert for this lead wasn’t sent. Their details are safe here.</p><ActionButton run={clearAlert.bind(null, id)}>I’ve seen it</ActionButton></div>}
      <section className="mt-6" aria-label="Status">
        <div className="flex flex-wrap gap-2">
          {(Object.keys(leadStatuses) as LeadStatus[]).map((s) => l.status === s
            ? <span key={s} aria-current="true" className="inline-flex min-h-11 items-center rounded-md bg-navy px-4 font-semibold text-white">{leadStatuses[s]}</span>
            : <ActionButton key={s} run={setLeadStatus.bind(null, id, s)} label={`Mark as ${leadStatuses[s]}`}>{leadStatuses[s]}</ActionButton>)}
        </div>
      </section>
      <dl className="mt-8 border-t border-line">
        {facts.filter(([, v]) => v != null && v !== "").map(([k, v]) => <div key={k} className="grid gap-x-6 border-b border-line py-3 sm:grid-cols-[170px_minmax(0,1fr)]"><dt className="text-soft">{k}</dt><dd className="break-words whitespace-pre-line">{v}</dd></div>)}
      </dl>
      <section className="mt-10 max-w-2xl">
        <h2>Notes and history</h2>
        <Fresh><NoteForm id={id} /></Fresh>
        <ol className="mt-6 border-t border-line">
          {(events ?? []).map((e) => (
            <li key={e.id} className="border-b border-line py-3"><p className="break-words whitespace-pre-line">{e.kind === "status" ? `Status changed: ${e.detail}` : e.detail}</p><p className="text-[15px] text-soft">{when(e.created_at)}{(e.profiles as unknown as { name: string } | null)?.name && `, ${(e.profiles as unknown as { name: string }).name}`}</p></li>
          ))}
        </ol>
      </section>
    </>
  );
}
