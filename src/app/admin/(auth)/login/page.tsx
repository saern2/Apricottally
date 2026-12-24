import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { LoginForm } from "../forms";

export const metadata: Metadata = { title: "Sign in" };

export default async function Page({ searchParams }: PageProps<"/admin/login">) {
  const [{ off }, s] = await Promise.all([searchParams, getSession()]);
  if (s?.profile?.active) redirect("/admin");
  return (
    <>
      <h1 className="mb-6">Sign in</h1>
      {off && <p className="mb-5 border-l-4 border-bad bg-[#fdf0ee] px-4 py-3">This account is switched off. Ask an owner to turn it back on.</p>}
      <LoginForm />
      <p className="mt-6"><Link className="font-semibold underline underline-offset-4" href="/admin/forgot">Forgot your password?</Link></p>
    </>
  );
}
