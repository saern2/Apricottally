import { connection } from "next/server";
import { notFound } from "next/navigation";
import "@/app/(site)/site.css";
import { LegalText } from "@/app/(site)/legal-text";
import { requireOwner } from "@/lib/auth";
import { legalPages } from "@/lib/legal";

export const instant = false;
export const metadata = { title: "Legal draft" };

export default async function Page({ params }: PageProps<"/admin/legal/[page]">) {
  await connection();
  const { db } = await requireOwner();
  const { page: slug } = await params;
  const page = legalPages.find((p) => p.slug === slug);
  const { data } = await db.from("site_settings").select("legal_name, contact_email, phone").single();
  if (!page || !data) notFound();
  return <div className="site"><main><div className="in" style={{ paddingTop: 48 }}><p><strong>Draft for a lawyer to check. Visitors can’t see this until you approve the legal pages in Site settings.</strong></p><h1>{page.title}</h1><p>{page.about}</p></div><LegalText page={page} settings={data} /></main></div>;
}
