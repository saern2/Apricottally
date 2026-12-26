// Talks to the database directly, the way an attacker or a bug would, going around every screen.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { anon, person, secret, signIn } from "./helpers.mjs";

const tables = ["team_members", "testimonials", "projects", "pricing_items", "faqs", "resources", "media", "profiles", "leads", "lead_events", "audit_log", "rate_limits", "site_settings", "sign_in_codes", "approved_apps"];
let owner, editor, ownerDb, editorDb, passwordOnly, lead;

before(async () => {
  [owner, editor] = await Promise.all([person("owner"), person("editor")]);
  passwordOnly = await signIn(owner.email, { mfa: false });
  [ownerDb, editorDb] = await Promise.all([signIn(owner.email), signIn(editor.email)]);
  lead = (await secret().from("leads").insert({ name: "Pat", email: "pat@example.test", doors: 120 }).select().single()).data;
});
after(async () => {
  const s = secret();
  await s.from("leads").delete().eq("id", lead.id);
  for (const t of ["team_members", "testimonials", "projects", "faqs"]) await s.from(t).delete().in("updated_by", [owner.id, editor.id]);
  await s.from("pricing_items").delete().eq("name", "Test price");
  await s.auth.admin.deleteUser(editor.id);
  await s.auth.admin.deleteUser(owner.id);
});

const denied = (r, what) => assert.ok(r.error || r.data?.length === 0, `${what} should be refused, got ${JSON.stringify(r.data)}`);

test("a visitor can't read private tables or private columns", async () => {
  for (const t of ["profiles", "leads", "lead_events", "audit_log", "rate_limits", "sign_in_codes", "approved_apps"]) denied(await anon().from(t).select("*"), t);
  // These must fail outright: an empty list would only mean there is nothing to leak yet.
  for (const [t, column] of [["site_settings", "lead_email"], ["testimonials", "permission_file"], ["resources", "file_path"], ["team_members", "updated_by"]])
    assert.equal((await anon().from(t).select(column)).error?.code, "42501", `${t}.${column}`);
  denied(await anon().from("pricing_items").select("id, name").neq("status", "published"), "draft prices");
});

test("a visitor can't write anywhere", async () => {
  for (const t of tables) {
    denied(await anon().from(t).insert({}).select("*"), `insert into ${t}`);
    assert.ok((await anon().from(t).delete().not("created_at", "is", null)).error, `delete from ${t}`);
  }
  assert.ok((await anon().rpc("under_limit", { p_key: "x", p_max: 1, p_seconds: 1 })).error);
  assert.ok((await anon().rpc("my_sign_in")).error);
  assert.ok((await anon().rpc("check_code", { p_session: owner.id, p_user: owner.id, p_code: "x" })).error);
  assert.ok((await anon().rpc("reorder", { p_table: "faqs", p_ids: [] })).error);
});

test("nobody can sign themselves up", async () => {
  assert.ok((await anon().auth.signUp({ email: "stranger@example.test", password: "a long password 123" })).error);
});

test("a password without the second step opens nothing", async () => {
  for (const t of tables.filter((t) => t !== "profiles")) denied(await passwordOnly.from(t).select("*"), `${t} without MFA`);
  const own = await passwordOnly.from("profiles").select("id");
  assert.deepEqual(own.data.map((p) => p.id), [owner.id], "only their own profile");
  denied(await passwordOnly.from("faqs").insert({ question: "q", answer: "a" }).select(), "write without MFA");
  assert.ok((await passwordOnly.storage.from("permissions").upload("x.pdf", new Blob(["%PDF-"]), { contentType: "application/pdf" })).error);
});

const claims = async (db) => (await db.auth.getClaims()).data.claims;
const passed = async (db) => (await db.rpc("my_sign_in").single()).data.passed;

test("a thief with the password can't add their own authenticator app and walk in", async () => {
  const victim = await person("owner", "Victim");
  const thief = await signIn(victim.email, { approved: false });
  assert.equal((await claims(thief)).aal, "aal2", "Supabase itself is satisfied");
  assert.equal(await passed(thief), false);
  denied(await thief.from("leads").select("*"), "leads");
  denied(await thief.from("faqs").insert({ question: "q", answer: "a" }).select(), "write");
  for (const t of ["approved_apps", "sign_in_codes"]) {
    denied(await thief.from(t).insert({ user_id: victim.id }).select(), `insert into ${t}`);
    denied(await thief.from(t).select("*"), t);
  }
  assert.ok((await thief.rpc("check_code", { p_session: (await claims(thief)).session_id, p_user: victim.id, p_code: "x" })).error);
  await secret().auth.admin.deleteUser(victim.id);
});

