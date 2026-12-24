import "server-only";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { connection } from "next/server";

function env(name: string) {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing. See .env.example.`);
  return value;
}

const noSession = { auth: { persistSession: false, autoRefreshToken: false } };

/** What a visitor can see: published content only. */
export const publicDb = () => createClient(env("SUPABASE_URL"), env("SUPABASE_PUBLISHABLE_KEY"), noSession);

/** Skips the access rules. Only for invites, rate limits and saving leads. */
export const secretDb = () => createClient(env("SUPABASE_URL"), env("SUPABASE_SECRET_KEY"), noSession);

/** Acts as the signed-in person, so the database rules apply to everything it does. */
export async function userDb() {
  await connection(); // Checking a sign-in depends on the time, so wait for a real request.
  const store = await cookies();
  return createServerClient(env("SUPABASE_URL"), env("SUPABASE_PUBLISHABLE_KEY"), {
    cookieOptions: { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/" },
    cookies: {
      getAll: () => store.getAll(),
      setAll(list) {
        try {
          for (const { name, value, options } of list) store.set(name, value, options);
        } catch {
          // Pages can't set cookies. src/proxy.ts has already refreshed them.
        }
      },
    },
  });
}

export const fileUrl = (path: string) => `${process.env.SUPABASE_URL}/storage/v1/object/public/media/${path}`;
