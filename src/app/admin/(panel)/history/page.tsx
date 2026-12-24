import type { Metadata } from "next";
import { requireOwner } from "@/lib/auth";
import { when } from "@/lib/leads";

export const metadata: Metadata = { title: "History" };
const names: Record<string, string> = { team_members: "Team", testimonials: "Testimonial", projects: "Project", pricing_items: "Price", faqs: "Question", resources: "Resource", site_settings: "Settings", profiles: "Person", leads: "Lead" };
const verbs: Record<string, string> = { insert: "Added", update: "Changed", delete: "Deleted" };

export default async function Page() {
  const { db } = await requireOwner();
  const { data } = await db.from("audit_log").select("id, table_name, label, action, fields, created_at, profiles(name)").order("id", { ascending: false }).limit(200);
  return (
    <>
      <h1>History</h1>
      <p className="mt-2 text-soft">The latest 200 changes. Nobody can edit this list.</p>
      <ol className="mt-8 border-t border-line">
        {(data ?? []).map((e) => (
          <li key={e.id} className="border-b border-line py-3">
            <p><strong>{verbs[e.action]}</strong> {names[e.table_name]?.toLowerCase()}{e.label && `: ${e.label}`}</p>
            <p className="text-[15px] text-soft">{when(e.created_at)}, {(e.profiles as unknown as { name: string } | null)?.name ?? "system"}{e.fields.length > 0 && `. Fields: ${e.fields.join(", ").replaceAll("_", " ")}`}</p>
          </li>
        ))}
      </ol>
    </>
  );
}
