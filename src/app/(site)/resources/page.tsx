 
import { notFound } from "next/navigation";
import { contentTypes } from "@/lib/content";
import { getSite } from "@/lib/site";
import { meta, PageTop, Shell } from "../shell";

const path = "/resources";
export const metadata = meta(path, "Resources", "Plain guides to trust accounts, month-end and 1099s for residential property managers.");
const topics = contentTypes.resources.fields.find((f) => f.name === "topic")!.options!;

export default async function Page() {
  const { resources } = await getSite();
  if (!resources.length) notFound();
  return (
    <Shell path={path} name="Resources">
      <PageTop title="Trust accounts, explained simply" book={false}>Short guides you can use today, whether or not you ever hire us.</PageTop>
      <section className="pad"><div className="in"><ul className="reads">
        {resources.map((r) => <li key={r.id}><b>{topics[r.topic]}</b><h2><a href={`/resources/${r.slug}`}>{r.title}</a></h2><p>{r.summary}{r.file_name && " Includes a PDF."}</p></li>)}
      </ul></div></section>
    </Shell>
  );
}
