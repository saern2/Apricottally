import type { Metadata } from "next";
import { requireOwner } from "@/lib/auth";
import { fileUrl } from "@/lib/supabase";
import { Fresh } from "../ui";
import { SettingsForm } from "./form";

export const metadata: Metadata = { title: "Site settings" };

export default async function Page() {
  const { db } = await requireOwner();
  const { data, error } = await db.from("site_settings").select("*, media(path, alt)").single();
  if (error) throw new Error(error.message);
  const { media, ...row } = data;
  return (
    <>
      <h1>Site settings</h1>
      <p className="mt-2 max-w-xl text-soft">Details used across the whole site. Empty ones aren’t shown.</p>
      <Fresh><SettingsForm row={row} photo={media ? { src: fileUrl(media.path), alt: media.alt } : undefined} /></Fresh>
    </>
  );
}
