import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireOwner, requireStaff } from "@/lib/auth";
import { contentTypes, type Row } from "@/lib/content";
import { fileUrl } from "@/lib/supabase";
import { deleteItem, saveItem } from "../../actions";
import { ConfirmButton, Fresh } from "../../../ui";
import { Editor, type Picture } from "./editor";

export const metadata: Metadata = { title: "Edit" };

export default async function Page({ params }: PageProps<"/admin/content/[type]/[id]">) {
  const { type, id } = await params;
  if (!Object.hasOwn(contentTypes, type)) notFound();
  const t = contentTypes[type];
  const { db } = t.ownerOnly ? await requireOwner() : await requireStaff();
  const isNew = id === "new";
  if (!isNew && !/^[0-9a-f-]{36}$/.test(id)) notFound();
  const row = isNew ? null : ((await db.from(t.table).select("*").eq("id", id).maybeSingle()).data as Row | null);
  if (!isNew && !row) notFound();

  const ids = t.fields.filter((f) => f.type === "image").map((f) => row?.[f.name]).filter(Boolean) as string[];
  const { data: media } = ids.length ? await db.from("media").select("id, path, alt").in("id", ids) : { data: [] };
  const pictures: Record<string, Picture> = Object.fromEntries((media ?? []).map((m) => [m.id, { src: fileUrl(m.path), alt: m.alt }]));

  return (
    <>
      <Link className="font-semibold underline underline-offset-4" href={`/admin/content/${type}`}>{t.title}</Link>
      <div className="mt-3 flex flex-wrap items-start justify-between gap-4">
        <h1>{row ? String(row[t.nameField]) : `Add ${t.one}`}</h1>
        {row && <ConfirmButton run={deleteItem.bind(null, type, id)} title={`Delete this ${t.one}?`} body="It comes off the site straight away and can’t be brought back. To take it down for now, hide it instead." yes="Delete it">Delete</ConfirmButton>}
      </div>
      <Fresh><Editor key={row?.updated_at} type={type} row={row} pictures={pictures} save={saveItem.bind(null, type, isNew ? null : id)} /></Fresh>
    </>
  );
}
