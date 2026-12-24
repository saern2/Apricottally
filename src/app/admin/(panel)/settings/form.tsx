"use client";

import { startTransition, useActionState, useState } from "react";
import { ImageInput, type Picture } from "../content/[type]/[id]/editor";
import { shrinkPictures } from "../content/[type]/[id]/shrink";
import { saveSettings } from "./actions";

export function SettingsForm({ row, photo }: { row: Record<string, unknown>; photo?: Picture }) {
  const [state, act, busy] = useActionState(saveSettings, {});
  const [tooBig, setTooBig] = useState(false);
  const text = (name: string, label: string, hint?: string, type = "text") => (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <input id={name} name={name} type={type} className="field" defaultValue={String(row[name] ?? "")} aria-invalid={state.fields?.[name] ? true : undefined} aria-describedby={`${name}-n`} />
      <div id={`${name}-n`}>{hint && <p className="hint">{hint}</p>}{state.fields?.[name] && <p className="error">{state.fields[name]}</p>}</div>
    </div>
  );
  const group = (title: string, children: React.ReactNode) => <section className="grid gap-6 border-t border-line pt-7"><h2>{title}</h2>{children}</section>;
  return (
    <form noValidate className="mt-8 grid max-w-2xl gap-10" onSubmit={async (e) => {
      e.preventDefault();
      const data = new FormData(e.currentTarget);
      const big = (await shrinkPictures(data)) > 4_200_000;
      setTooBig(big);
      if (!big) startTransition(() => act(data));
    }}>
      {group("Team photo", <ImageInput key={photo?.src} f={{ name: "team_photo_id", label: "Large photo on the homepage", type: "image" }} picture={photo} error={state.fields?.team_photo_id} common={{ id: "team_photo_id", name: "team_photo_id" }} notes={<>
        <p className="hint">Best as a wide photo with empty space on the right.</p>{state.fields?.team_photo_id && <p className="error">{state.fields.team_photo_id}</p>}</>} />)}
      {group("Contact details", <>{text("contact_email", "Contact email", undefined, "email")}{text("phone", "Phone")}{text("hours", "Opening hours", "For example: Monday to Friday, 9 to 5 Eastern")}{text("linkedin_url", "LinkedIn page", undefined, "url")}</>)}
      {group("Leads and booking", <>
        {text("legal_name", "Who is responsible for people’s details", "The company or person named in the footer and privacy page.")}
        {text("lead_email", "Send new leads to", "Never shown on the site.", "email")}
        {text("booking_url", "Booking calendar address", "Your Cal.com page. Visitors see it after they send the form.", "url")}
        <div><label className="flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" name="leads_open" defaultChecked={Boolean(row.leads_open)} className="size-5 accent-navy" aria-describedby="lo" />Accept leads through the site’s form</label><div id="lo">{state.fields?.leads_open && <p className="error">{state.fields.leads_open}</p>}</div></div>
      </>)}
      {group("Legal pages", <>
        <p>These are first drafts, not legal advice. Have a lawyer check them, including the rules on words like “accounting” in each state you serve.</p>
        <ul className="flex flex-wrap gap-x-6">{["privacy", "terms", "cookies", "accessibility"].map((p) => <li key={p}><a className="inline-flex min-h-11 items-center font-semibold capitalize underline underline-offset-4" href={`/admin/legal/${p}`} target="_blank">Read {p}</a></li>)}</ul>
        <label className="flex min-h-11 items-center gap-3 font-semibold"><input type="checkbox" name="legal_approved" defaultChecked={Boolean(row.legal_approved)} className="size-5 shrink-0 accent-navy" />The legal pages are checked and ready to show</label>
      </>)}
      {group("Footer", <div><label className="label" htmlFor="disclaimer">Disclaimer</label><textarea id="disclaimer" name="disclaimer" rows={3} className="field" defaultValue={String(row.disclaimer)} aria-invalid={state.fields?.disclaimer ? true : undefined} /><p className="hint">Shown at the bottom of every page. Ask your lawyer before you change it.</p>{state.fields?.disclaimer && <p className="error">{state.fields.disclaimer}</p>}</div>)}
      <div>
        <div role="alert">{(tooBig || state.error) && !busy && <p className="mb-5 border-l-4 border-bad bg-[#fdf0ee] px-4 py-3">{tooBig ? "That photo is too large." : state.error}</p>}</div>
        <div role="status">{state.ok && !busy && <p className="mb-5 border-l-4 border-good bg-[#eef7f1] px-4 py-3">Saved. The site is up to date.</p>}</div>
        <button className="button" disabled={busy}>{busy ? "Saving…" : "Save settings"}</button>
      </div>
    </form>
  );
}
