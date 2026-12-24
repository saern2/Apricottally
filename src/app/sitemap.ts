import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { siteUrl } from "@/lib/email";
import { legalPages } from "@/lib/legal";
import { getSite } from "@/lib/site";

/** Lists only pages that have something to show right now. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const { settings, resources, team, prices } = await getSite();
  const paths = ["", "/property-management-bookkeeping", "/back-books-rescue", "/how-it-works", "/security", "/our-work", "/book",
    ...(Object.keys(prices).length ? ["/pricing"] : []), ...(team.length ? ["/team"] : []), ...(resources.length ? ["/resources"] : []),
    ...(settings.legal_approved ? legalPages.map((p) => `/${p.slug}`) : [])];
  return [...paths.map((p) => ({ url: siteUrl() + p })), ...resources.map((r) => ({ url: `${siteUrl()}/resources/${r.slug}`, lastModified: r.updated_at }))];
}
