"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import type { Status } from "@/lib/content";
import { statusNames } from "@/lib/content";

const tones: Record<Status, string> = { published: "bg-[#dff0e6] text-good", draft: "bg-mist text-navy", hidden: "bg-[#e6e6e9] text-[#43464d]" };
export const Badge = ({ status }: { status: Status }) => <span className={`inline-block rounded px-2.5 py-0.5 text-[15px] font-semibold ${tones[status]}`}>{statusNames[status]}</span>;

/**
 * The router keeps pages you leave in memory, with whatever was typed in them. This drops a form when you
 * leave, so coming back shows what is saved, and two forms never share field names.
 */
export function Fresh({ children }: { children: React.ReactNode }) {
  const [here, setHere] = useState(true);
  useEffect(() => {
    setHere(true); // eslint-disable-line react-hooks/set-state-in-effect -- runs again each time the page is shown
    return () => setHere(false);
  }, []);
  return here ? children : null;
}

export type Result = { error?: string } | void;

/** A button that runs a change on the server and shows what went wrong, if anything. */
export function ActionButton({ run, children, plain = true, label, disabled }: { run: () => Promise<Result>; children: React.ReactNode; plain?: boolean; label?: string; disabled?: boolean }) {
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <>
      <button type="button" aria-label={label} className={plain ? "button-plain" : "button"} disabled={busy || disabled}
        onClick={() => start(async () => setError((await run())?.error ?? ""))}>{children}</button>
      <span role="alert" className={error ? "error w-full basis-full" : "contents"}>{error}</span>
    </>
  );
}

export function ConfirmButton({ run, children, title, body, yes }: { run: () => Promise<Result>; children: React.ReactNode; title: string; body: string; yes: string }) {
  const box = useRef<HTMLDialogElement>(null);
  const [busy, start] = useTransition();
  const [error, setError] = useState("");
  return (
    <>
      <button type="button" className="button-plain" onClick={() => box.current?.showModal()}>{children}</button>
      <dialog ref={box} aria-label={title} className="m-auto w-[min(460px,calc(100%-40px))] bg-white p-7 text-navy backdrop:bg-navy/60">
        <h2>{title}</h2>
        <p className="mt-3">{body}</p>
        <p role="alert" className="error">{error}</p>
        <div className="mt-6 flex flex-wrap gap-3">
          <button type="button" className="button bg-bad! text-white! hover:bg-[#861a0c]!" disabled={busy}
            onClick={() => start(async () => { const r = await run(); if (r?.error) setError(r.error); else box.current?.close(); })}>{yes}</button>
          <button type="button" className="button-plain" autoFocus onClick={() => box.current?.close()}>Keep it</button>
        </div>
      </dialog>
    </>
  );
}
