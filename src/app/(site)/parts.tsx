"use client";

import { startTransition, useActionState, useEffect, useRef, useState } from "react";
import { Logo } from "@/components/logo";
import { money } from "@/lib/content";
import { sendLead, type LeadState } from "./actions";
import { software } from "./software";

export function Header({ links }: { links: [string, string][] }) {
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
        <a className="logo" href="#top"><Logo /></a>
        <nav id="nav" aria-label="Main" className={open ? "open" : undefined}>
          {links.map(([href, label]) => <a key={href} href={href} onClick={() => setOpen(false)}>{label}</a>)}
        </nav>
        <a className="btn sm" href="#book">Book a health check</a>
        <button id="menu" type="button" aria-expanded={open} aria-controls="nav" onClick={() => setOpen(!open)}>Menu</button>
      </div>
    </header>
  );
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

export function LeadForm() {
  const [state, act, busy] = useActionState<LeadState, FormData>(sendLead, {});
  const form = useRef<HTMLFormElement>(null);
  const done = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (state.sent) done.current?.focus();
    else form.current?.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
  }, [state]);
  if (state.sent)
    return (
      <div className="sent" ref={done} tabIndex={-1} role="status">
        <h3>Thank you. We have your details.</h3>
        <p>{state.booking ? "Pick a time for your call now, or we’ll email you to arrange one." : "We’ll email you to arrange a short call."}</p>
        {state.booking && <a className="btn" href={state.booking}>Pick a time</a>}
      </div>
    );
  const field = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className="h">{label}<input name={name} aria-invalid={state.fields?.[name] ? true : undefined} aria-describedby={state.fields?.[name] ? `${name}-e` : undefined} {...props} />
      {state.fields?.[name] && <span className="err" id={`${name}-e`}>{state.fields[name]}</span>}</label>
  );
  return (
    <form ref={form} noValidate onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => act(data)); }}>
      <h3>Book a trust account health check</h3>
      {field("name", "Your name", { autoComplete: "name" })}
      {field("email", "Work email", { type: "email", autoComplete: "email" })}
      {field("doors", "Doors you manage", { inputMode: "numeric" })}
      <label className="h">Software<select name="software">{software.map((s) => <option key={s}>{s}</option>)}</select></label>
      <label className="trap" aria-hidden="true">Leave this empty<input name="website" tabIndex={-1} autoComplete="off" /></label>
      <p className="n">Please don’t send bank details or tenant information here.</p>
      <button className="btn" disabled={busy}>{busy ? "Sending…" : "Request my health check"}</button>
      <div role="alert">{state.error && <span className="err">{state.error}</span>}</div>
    </form>
  );
}
