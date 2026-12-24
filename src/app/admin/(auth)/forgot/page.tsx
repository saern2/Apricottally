import type { Metadata } from "next";
import Link from "next/link";
import { ForgotForm } from "../forms";

export const metadata: Metadata = { title: "Reset your password" };

export default function Page() {
  return (
    <>
      <h1 className="mb-6">Reset your password</h1>
      <ForgotForm />
      <p className="mt-6"><Link className="font-semibold underline underline-offset-4" href="/admin/login">Back to sign in</Link></p>
    </>
  );
}
