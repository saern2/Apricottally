// Creates the first owner. Later people are invited from Admin > People.
// Usage: node --env-file=.env.local scripts/create-owner.mjs "Name" name@company.com
// Emails a link to choose a password. For local work, add a password as a third value.
import { createClient } from "@supabase/supabase-js";

const [name, email, password] = process.argv.slice(2);
if (!name || !email) {
  console.error('Usage: node --env-file=.env.local scripts/create-owner.mjs "Name" name@company.com');
  process.exit(1);
}
const db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SECRET_KEY, { auth: { persistSession: false } });
const { data, error } = password
  ? await db.auth.admin.createUser({ email, password, email_confirm: true })
  : await db.auth.admin.inviteUserByEmail(email);
if (error) throw error;
const saved = await db.from("profiles").insert({ id: data.user.id, name, email, role: "owner" });
if (saved.error) throw saved.error;
console.log(password ? "Owner created." : "Owner created. They have an email with a link to choose a password.");
