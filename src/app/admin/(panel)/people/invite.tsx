"use client";

import { useActionState, useState, useTransition } from "react";
import { invite, newLink } from "./actions";

/** Shown once, to the owner who asked for it. It isn't stored anywhere. */
function LinkBox({ link }: { link: string }) {
  const [said, setSaid] = useState("");
  const copy = async () => {
    try { await navigator.clipboard.writeText(link); setSaid("Copied."); }
    catch { setSaid("Select the link and copy it yourself."); }
  };
  return (
    <div className="order-last w-full basis-full border-l-4 border-apricot bg-[#fff8f0] px-4 py-4">
      <label className="label">Invite link<input className="field" readOnly value={link} onFocus={(e) => e.target.select()} /></label>
      <p className="hint">Send this only to them. It works once and lasts an hour. Whoever opens it can set the password.</p>
      <div className="mt-4 flex flex-wrap items-center gap-4"><button type="button" className="button" onClick={copy}>Copy link</button><span role="status">{said}</span></div>
    </div>
  );
}

export function NewLink({ id, name }: { id: string; name: string }) {
  const [state, setState] = useState<{ error?: string; link?: string }>({});
  const [busy, start] = useTransition();
  return (
    <>
      <button type="button" className="button-plain" aria-label={`Get invite link: ${name}`} disabled={busy} onClick={() => start(async () => setState(await newLink(id)))}>{busy ? "Making…" : "Get invite link"}</button>
      <span role="alert" className={state.error ? "error w-full basis-full" : "contents"}>{state.error}</span>
      {state.link && <LinkBox key={state.link} link={state.link} />}
    </>
  );
}

export function InviteForm() {
  const [state, act, busy] = useActionState(invite, {});
  return (
    <form action={act} className="mt-4 grid gap-5">
      <label className="label">Name<input className="field" name="name" required /></label>
      <label className="label">Email<input className="field" name="email" type="email" required /></label>
      <label className="label">Role<select className="field" name="role"><option value="editor">Editor</option><option value="owner">Owner</option></select></label>
      <p role="alert" className={state.error ? "error" : "contents"}>{state.error}</p>
      <div><button className="button" disabled={busy}>{busy ? "Making…" : "Make invite link"}</button></div>
      <p role="status" className={state.link ? "font-medium text-good" : "contents"}>{state.link && "The link is ready."}</p>
      {state.link && <LinkBox key={state.link} link={state.link} />}
    </form>
  );
}
