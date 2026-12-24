import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { contentTypes, type Row } from "@/lib/content";
import { move, setStatus } from "../actions";
import { ActionButton, Badge } from "../../ui";

type Props = PageProps<"/admin/content/[type]">;
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { type } = await params;
  return { title: Object.hasOwn(contentTypes, type) ? contentTypes[type].title : "Not found" };
}

export default async function Page({ params, searchParams }: Props) {
  const { db, me } = await requireStaff();
  const { type } = await params;
  const { saved, deleted } = await searchParams;
  if (!Object.hasOwn(contentTypes, type)) notFound();
  const t = contentTypes[type];
  const canEdit = !t.ownerOnly || me.role === "owner";
  const { data, error } = await db.from(t.table).select("*").order("position").order("created_at");
  if (error) throw new Error(error.message);
  const rows = data as Row[];
  return (
    <>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-xl"><h1>{t.title}</h1><p className="mt-2 text-soft">{t.about}</p></div>
        {canEdit && <Link className="button" href={`/admin/content/${type}/new`}>Add {t.one}</Link>}
      </div>
      {(saved || deleted) && <p role="status" className="mt-6 border-l-4 border-good bg-[#eef7f1] px-4 py-3">{saved ? "Saved. Published changes are live on the site." : "Deleted."}</p>}
      {!canEdit && <p className="mt-6 border-l-4 border-navy bg-mist px-4 py-3">Only owners can change prices.</p>}
      {rows.length === 0 ? (
        <p className="mt-10 border-t border-line pt-6">Nothing here yet. This section stays off the site until you publish something.</p>
      ) : (
        <ul className="mt-8 border-t border-line">
          {rows.map((r, i) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-line py-4">
              <div className="min-w-0 flex-1 basis-64">
                {canEdit ? <Link className="font-semibold underline decoration-apricot decoration-2 underline-offset-4" href={`/admin/content/${type}/${r.id}`}>{String(r[t.nameField])}</Link> : <span className="font-semibold">{String(r[t.nameField])}</span>}
                <p className="text-base text-soft">{t.detail(r)}</p>
              </div>
              <Badge status={r.status} />
              {canEdit && (
                <div className="flex flex-wrap gap-2">
                  <ActionButton run={move.bind(null, type, r.id, -1)} disabled={i === 0} label={`Move ${r[t.nameField]} up`}>↑</ActionButton>
                  <ActionButton run={move.bind(null, type, r.id, 1)} disabled={i === rows.length - 1} label={`Move ${r[t.nameField]} down`}>↓</ActionButton>
                  <ActionButton run={setStatus.bind(null, type, r.id, r.status === "published" ? "hidden" : "published")} label={`${r.status === "published" ? "Hide" : "Publish"} ${r[t.nameField]}`}>{r.status === "published" ? "Hide" : "Publish"}</ActionButton>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
