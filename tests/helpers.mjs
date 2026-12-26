import { createClient } from "@supabase/supabase-js";
import * as OTPAuth from "otpauth";

const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, SUPABASE_SECRET_KEY } = process.env;
// These tests create and delete data, so they only ever run against a database on this machine.
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(SUPABASE_URL ?? "")) throw new Error("Tests only run against a local Supabase.");

const options = { auth: { persistSession: false, autoRefreshToken: false } };
export const anon = () => createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, options);
export const secret = () => createClient(SUPABASE_URL, SUPABASE_SECRET_KEY, options);
export const password = "correct horse 42 battery";
export const code = (s) => new OTPAuth.TOTP({ secret: OTPAuth.Secret.fromBase32(s) }).generate();

export async function person(role, name = `Test ${role}`) {
  const email = `${role}-${crypto.randomUUID().slice(0, 8)}@example.test`;
  const { data, error } = await secret().auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  const p = await secret().from("profiles").insert({ id: data.user.id, name, email, role });
  if (p.error) throw p.error;
  return { id: data.user.id, email, name };
}

/**
 * Signs in with a password only, or with the second step as well. An app added straight through Supabase,
 * as a thief with the password could, is not approved.
 */
export async function signIn(email, { mfa = true, approved = true } = {}) {
  const db = anon();
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw error;
  if (mfa) {
    const { data } = await db.auth.mfa.enroll({ factorType: "totp" });
    const r = await db.auth.mfa.challengeAndVerify({ factorId: data.id, code: code(data.totp.secret) });
    if (r.error) throw r.error;
    if (approved) {
      const user_id = (await db.auth.getUser()).data.user.id;
      const a = await secret().from("approved_apps").insert({ factor_id: data.id, user_id });
      if (a.error) throw a.error;
    }
  }
  return db;
}
