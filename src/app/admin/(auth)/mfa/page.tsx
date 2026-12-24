import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { logout } from "../actions";
import { MfaForm } from "../forms";

export const metadata: Metadata = { title: "Second step" };

export default async function Page({ searchParams }: PageProps<"/admin/mfa">) {
  const [{ next }, s] = await Promise.all([searchParams, getSession()]);
  if (!s) redirect("/admin/login");
  if (!s.profile?.active) redirect("/admin/login?off=1");
  if (s.passedMfa) redirect(next === "password" ? "/admin/new-password" : "/admin");
  return (
    <>
      <h1 className="mb-6">{s.hasMfa ? "Enter your code" : "Protect your account"}</h1>
      <MfaForm enrolled={s.hasMfa} next={next === "password" ? "password" : undefined} />
      {s.hasMfa && <p className="hint mt-6">Lost your phone? Ask an owner to reset your second step.</p>}
      <form action={logout} className="mt-6"><button className="cursor-pointer font-semibold underline underline-offset-4">Sign out</button></form>
    </>
  );
}