test("an email code opens one sign-in, once, within ten minutes and five tries", async () => {
  const who = await person("editor", "Coded");
  const [a, b] = [await signIn(who.email, { mfa: false }), await signIn(who.email, { mfa: false })];
  const session = (await claims(a)).session_id;
  const give = (extra = {}) => secret().from("sign_in_codes").upsert({ session_id: session, user_id: who.id, code: "right", tries: 0, expires_at: new Date(Date.now() + 60_000).toISOString(), ...extra });
  const check = async (p_code) => (await secret().rpc("check_code", { p_session: session, p_user: who.id, p_code })).data;
  await give({ expires_at: new Date(Date.now() - 1000).toISOString() });
  assert.equal(await check("right"), false, "expired");
  await give();
  const guesses = await Promise.all(Array.from({ length: 8 }, () => check("wrong")));
  assert.ok(guesses.every((g) => g === false));
  assert.equal(await check("right"), false, "too many tries");
  await give();
  assert.equal(await passed(a), false);
  assert.equal(await check("right"), true);
  assert.equal(await check("right"), false, "used");
  assert.equal(await passed(a), true);
  assert.equal(await passed(b), false, "the other sign-in is still closed");
  assert.equal((await a.from("leads").select("id").eq("id", lead.id)).data.length, 1);
  denied(await b.from("leads").select("*"), "leads in the other sign-in");
  await secret().auth.admin.deleteUser(who.id);
});

test("a reset link and an email code aren't enough once someone has an authenticator app", async () => {
  const who = await person("editor", "Careful");
  await signIn(who.email);
  const { data } = await secret().auth.admin.generateLink({ type: "recovery", email: who.email });
  const db = anon();
  assert.equal((await db.auth.verifyOtp({ type: "recovery", token_hash: data.properties.hashed_token })).error, null);
  await secret().from("sign_in_codes").insert({ session_id: (await claims(db)).session_id, user_id: who.id, expires_at: new Date().toISOString(), passed_at: new Date().toISOString() });
  assert.equal(await passed(db), false);
  denied(await db.from("leads").select("*"), "leads");
  assert.ok((await db.auth.updateUser({ password: "another password 123" })).error, "password change");
  await secret().auth.admin.deleteUser(who.id);
});

test("an editor manages content but not prices, settings, people, history or lead deletion", async () => {
  const faq = await editorDb.from("faqs").insert({ question: "Editor question", answer: "Yes" }).select().single();
  assert.equal(faq.error, null);
  denied(await editorDb.from("pricing_items").insert({ service: "monthly", name: "Test price" }).select(), "price insert");
  denied(await editorDb.from("pricing_items").update({ price_from: 1 }).eq("service", "monthly").select(), "price update");
  denied(await editorDb.from("site_settings").update({ legal_name: "Hacked" }).eq("id", true).select(), "settings");
  denied(await editorDb.from("profiles").update({ role: "owner" }).eq("id", editor.id).select(), "promoting themselves");
  denied(await editorDb.from("audit_log").select("*"), "history");
  denied(await editorDb.from("leads").delete().eq("id", lead.id).select(), "lead delete");
  assert.equal((await editorDb.from("leads").select("id").eq("id", lead.id)).data.length, 1);
});

test("a testimonial can't be published without permission", async () => {
  const quote = { quote: "Great", client_name: "Sam" };
  assert.match((await ownerDb.from("testimonials").insert({ ...quote, status: "published" })).error.message, /testimonial_needs_permission/);
  assert.match((await ownerDb.from("testimonials").insert({ ...quote, status: "published", permission_received: true })).error.message, /testimonial_needs_permission/);
  const ok = await ownerDb.from("testimonials").insert({ ...quote, status: "published", permission_received: true, permission_date: "2026-12-01" }).select().single();
  assert.equal(ok.error, null);
  assert.ok((await ownerDb.from("testimonials").update({ permission_received: false }).eq("id", ok.data.id)).error, "permission can't be withdrawn while published");
});

test("a project needs to be a sample or have permission", async () => {
  assert.match((await ownerDb.from("projects").insert({ title: "Real client", is_sample: false, status: "published" })).error.message, /project_needs_permission/);
  const p = await ownerDb.from("projects").insert({ title: "Sample", status: "published" }).select().single();
  assert.ok((await ownerDb.from("projects").update({ is_sample: false, permission_received: true, permission_date: "2026-12-01" }).eq("id", p.data.id)).error);
});

