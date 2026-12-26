import type { Metadata } from "next";
import Link from "next/link";
import { requireStaff } from "@/lib/auth";
import { emailReady } from "@/lib/email";
import { removeApp } from "../../(auth)/actions";
import { MfaForm } from "../../(auth)/forms";
import { ConfirmButton, Fresh } from "../ui";

export const metadata: Metadata = { title: "Password and sign-in" };

const On = ({ on }: { on: boolean }) => <span className={`ml-3 inline-block rounded px-2.5 py-0.5 align-middle font-body text-[15px] font-semibold ${on ? "bg-[#dff0e6] text-good" : "bg-[#e6e6e9] text-[#43464d]"}`}>{on ? "On" : "Off"}</span>;

export default async function Page() {
  const { me, hasApp } = await requireStaff();
  const email = emailReady();
  return (
    <>
      <h1>Password and sign-in</h1>
      <section className="mt-8 max-w-xl border-t border-line pt-6">
        <h2>Password</h2>
        <p className="mt-2 text-soft">Changing it signs you out everywhere else.</p>
        <p className="mt-4"><Link className="button-plain" href="/admin/new-password">Change password</Link></p>
      </section>
      <section className="mt-8 max-w-xl border-t border-line pt-6">
        <h2>Email code<On on={email} /></h2>
        <p className="mt-2 text-soft">{email ? <>Recommended. Each time you sign in, we email a code to <strong className="break-all">{me.email}</strong>.</> : "This starts once the site’s email service is connected. Until then, you sign in with your authenticator app."}</p>
      </section>
      <section className="mt-8 max-w-xl border-t border-line pt-6">
        <h2>Authenticator app<On on={hasApp} /></h2>
        <p className="mt-2 mb-5 text-soft">{email ? "Optional. It’s a backup for when an email is late. Once it’s on, changing or resetting your password also needs the app, so someone who gets into your email can’t take over your account." : "You need this for now."}</p>
        {!hasApp ? <Fresh><MfaForm enrolled={false} next="security" /></Fresh> : email && (
          <ConfirmButton run={removeApp} title="Remove your authenticator app?" body="You’ll sign in with an email code only. We’ll ask for a code from the app first." yes="Remove it">Remove authenticator app</ConfirmButton>
        )}
      </section>
    </>
  );
}
