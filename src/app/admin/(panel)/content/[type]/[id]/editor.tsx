"use client";

import { useActionState, useRef, useState, startTransition } from "react";
import { contentTypes, type Field, type Row, type Status } from "@/lib/content";
import type { SaveState } from "../../actions";
import { shrinkPictures } from "./shrink";

export type Picture = { src: string; alt: string };
const statusHelp: Record<Status, string> = { draft: "Draft: still being worked on", published: "Published: visible on the site", hidden: "Hidden: finished, but not shown" };

type Props = { type: string; row: Row | null; pictures: Record<string, Picture>; save: (s: SaveState, f: FormData) => Promise<SaveState> };

export function Editor({ type, row, pictures, save }: Props) {
  const t = contentTypes[type];
  const [state, act, saving] = useActionState(save, {});
  const [preparing, setPreparing] = useState(false);
  const [tooBig, setTooBig] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const busy = saving || preparing;

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault(); // Keeps what was typed if something needs fixing.
    const data = new FormData(e.currentTarget);
    setPreparing(true);
    const total = await shrinkPictures(data);
    setPreparing(false);
    if (total > 4_200_000) return setTooBig("Those files are too large together. Keep PDFs under 4 MB, or save one file at a time.");
    setTooBig("");
    startTransition(() => act(data));
  }

  const problem = tooBig || state.error;
  return (
    <form ref={form} onSubmit={submit} className="mt-8 max-w-2xl" noValidate
      onChange={(e) => {
        // New figures need a fresh yes from the team.
        const el = e.target as unknown as HTMLInputElement;
        if (type === "pricing" && ["price_from", "price_to", "minimum", "unit"].includes(el.name)) (form.current!.elements.namedItem("approved") as HTMLInputElement).checked = false;
      }}>
      {row && <input type="hidden" name="updated_at" value={row.updated_at} />}
      <div className="grid gap-6">
        {t.fields.map((f) => <Input key={f.name} f={f} row={row} picture={pictures[String(row?.[f.name])]} error={state.fields?.[f.name]} />)}
        <fieldset className="border-t border-line pt-6">
          <legend className="sr-only">Status</legend>
          <p className="label" aria-hidden>Status</p>
          {(Object.keys(statusHelp) as Status[]).map((s) => (
            <label key={s} className="flex min-h-11 items-center gap-3"><input type="radio" name="status" value={s} defaultChecked={(row?.status ?? "draft") === s} className="size-5 accent-navy" />{statusHelp[s]}</label>
          ))}
        </fieldset>
      </div>
      <div role="alert">{problem && !busy && <p className="mt-6 border-l-4 border-bad bg-[#fdf0ee] px-4 py-3">{problem}</p>}</div>
      <button className="button mt-7" disabled={busy}>{busy ? "Saving…" : "Save"}</button>
    </form>
  );
}

function Input({ f, row, picture, error }: { f: Field; row: Row | null; picture?: Picture; error?: string }) {
  const value = row?.[f.name];
  const help = [f.hint && `${f.name}-hint`, error && `${f.name}-error`].filter(Boolean).join(" ") || undefined;
  const common = { id: f.name, name: f.name, "aria-describedby": help, "aria-invalid": error ? true : undefined } as const;
  const notes = (
    <>
      {f.hint && <p id={`${f.name}-hint`} className="hint">{f.hint}</p>}
      {error && <p id={`${f.name}-error`} className="error">{error}</p>}
    </>
  );
  if (f.type === "checkbox")
    return <div><label className="flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" {...common} defaultChecked={row ? Boolean(value) : f.name === "is_sample"} className="size-5 shrink-0 accent-navy" />{f.label}</label>{notes}</div>;
  if (f.type === "image") return <ImageInput f={f} picture={picture} error={error} common={common} notes={notes} />;
  if (f.type === "pdf" || f.type === "proof")
    return (
      <div>
        <label className="label" htmlFor={f.name}>{f.label}</label>
        {typeof value === "string" && (
          <p className="mt-1.5 flex flex-wrap items-center gap-x-6"><a className="inline-flex min-h-11 items-center font-semibold underline underline-offset-4" target="_blank" href={`/admin/file?kind=${f.type}&path=${value}`}>Open current file</a>
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" name={`${f.name}__remove`} className="size-5 accent-navy" />Remove it</label></p>
        )}
        <input type="file" {...common} accept={f.type === "pdf" ? "application/pdf" : "application/pdf,image/jpeg,image/png,image/webp"} className="field" />
        {notes}
      </div>
    );
  return (
    <div>
      <label className="label" htmlFor={f.name}>{f.label}{!f.required && <span className="font-normal text-soft"> (optional)</span>}</label>
      {f.type === "textarea" ? <textarea {...common} rows={f.rows} className="field" defaultValue={String(value ?? "")} />
        : f.type === "select" ? <select {...common} className="field" defaultValue={String(value ?? "")}>{!row && <option value="" disabled>Choose one</option>}{Object.entries(f.options!).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
        : <input {...common} className={`field ${f.type === "money" || f.type === "date" ? "max-w-60" : ""}`} type={f.type === "date" ? "date" : "text"} inputMode={f.type === "money" ? "decimal" : undefined} defaultValue={String(value ?? "")} />}
      {notes}
    </div>
  );
}

export function ImageInput({ f, picture, error, common, notes }: { f: Field; picture?: Picture; error?: string; common: object; notes: React.ReactNode }) {
  const [preview, setPreview] = useState<string>();
  const src = preview ?? picture?.src;
  return (
    <fieldset className="border border-line p-5">
      <legend className="px-1.5 font-semibold">{f.label} <span className="font-normal text-soft">(optional)</span></legend>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {src && <img src={src} alt={picture?.alt ?? "New picture, not saved yet"} className="mb-4 max-h-56 max-w-full" />}
      <label className="label" htmlFor={f.name}>{picture ? "Replace the picture" : "Choose a picture"}</label>
      <input type="file" {...common} accept="image/jpeg,image/png,image/webp" className="field" onChange={(e) => { const file = e.target.files?.[0]; setPreview(file && URL.createObjectURL(file)); }} />
      <label className="label mt-4" htmlFor={`${f.name}__alt`}>Describe the picture</label>
      <input id={`${f.name}__alt`} name={`${f.name}__alt`} className="field" defaultValue={picture?.alt} aria-invalid={error ? true : undefined} aria-describedby={`${f.name}-althint`} />
      <p id={`${f.name}-althint`} className="hint">Read aloud to people who can’t see it. For example: “Dana at a desk, smiling”.</p>
      {picture && <label className="mt-2 flex min-h-11 items-center gap-2"><input type="checkbox" name={`${f.name}__remove`} className="size-5 accent-navy" />Remove this picture</label>}
      {notes}
    </fieldset>
  );
}
