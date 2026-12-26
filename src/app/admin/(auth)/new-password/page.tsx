import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { PasswordForm } from "../forms";

export const metadata: Metadata = { title: "Choose a password" };

export default async function Page() {
  const s = await getSession();
  if (!s?.profile?.active) redirect("/admin/login");
  if (s.hasApp && !s.usedApp) redirect("/admin/mfa?by=app&next=password");
  return (
    <>
      <h1 className="mb-6">Choose a password</h1>
      <PasswordForm />
    </>
  );
}
