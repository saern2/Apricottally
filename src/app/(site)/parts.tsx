/* eslint-disable @next/next/no-html-link-for-pages -- see shell.tsx */
"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { Logo } from "@/components/logo";
import { money } from "@/lib/content";
import { software, states } from "@/lib/options";
import { addDetails, sendLead, type LeadState } from "./actions";

export function Header({ links, path, book }: { links: [string, string][]; path: string; book: string }) {
  const [open, setOpen] = useState(false);
  const [down, setDown] = useState(false);
  useEffect(() => {
    const look = () => setDown(scrollY > 40);
    look();
    addEventListener("scroll", look, { passive: true });
    return () => removeEventListener("scroll", look);
  }, []);
  return (
    <header className={down || open ? "on" : undefined}>
      <div className="in">
        <a className="logo" href="/" aria-label="Apricot Tally home"><Logo /></a>
        <nav id="nav" aria-label="Main" className={open ? "open" : undefined}>
          {links.map(([href, label]) => <a key={href} href={href} aria-current={href === path ? "page" : undefined} onClick={() => setOpen(false)}>{label}</a>)}
        </nav>
        <a className="btn sm" href={book}>Book a health check</a>
        <button id="menu" type="button" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>Menu</button>
      </div>
    </header>
  );
}

/** On phones, keeps the booking button in reach until the form itself is on screen. */
export function StickyBook() {
  const [show, setShow] = useState(false);
  useEffect(() => {
    const form = document.getElementById("book");
    const look = () => setShow(scrollY > 500 && !!form && form.getBoundingClientRect().top > innerHeight);
    look();
    addEventListener("scroll", look, { passive: true });
    return () => removeEventListener("scroll", look);
  }, []);
  return <div className={`stick${show ? " on" : ""}`}><a className="btn" href="#book">Book a trust account health check</a></div>;
}

let plausible = "";
/** Counts a visit or an event without cookies or personal details. Web addresses are sent without anything after "?". */
export function track(name: string) {
  if (!plausible) return;
  fetch("https://plausible.io/api/event", {
    method: "POST", keepalive: true, headers: { "Content-Type": "text/plain" },
    body: JSON.stringify({ name, domain: plausible, url: location.origin + location.pathname, referrer: document.referrer || null }),
  }).catch(() => {});
}
export function Visits({ domain }: { domain: string }) {
  useEffect(() => {
    if (plausible) return;
    plausible = domain;
    track("pageview");
    const click = (e: MouseEvent) => {
      const name = (e.target as Element).closest<HTMLElement>("[data-event]")?.dataset.event;
      if (name) track(name);
    };
    document.addEventListener("click", click);
  }, [domain]);
  return null;
}

export function SampleReport() {
  const [fixed, setFixed] = useState(false);
  const row = (label: string, value: string, cls = "") => <div className={`r ${cls}`}><span>{label}</span><span>{value}</span></div>;
  return (
    <div className="sheet"><div className="paper">
      <h3>Do these three numbers match?</h3><p className="meta">Sample report. All figures are invented.</p>
      {row("Bank statement balance", "184,220.15")}{row("Deposits still clearing", "3,450.00")}{row("Checks not cashed yet", "(6,915.40)")}{row("The bank holds", "180,754.75", "t")}
      <div className="r gp t" style={{ borderWidth: 0 }}><span>Your books say</span><span>180,754.75</span></div>
      {row("Owed to owners", "96,104.75", "gp")}{row("Owed to tenants (deposits)", fixed ? "84,650.00" : "83,250.00")}{row("You owe people", fixed ? "180,754.75" : "179,354.75", "t")}
      <div className="res" aria-live="polite"><span>{fixed ? "All three match. Every dollar has a name on it." : "$1,400 has no name on it. Someone is owed this money."}</span><strong>{fixed ? "0.00" : "1,400.00"}</strong></div>
      <button className="btn fix" type="button" onClick={() => setFixed(!fixed)}>{fixed ? "Show it as we found it" : "Put the deposit under the right tenant"}</button>
    </div></div>
  );
}

const questions = [
  "Were last month’s books matched to the bank within 30 days?",
  "Do owner balances plus tenant deposits add up to what the bank holds?",
  "Is every owner’s balance at zero or above?",
  "Can you explain every check that hasn’t been cashed in 90 days?",
  "Did a second person check last month’s books?",
];

export function SelfCheck() {
  const [answers, setAnswers] = useState<Record<number, string>>({});
  const n = Object.keys(answers).length, look = Object.values(answers).filter((a) => a !== "Yes").length;
  const title = n < 5 ? `${n} of 5 answered` : look ? `${look} ${look > 1 ? "things" : "thing"} to look at` : "Five out of five";
  const text = !n ? "Your result builds here as you answer."
    : n < 5 ? (look ? `${look} to look at so far.` : "Good so far.")
    : look ? "This doesn’t prove anything is wrong. It shows where nobody is certain, and that’s where a health check starts."
    : "That’s a strong month. A health check would confirm it in writing. You may not need us.";
  return (
    <div className="in">
      <div>
        <h2>Five questions to ask about your own books</h2>
        <p>Answer from memory. It’s free, and nothing you choose is sent or saved.</p>
        <div className="out" aria-live="polite"><strong>{title}</strong><p>{text}</p><a className="btn" href="#book">Book a trust account health check</a></div>
      </div>
      <div id="qs">
        {questions.map((q, i) => (
          <fieldset key={q}><legend>{q}</legend><div className="ch">
            {["Yes", "No", "Not sure"].map((a) => <label key={a}><input type="radio" name={`q${i}`} checked={answers[i] === a} onChange={() => setAnswers({ ...answers, [i]: a })} /><span>{a}</span></label>)}
          </div></fieldset>
        ))}
      </div>
    </div>
  );
}

