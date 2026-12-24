"use server";

import type { SupabaseClient } from "@supabase/supabase-js";
import { updateTag } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { requireOwner, requireStaff } from "@/lib/auth";
import { contentTypes, slugify, type Status } from "@/lib/content";
import { dropImage, saveFile, saveImage } from "@/lib/images";

export type SaveState = { error?: string; fields?: Record<string, string> };

const friendly: Record<string, string> = {
  testimonial_needs_permission: "This can’t be published until the client’s written permission and its date are recorded.",
  project_needs_permission: "Client work can’t be published until written permission and its date are recorded.",
  price_needs_approval: "This price can’t be published until it has an amount and the team has approved it.",
  price_range: "The upper price must be the same as or more than the lower price.",
  one_live_price_per_service: "Another price for this service is already published. Hide that one first.",
  resource_has_content: "Add an article or a PDF before publishing.",
  resources_slug_key: "Another resource already uses this web address.",
};

function explain(e: { message: string; code?: string }) {
  const known = Object.keys(friendly).find((k) => e.message.includes(k));
  if (known) return friendly[known];
  if (e.code === "P0001") return e.message;
  console.error("Save failed:", e.code, e.message);
  return "That wasn’t saved. Please try again.";
}

async function access(type: string) {
  const t = Object.hasOwn(contentTypes, type) ? contentTypes[type] : notFound();
  const s = t.ownerOnly ? await requireOwner() : await requireStaff();
  return { t, db: s.db as SupabaseClient };
}

const isFile = (v: unknown): v is File => v instanceof File && v.size > 0;

