import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { contentTypes } from "@/lib/content";

export default async function Page() {
  const { db, me } = await requireStaff();
  const count = async (table: string, key: string, value: string) => (await db.from(table).select("*", { count: "exact", head: true }).eq(key, value)).count ?? 0;
  const [leads, settings, ...live] = await Promise.all([
    count("leads", "status", "new"),
    db.from("site_settings").select("legal_name, contact_email, leads_open, team_photo_id").single(),
    ...Object.values(contentTypes).map((t) => count(t.table, "status", "published")),
  ]);
  const s = settings.data;
  const owner = me.role === "owner";
  const todo = [
    !s?.legal_name && ["Name who is responsible for the site", "The form can’t collect leads until this is filled in.", "/admin/settings"],
    !s?.leads_open && ["Open the booking form", "Visitors can’t send their details yet.", "/admin/settings"],
    live[3] === 0 && ["Approve your prices", "No prices show on the site until an owner approves them.", "/admin/content/pricing"],
    !s?.team_photo_id && ["Add your team photo", "The photo area stays hidden until then.", "/admin/settings"],
    live[0] === 0 && ["Add your team", "The team section stays hidden until then.", "/admin/content/team"],
  ].filter((x): x is string[] => Array.isArray(x) && (owner || !["/admin/settings", "/admin/content/pricing"].includes(x[2])));
  return (
    <>
      <h1>Hello, {me.name.split(" ")[0]}</h1>
      <p className="mt-2 text-lg">{leads ? <><Link className="font-semibold underline decoration-apricot decoration-2 underline-offset-4" href="/admin/leads?status=new">{leads} new {leads === 1 ? "lead" : "leads"}</Link> to answer.</> : "No new leads waiting."}</p>
      {todo.length > 0 && (
        <section className="mt-10">
          <h2>Before the site is ready</h2>
          <ul className="mt-4 border-t border-line">
            {todo.map(([a, b, href]) => <li key={a} className="border-b border-line py-4"><Link className="font-semibold underline decoration-apricot decoration-2 underline-offset-4" href={href}>{a}</Link><p className="text-soft">{b}</p></li>)}
          </ul>
        </section>
      )}
      <section className="mt-10">
        <h2>On the site now</h2>
        <dl className="mt-4 max-w-md border-t border-line">
          {Object.values(contentTypes).map((t, i) => <div key={t.table} className="flex justify-between border-b border-line py-3"><dt>{t.title}</dt><dd className="font-semibold tabular-nums">{live[i]}</dd></div>)}
        </dl>
        <p className="mt-5"><a className="font-semibold underline underline-offset-4" href="/" target="_blank">Open the site</a></p>
      </section>
    </>
  );
}
