import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSession, nextPage } from "@/lib/auth";
import { emailReady } from "@/lib/email";
import { logout } from "../actions";
import { EmailCodeForm, MfaForm } from "../forms";

export const metadata: Metadata = { title: "Second step" };

const link = "font-semibold underline underline-offset-4";

export default async function Page({ searchParams }: PageProps<"/admin/mfa">) {
  const [{ by, next: to }, s] = await Promise.all([searchParams, getSession()]);
  if (!s) redirect("/admin/login");
  if (!s.profile?.active) redirect("/admin/login?off=1");
  const next = to === "password" || to === "security" ? to : undefined;
  const app = !emailReady() || s.needsApp || (by === "app" && s.hasApp);
  // Changing a password or removing the app asks for the app itself, even after an email code.
  if (s.passed && !(app && by === "app" && s.hasApp && !s.usedApp)) redirect(nextPage(next));
  return (
    <>
      <h1 className="mb-6">{!app ? "Check your email" : s.hasApp ? "Enter your app’s code" : "Protect your account"}</h1>
      {app ? <MfaForm enrolled={s.hasApp} next={next} /> : <EmailCodeForm sent={s.codeSent} email={s.profile.email} />}
      {app && s.hasApp && <p className="hint mt-6">Lost your phone? Ask an owner to remove your authenticator app.</p>}
      {!app && s.hasApp && <p className="mt-6"><Link className={link} href="/admin/mfa?by=app">Use your authenticator app instead</Link></p>}
      {app && s.hasApp && emailReady() && !s.needsApp && !s.passed && !next && <p className="mt-6"><Link className={link} href="/admin/mfa">Use an email code instead</Link></p>}
      <form action={logout} className="mt-6"><button className={`cursor-pointer ${link}`}>Sign out</button></form>
    </>
  );
}