export async function saveItem(type: string, id: string | null, _: SaveState, form: FormData): Promise<SaveState> {
  const { t, db } = await access(type);
  const fields: Record<string, string> = {};
  const row: Record<string, unknown> = {};
  const status = String(form.get("status")) as Status;
  if (!["draft", "published", "hidden"].includes(status)) return { error: "Choose a status." };
  row.status = status;

  const before = id ? (await db.from(t.table).select("*").eq("id", id).maybeSingle()).data : null;
  if (id && !before) return { error: "This was deleted by someone else." };
  if (id && form.get("updated_at") !== before.updated_at) return { error: "Someone else changed this while you were editing. Reload the page to see their version, then make your change again." };

  // Check everything first, so nothing is uploaded for a form that can't be saved.
  for (const f of t.fields) {
    const raw = String(form.get(f.name) ?? "").trim();
    if (f.type === "checkbox") row[f.name] = form.get(f.name) === "on";
    else if (f.type === "image") {
      const alt = String(form.get(`${f.name}__alt`) ?? "").trim();
      const keeps = before?.[f.name] && form.get(`${f.name}__remove`) !== "on";
      if ((isFile(form.get(f.name)) || keeps) && alt.length < 3) fields[f.name] = "Describe the picture in a few words, for people who can’t see it.";
      else if (alt.length > 300) fields[f.name] = "Keep the description under 300 characters.";
    } else if (f.type === "pdf" || f.type === "proof") continue;
    else if (f.required && !raw) fields[f.name] = "This can’t be empty.";
    else if (f.max && raw.length > f.max) fields[f.name] = `Keep this under ${f.max.toLocaleString("en-US")} characters.`;
    else if (f.type === "money") {
      const n = raw.replace(/[$,\s]/g, "");
      if (n && !/^\d{1,7}(\.\d{1,2})?$/.test(n)) fields[f.name] = "Enter an amount like 750 or 7.50.";
      row[f.name] = n ? Number(n) : null;
    } else if (f.type === "date") {
      if (raw && (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || Date.parse(raw) > Date.now() + 864e5)) fields[f.name] = "Enter a date that isn’t in the future.";
      row[f.name] = raw || null;
    } else if (f.type === "select" && f.options && !Object.hasOwn(f.options, raw)) fields[f.name] = "Choose one from the list.";
    else row[f.name] = raw || null;
  }
  if (type === "resources") {
    row.slug = slugify(String(row.slug || row.title || ""));
    if (!row.slug) fields.slug = "Add a web address using letters or numbers.";
  }
  if (Object.keys(fields).length) return { error: "Please fix the marked fields.", fields };

  const newImages: string[] = [], oldImages: string[] = [];
  const newFiles: [string, string][] = [], oldFiles: [string, string][] = [];
  const undo = async () => {
    for (const x of newImages) await dropImage(db, x);
    for (const [b, p] of newFiles) await db.storage.from(b).remove([p]);
  };
  for (const f of t.fields) {
    const file = form.get(f.name);
    const remove = form.get(`${f.name}__remove`) === "on";
    const old = before?.[f.name] as string | undefined;
    try {
      if (f.type === "image") {
        const alt = String(form.get(`${f.name}__alt`) ?? "").trim();
        if (isFile(file)) {
          row[f.name] = await saveImage(db, file, alt);
          newImages.push(row[f.name] as string);
        } else if (remove) row[f.name] = null;
        else if (old) {
          const r = await db.from("media").update({ alt }).eq("id", old);
          if (r.error) throw r.error;
        }
        if (old && f.name in row) oldImages.push(old);
      } else if (f.type === "pdf" || f.type === "proof") {
        const bucket = f.type === "pdf" ? "downloads" : "permissions";
        if (isFile(file)) {
          row[f.name] = await saveFile(db, bucket, file);
          newFiles.push([bucket, row[f.name] as string]);
          if (f.type === "pdf") row.file_name = `${row.slug}.pdf`;
        } else if (remove) {
          row[f.name] = null;
          if (f.type === "pdf") row.file_name = null;
        }
        if (old && f.name in row) oldFiles.push([bucket, old]);
      }
    } catch (e) {
      await undo();
      console.error("Upload failed:", e instanceof Error ? e.message : e);
      const wanted = f.type === "pdf" ? "a PDF" : f.type === "proof" ? "a PDF, JPG or PNG" : "a JPG, PNG or WebP picture";
      return { error: "Please fix the marked fields.", fields: { [f.name]: `That file couldn’t be read. Use ${wanted}.` } };
    }
  }

  const saved = id
    ? await db.from(t.table).update(row).eq("id", id).eq("updated_at", before.updated_at).select("id")
    : await db.from(t.table).insert(row).select("id");
  if (saved.error || !saved.data?.length) {
    await undo();
    return { error: saved.error ? explain(saved.error) : "Someone else changed this while you were editing. Reload the page and try again." };
  }
  for (const x of oldImages) await dropImage(db, x);
  for (const [b, p] of oldFiles) await db.storage.from(b).remove([p]);
  updateTag("content");
  redirect(`/admin/content/${type}?saved=1`);
}

export async function setStatus(type: string, id: string, status: Status) {
  const { t, db } = await access(type);
  const { data, error } = await db.from(t.table).update({ status }).eq("id", id).select("id");
  if (error || !data.length) return { error: error ? explain(error) : "This was deleted by someone else." };
  updateTag("content");
}

export async function move(type: string, id: string, by: -1 | 1) {
  const { t, db } = await access(type);
  const { data } = await db.from(t.table).select("id").order("position").order("created_at");
  const ids = (data ?? []).map((r) => r.id as string);
  const at = ids.indexOf(id), to = at + (by === 1 ? 1 : -1);
  if (at < 0 || to < 0 || to >= ids.length) return;
  [ids[at], ids[to]] = [ids[to], ids[at]];
  const { error } = await db.rpc("reorder", { p_table: t.table, p_ids: ids });
  if (error) return { error: explain(error) };
  updateTag("content");
}

export async function deleteItem(type: string, id: string) {
  const { t, db } = await access(type);
  const { data, error } = await db.from(t.table).delete().eq("id", id).select("*");
  if (error) return { error: explain(error) };
  for (const row of data) {
    for (const f of t.fields) {
      if (f.type === "image") await dropImage(db, row[f.name]);
      if (row[f.name] && (f.type === "pdf" || f.type === "proof")) await db.storage.from(f.type === "pdf" ? "downloads" : "permissions").remove([row[f.name]]);
    }
  }
  updateTag("content");
  redirect(`/admin/content/${type}?deleted=1`);
}
