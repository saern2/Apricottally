import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import { fileUrl, publicDb } from "./supabase";

export type Img = { src: string; alt: string; width: number; height: number };
export type Price = { id: string; service: string; name: string; price_from: number; price_to: number | null; minimum: number | null; unit: string | null; note: string | null };

/** Everything published, in the order set in admin. Kept until someone saves a change there. */
export async function getSite() {
  "use cache";
  cacheLife("hours");
  cacheTag("content");
  const db = publicDb();
  const live = <T>(table: string, columns: string) => db.from(table).select(columns).eq("status", "published").order("position").order("id").returns<T[]>();
  const [settings, team, quotes, prices, faqs, media, projects, resources] = await Promise.all([
    db.from("site_settings").select("legal_name, contact_email, phone, hours, booking_url, linkedin_url, disclaimer, team_photo_id, leads_open, legal_approved").single(),
    live<{ id: string; name: string; job_title: string; credentials: string | null; bio: string | null; is_reviewer: boolean; photo_id: string | null }>("team_members", "id, name, job_title, credentials, bio, is_reviewer, photo_id"),
    live<{ id: string; quote: string; client_name: string; client_role: string | null; company: string | null; photo_id: string | null }>("testimonials", "id, quote, client_name, client_role, company, photo_id"),
    live<Price>("pricing_items", "id, service, name, price_from, price_to, minimum, unit, note"),
    live<{ id: string; question: string; answer: string; page: string }>("faqs", "id, question, answer, page"),
    db.from("media").select("id, path, alt, width, height"),
    live<{ id: string; title: string; client_type: string | null; problem: string | null; work_done: string | null; result: string | null; is_sample: boolean; image_id: string | null; image2_id: string | null; image3_id: string | null }>("projects", "id, title, client_type, problem, work_done, result, is_sample, image_id, image2_id, image3_id"),
    live<{ id: string; title: string; slug: string; topic: string; summary: string; file_name: string | null; updated_at: string }>("resources", "id, title, slug, topic, summary, file_name, updated_at"),
  ]);
  for (const r of [settings, team, quotes, prices, faqs, media, projects, resources]) if (r.error) throw new Error(`Couldn't load the site content: ${r.error.message}`);
  const images = Object.fromEntries((media.data ?? []).map((m) => [m.id, { src: fileUrl(m.path), alt: m.alt, width: m.width, height: m.height } as Img]));
  const s = settings.data!;
  return {
    settings: s,
    teamPhoto: images[s.team_photo_id] as Img | undefined,
    team: team.data!.map((t) => ({ ...t, photo: images[t.photo_id ?? ""] as Img | undefined })),
    quotes: quotes.data!.map((t) => ({ ...t, photo: images[t.photo_id ?? ""] as Img | undefined })),
    prices: Object.fromEntries(prices.data!.map((p) => [p.service, p])) as Partial<Record<string, Price>>,
    faqs: faqs.data!,
    projects: projects.data!.map((p) => ({ ...p, images: [p.image_id, p.image2_id, p.image3_id].map((id) => images[id ?? ""]).filter((i): i is Img => !!i) })),
    resources: resources.data!,
  };
}

export type Site = Awaited<ReturnType<typeof getSite>>;

export async function getArticle(slug: string) {
  "use cache";
  cacheLife("hours");
  cacheTag("content");
  const { data, error } = await publicDb().from("resources").select("title, slug, topic, summary, body, file_name, updated_at").eq("slug", slug).eq("status", "published").maybeSingle();
  if (error) throw new Error(`Couldn't load the article: ${error.message}`);
  return data;
}