export function Calculator({ from, to, minimum }: { from: number; to: number; minimum: number }) {
  const [doors, setDoors] = useState(180);
  const low = Math.max(minimum, doors * from), high = Math.max(minimum, doors * to);
  const note = low === high && low === minimum && minimum ? `Estimated per month. The ${money(minimum)} minimum applies.`
    : low === minimum && minimum && doors * from < minimum ? `Estimated per month, at up to ${money(to)} a door. The ${money(minimum)} minimum applies.`
    : `Estimated per month, at ${from === to ? money(from) : `${money(from)} to ${money(to)}`} a door.`;
  return (
    <div className="calc">
      <label htmlFor="doors">Doors you manage <output htmlFor="doors">{doors}</output></label>
      <input type="range" id="doors" min={50} max={400} step={10} value={doors} onChange={(e) => setDoors(Number(e.target.value))} style={{ "--p": `${(doors - 50) / 3.5}%` } as React.CSSProperties} />
      <div className="sum" aria-live="polite">{low === high ? money(low) : `${money(low)} to ${money(high)}`}</div>
      <p>{note}</p>
      <a className="btn" href="#book">Book a trust account health check</a>
    </div>
  );
}

type Problems = Record<string, string> | undefined;
const bad = (fields: Problems, name: string) => ({ "aria-invalid": fields?.[name] ? true : undefined, "aria-describedby": fields?.[name] ? `${name}-e` : undefined });
const Err = ({ fields, name }: { fields: Problems; name: string }) => fields?.[name] ? <span className="err" id={`${name}-e`}>{fields[name]}</span> : null;

/** Runs a form's action, moves focus to the first problem, and keeps what was typed. */
function useForm(action: (s: LeadState, f: FormData) => Promise<LeadState>, start: LeadState) {
  const [state, act, busy] = useActionState<LeadState, FormData>(action, start);
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => { form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(); }, [state]);
  const props = { ref: form, noValidate: true, onSubmit: (e: React.FormEvent<HTMLFormElement>) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => act(data)); } };
  return { state, busy, props };
}

export function LeadForm({ from, privacy }: { from: string; privacy: boolean }) {
  const { state, busy, props } = useForm(sendLead, {});
  useEffect(() => { if (state.step) track("Lead sent"); }, [state.step]);
  if (state.step === 3) return <Thanks booking={null} />;
  if (state.step === 2) return <Details start={state} />;
  const f = state.fields;
  return (
    <form {...props}>
      <h2 className="h3">Book a trust account health check</h2>
      <label className="h">Your name<input name="name" autoComplete="name" {...bad(f, "name")} /><Err fields={f} name="name" /></label>
      <label className="h">Work email<input name="email" type="email" autoComplete="email" {...bad(f, "email")} /><Err fields={f} name="email" /></label>
      <label className="h">Doors you manage<input name="doors" inputMode="numeric" {...bad(f, "doors")} /><Err fields={f} name="doors" /></label>
      <label className="h">Software<select name="software">{software.map((s) => <option key={s}>{s}</option>)}</select></label>
      <label className="trap" aria-hidden="true">Leave this empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
      <input type="hidden" name="from" value={from} />
      <p className="n">We use this to reply to you{privacy && <>, as our <a href="/privacy">privacy page</a> explains</>}. Please don’t send bank details or tenant information.</p>
      <button className="btn" disabled={busy}>{busy ? "Sending…" : "Request my health check"}</button>
      <div role="alert">{state.error && <span className="err">{state.error}</span>}</div>
    </form>
  );
}

function Thanks({ booking, children }: { booking?: string | null; children?: React.ReactNode }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => box.current?.focus(), []);
  return (
    <div className="sent" ref={box} tabIndex={-1} role="status">
      <h2 className="h3">Thank you. We have your details.</h2>
      <p>{booking ? "Pick a time for your call now, or we’ll email you to arrange one." : "We’ll email you to arrange a short call."}</p>
      {booking && <a className="btn" href={booking} data-event="Calendar opened">Pick a time</a>}
      {children}
    </div>
  );
}

function Details({ start }: { start: LeadState }) {
  const { state, busy, props } = useForm(addDetails, start);
  useEffect(() => { if (state.step === 3) track("Details added"); }, [state.step]);
  if (state.step === 3) return <Thanks key="done" booking={state.booking} />;
  const f = state.fields;
  return (
    <div className="after">
      <Thanks booking={state.booking} />
      <form {...props}>
        <h2 className="h3">Want the call to be more useful?</h2>
        <p className="n">Every box is optional.</p>
        <label className="h">Company<input name="company" autoComplete="organization" {...bad(f, "company")} /><Err fields={f} name="company" /></label>
        <label className="h">State<select name="state" defaultValue="" {...bad(f, "state")}><option value="">Choose a state</option>{states.map((s) => <option key={s}>{s}</option>)}</select><Err fields={f} name="state" /></label>
        <label>How many months behind are your books?<input name="months_behind" inputMode="numeric" {...bad(f, "months_behind")} /><Err fields={f} name="months_behind" /></label>
        <label>Who does your books today?<input name="current_setup" {...bad(f, "current_setup")} /><Err fields={f} name="current_setup" /></label>
        <label>What worries you most?<textarea name="message" rows={3} {...bad(f, "message")} /><Err fields={f} name="message" /></label>
        <button className="btn" disabled={busy}>{busy ? "Sending…" : "Add these details"}</button>
        <div role="alert">{state.error && <span className="err">{state.error}</span>}</div>
      </form>
    </div>
  );
}
