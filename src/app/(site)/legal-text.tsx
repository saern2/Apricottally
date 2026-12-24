import { notFound } from "next/navigation";
import { legalPages, legalUpdated, type LegalPage, type LegalSettings } from "@/lib/legal";
import { getSite } from "@/lib/site";
import { meta, PageTop, Shell } from "./shell";

const find = (slug: string) => legalPages.find((p) => p.slug === slug)!;
export const legalMeta = (slug: string) => meta(`/${slug}`, find(slug).title, find(slug).about);

/** Hidden until an owner approves the wording. */
export async function Legal({ slug }: { slug: string }) {
  const { settings } = await getSite();
  if (!settings.legal_approved) notFound();
  const p = find(slug);
  return <Shell path={`/${slug}`} name={p.title} book="none"><PageTop title={p.title} book={false}>{p.about}</PageTop><LegalText page={p} settings={settings} /></Shell>;
}

export const LegalText = ({ page, settings }: { page: LegalPage; settings: LegalSettings }) => (
  <div className="pad"><div className="in"><div className="text">
    {page.parts(settings).map(([title, ...lines]) => <section key={title}><h2>{title}</h2>{lines.map((l, i) => Array.isArray(l) ? <ul key={i}>{l.map((x) => <li key={x}>{x}</li>)}</ul> : <p key={i}>{l}</p>)}</section>)}
    <p><small>Last updated {legalUpdated}.</small></p>
  </div></div></div>
);
