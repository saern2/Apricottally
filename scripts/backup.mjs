// Copies all content, leads and uploaded files into backups/<date>. Supabase's own backups leave out uploaded files.
// The copy contains people's details, so keep it somewhere private and delete old ones.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, join, resolve, sep } from "node:path";
import { createClient } from "@supabase/supabase-js";

const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const out = resolve("backups", new Date().toISOString().slice(0, 19).replaceAll(":", "-"));
const need = ({ data, error }) => { if (error) throw error; return data; };
const save = async (path, body) => {
  const to = resolve(out, path);
  if (!to.startsWith(out + sep)) throw new Error(`Unsafe file name: ${path}`);
  await mkdir(dirname(to), { recursive: true, mode: 0o700 });
  await writeFile(to, body, { mode: 0o600 });
};

const tables = { profiles: "id", site_settings: "id", media: "id", team_members: "id", testimonials: "id", projects: "id", pricing_items: "id", faqs: "id", resources: "id", leads: "id", lead_events: "id", download_events: "id", audit_log: "id" };
for (const [table, key] of Object.entries(tables)) {
  const rows = [];
  for (let page; !page || page.length === 1000; ) rows.push(...(page = need(await db.from(table).select("*").order(key).range(rows.length, rows.length + 999))));
  await save(join("tables", `${table}.json`), JSON.stringify(rows, null, 1));
  console.log(`${table}: ${rows.length}`);
}

async function files(bucket, folder = "") {
  let count = 0;
  for (let offset = 0, page; !page || page.length === 1000; offset += 1000) {
    page = need(await db.storage.from(bucket).list(folder, { limit: 1000, offset, sortBy: { column: "name", order: "asc" } }));
    for (const f of page) {
      const path = folder ? `${folder}/${f.name}` : f.name;
      if (!f.id) { count += await files(bucket, path); continue; }
      await save(join("files", bucket, path), Buffer.from(await need(await db.storage.from(bucket).download(path)).arrayBuffer()));
      count++;
    }
  }
  return count;
}
for (const bucket of ["media", "downloads", "permissions"]) console.log(`${bucket} files: ${await files(bucket)}`);
console.log(`Saved to ${out}`);