test("a price needs approval, and only one per service is live", async () => {
  const row = { service: "reconciliation", name: "Test price", price_from: 5 };
  assert.match((await ownerDb.from("pricing_items").insert({ ...row, status: "published" })).error.message, /price_needs_approval/);
  const ok = await ownerDb.from("pricing_items").insert({ ...row, status: "published", approved: true }).select().single();
  assert.equal(ok.data.approved_by, owner.id);
  assert.match((await ownerDb.from("pricing_items").insert({ ...row, status: "published", approved: true })).error.message, /one_live_price/);
});

test("images need a description", async () => {
  assert.ok((await ownerDb.from("media").insert({ path: "x.webp", alt: " ", width: 1, height: 1 })).error);
  assert.ok((await ownerDb.storage.from("media").upload("evil.html", new Blob(["<script>"]), { contentType: "text/html" })).error);
});

test("leads can't be collected without a responsible party and approved legal pages", async () => {
  const set = (v) => ownerDb.from("site_settings").update(v).eq("id", true);
  const { data: was } = await ownerDb.from("site_settings").select("leads_open, legal_name, lead_email, legal_approved").single();
  assert.equal((await set({ leads_open: false, legal_name: null, legal_approved: false })).error, null);
  assert.match((await set({ leads_open: true })).error.message, /responsible_party|legal_pages/);
  assert.match((await set({ leads_open: true, legal_approved: true })).error.message, /responsible_party/);
  assert.match((await set({ leads_open: true, legal_name: "Test Company", lead_email: "a@example.test" })).error.message, /legal_pages/);
  assert.equal((await set(was)).error, null);
});

test("only the server can count a download, and counting isn't an edit", async () => {
  const slug = `t-${crypto.randomUUID().slice(0, 8)}`;
  const { data: r } = await editorDb.from("resources").insert({ title: "T", slug, summary: "s", body: "b" }).select().single();
  for (const db of [anon(), editorDb, ownerDb]) assert.ok((await db.rpc("count_download", { p_id: r.id })).error);
  assert.equal((await secret().rpc("count_download", { p_id: r.id })).error, null);
  const after = (await editorDb.from("resources").select("downloads, updated_at").eq("id", r.id).single()).data;
  assert.deepEqual(after, { downloads: 1, updated_at: r.updated_at });
  denied(await anon().from("download_events").select("*"), "a visitor reading downloads");
  denied(await anon().from("leads_by_state").select("*"), "a visitor reading leads by state");
  await secret().from("resources").delete().eq("id", r.id);
});

test("history is written for you and can't be edited", async () => {
  const f = await editorDb.from("faqs").insert({ question: "Audited", answer: "a" }).select().single();
  await editorDb.from("faqs").update({ answer: "b" }).eq("id", f.data.id);
  const log = await ownerDb.from("audit_log").select("*").eq("row_id", f.data.id).order("id");
  assert.deepEqual(log.data.map((l) => [l.action, l.actor]), [["insert", editor.id], ["update", editor.id]]);
  assert.deepEqual(log.data[1].fields, ["answer"]);
  assert.ok((await ownerDb.from("audit_log").delete().eq("row_id", f.data.id)).error);
  await editorDb.from("leads").update({ status: "contacted" }).eq("id", lead.id);
  const events = await editorDb.from("lead_events").select("*").eq("lead_id", lead.id).order("id");
  assert.deepEqual(events.data.map((e) => e.kind), ["created", "status"]);
  assert.ok((await editorDb.from("lead_events").update({ detail: "x" }).eq("lead_id", lead.id)).error);
  assert.ok((await editorDb.from("lead_events").insert({ lead_id: lead.id, kind: "note", detail: "forged", actor: owner.id })).error);
});

test("the last owner can't be removed, and a switched-off person loses access at once", async () => {
  const others = await secret().from("profiles").select("id").eq("role", "owner").eq("active", true).neq("id", owner.id);
  if (!others.data.length) assert.match((await ownerDb.from("profiles").update({ active: false }).eq("id", owner.id)).error.message, /at least one active owner/);
  await ownerDb.from("profiles").update({ active: false }).eq("id", editor.id);
  denied(await editorDb.from("leads").select("*"), "a switched-off editor");
});

test("the rate limiter stops at the limit", async () => {
  const key = `test:${crypto.randomUUID()}`, hits = [];
  for (let i = 0; i < 4; i++) hits.push((await secret().rpc("under_limit", { p_key: key, p_max: 3, p_seconds: 60 })).data);
  assert.deepEqual(hits, [true, true, true, false]);
  await secret().from("rate_limits").delete().eq("key", key);
});
