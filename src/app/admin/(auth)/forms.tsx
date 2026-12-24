"use client";

import { useActionState } from "react";
import { forgot, login, setPassword, startMfa, useEmailLink as openEmailLink, verifyMfa, type State } from "./actions";

const Problem = ({ state }: { state: State }) => <div role="alert">{state.error && <p className="mb-5 border-l-4 border-bad bg-[#fdf0ee] px-4 py-3">{state.error}</p>}</div>;

export function LoginForm() {
  const [state, act, busy] = useActionState(login, {});
  return (
    <form action={act}>
      <Problem state={state} />
      <label className="label">Email<input className="field" name="email" type="email" autoComplete="username" required /></label>
      <label className="label mt-5">Password<input className="field" name="password" type="password" autoComplete="current-password" required /></label>
      <button className="button mt-7 w-full" disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
    </form>
  );
}

export function ForgotForm() {
  const [state, act, busy] = useActionState(forgot, {});
  if (state.done) return <p role="status">{state.done}</p>;
  return (
    <form action={act}>
      <Problem state={state} />
      <label className="label">Email<input className="field" name="email" type="email" autoComplete="username" required /></label>
      <button className="button mt-7 w-full" disabled={busy}>Send me a link</button>
    </form>
  );
}

export function LinkForm({ token, type }: { token: string; type: string }) {
  const [state, act, busy] = useActionState(openEmailLink, {});
  return (
    <form action={act}>
      <Problem state={state} />
      <input type="hidden" name="token_hash" value={token} />
      <input type="hidden" name="type" value={type} />
      <button className="button w-full" disabled={busy}>Choose my password</button>
    </form>
  );
}

export function PasswordForm() {
  const [state, act, busy] = useActionState(setPassword, {});
  return (
    <form action={act}>
      <Problem state={state} />
      <label className="label">New password<input className="field" name="password" type="password" autoComplete="new-password" minLength={12} required /></label>
      <p className="hint">At least 12 characters, with letters and a number.</p>
      <label className="label mt-5">Same password again<input className="field" name="again" type="password" autoComplete="new-password" required /></label>
      <button className="button mt-7 w-full" disabled={busy}>Save password</button>
    </form>
  );
}

function Code({ next, prev }: { next?: string; prev: State }) {
  const [state, act, busy] = useActionState(verifyMfa, prev);
  return (
    <form action={act}>
      <Problem state={state} />
      <input type="hidden" name="next" value={next ?? ""} />
      <label className="label">6-digit code<input className="field text-center text-2xl tracking-[.3em]" name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={7} required autoFocus /></label>
      <button className="button mt-7 w-full" disabled={busy}>{busy ? "Checking…" : "Continue"}</button>
    </form>
  );
}

export function MfaForm({ enrolled, next }: { enrolled: boolean; next?: string }) {
  const [setup, start, busy] = useActionState(startMfa, {});
  if (enrolled) return <Code next={next} prev={{}} />;
  if (!setup.qr)
    return (
      <form action={start}>
        <Problem state={setup} />
        <p>You need an authenticator app on your phone, such as Google Authenticator, Microsoft Authenticator or 1Password.</p>
        <button className="button mt-7 w-full" disabled={busy}>I have one, show the code</button>
      </form>
    );
  return (
    <>
      <p>Scan this with your authenticator app, then type the 6 digits it shows.</p>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={setup.qr} alt="Code to scan with your authenticator app" width={200} height={200} className="mx-auto my-5" />
      <details className="mb-5"><summary className="cursor-pointer font-semibold">Can’t scan it?</summary><p className="mt-2 break-all">Type this into the app: <code>{setup.secret}</code></p></details>
      <Code next={next} prev={{}} />
    </>
  );
}
