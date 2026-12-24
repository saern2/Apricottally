 
import type { Metadata } from "next";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import { siteUrl } from "@/lib/email";
import { getArticle } from "@/lib/site";
import { Text } from "../../text";
import { Facts, meta, PageTop, Shell } from "../../shell";

export const instant = false; // Answers "not found" properly for a wrong address.

export async function generateMetadata({ params }: PageProps<"/resources/[slug]">): Promise<Metadata> {
  const a = await getArticle((await params).slug);
  return a ? meta(`/resources/${a.slug}`, a.title, a.summary) : {};
}

export default async function Page({ params }: PageProps<"/resources/[slug]">) {
  await connection();
  const a = await getArticle((await params).slug);
  if (!a) notFound();
  const path = `/resources/${a.slug}`;
  return (
    <Shell path={path} name={a.title}>
      <Facts data={{ "@type": "Article", headline: a.title, description: a.summary, dateModified: a.updated_at, mainEntityOfPage: siteUrl() + path, author: { "@type": "Organization", name: "Apricot Tally" }, publisher: { "@type": "Organization", name: "Apricot Tally" } }} />
      <PageTop title={a.title} book={false}>{a.summary}</PageTop>
      <article className="pad"><div className="in"><div className="text">
        {a.file_name && <a className="btn" href={`${path}/download`} data-event="Download">Download the PDF</a>}
        {a.body && <Text text={a.body} />}
        <p><small>General information, not legal or tax advice. Trust account rules differ by state. Last updated {new Date(a.updated_at).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "America/New_York" })}.</small></p>
      </div></div></article>
    </Shell>
  );
}
