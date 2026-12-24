"use client";

import { useActionState } from "react";
import { invite } from "./actions";

export function InviteForm() {
  const [state, act, busy] = useActionState(invite, {});
  return (
    <form action={act} className="mt-4 grid gap-5">
      <label className="label">Name<input className="field" name="name" required /></label>
      <label className="label">Email<input className="field" name="email" type="email" required /></label>
      <label className="label">Role<select className="field" name="role"><option value="editor">Editor</option><option value="owner">Owner</option></select></label>
      <p role="alert" className={state.error ? "error" : "contents"}>{state.error}</p>
      <p role="status" className={state.done ? "font-medium text-good" : "contents"}>{state.done}</p>
      <div><button className="button" disabled={busy}>{busy ? "Sending…" : "Send invite"}</button></div>
    </form>
  );
}
