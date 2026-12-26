import type { Metadata } from "next";
import { requireOwner, type Profile } from "@/lib/auth";
import { emailReady } from "@/lib/email";
import { resetApp, setActive, setRole } from "./actions";
import { ActionButton, ConfirmButton, Fresh } from "../ui";
import { secretDb } from "@/lib/supabase";
import { InviteForm, NewLink } from "./invite";

export const metadata: Metadata = { title: "People" };

export default async function Page() {
  const { db, me } = await requireOwner();
  const [{ data }, users] = await Promise.all([db.from("profiles").select("*").order("created_at"), secretDb().auth.admin.listUsers({ perPage: 1000 })]);
  const waiting = new Set(users.data.users.filter((u) => !u.email_confirmed_at).map((u) => u.id));
  const people = (data ?? []) as Profile[];
  const owners = people.filter((p) => p.role === "owner" && p.active).length;
  return (
    <>
      <h1>People</h1>
      <p className="mt-2 max-w-xl text-soft">Who can sign in here. Editors manage content and leads. Owners also manage prices, settings, people and exports.</p>
      {owners < 2 && <p className="mt-6 max-w-xl border-l-4 border-apricot bg-[#fff8f0] px-4 py-3">Add a second owner. If the only owner gets locked out, nobody else can let them back in.</p>}
      <ul className="mt-8 border-t border-line">
        {people.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-x-5 gap-y-3 border-b border-line py-4">
            <div className="min-w-0 flex-1 basis-64"><p className="font-semibold">{p.name}{p.id === me.id && " (you)"}</p><p className="text-base break-all text-soft">{p.email}</p></div>
            <p className="font-semibold">{p.active ? (p.role === "owner" ? "Owner" : "Editor") : "Switched off"}{waiting.has(p.id) && <span className="block text-base font-normal text-soft">Hasn’t joined yet</span>}</p>
            {p.id !== me.id && (
              <div className="flex flex-wrap gap-2">
                {p.active && waiting.has(p.id) && <NewLink id={p.id} name={p.name} />}
                {p.active && <ActionButton run={setRole.bind(null, p.id, p.role === "owner" ? "editor" : "owner")} label={`Make ${p.role === "owner" ? "editor" : "owner"}: ${p.name}`}>Make {p.role === "owner" ? "editor" : "owner"}</ActionButton>}
                {p.active && <ConfirmButton run={resetApp.bind(null, p.id)} title={`Remove ${p.name}’s authenticator app?`} body={`Only do this if you’ve spoken to them, for example because they lost their phone. ${emailReady() ? "They’ll sign in with an email code." : "They’ll set up a new app next time they sign in."}`} yes="Remove it">Remove authenticator</ConfirmButton>}
                <ActionButton run={setActive.bind(null, p.id, !p.active)} label={`Switch ${p.active ? "off" : "on"}: ${p.name}`}>{p.active ? "Switch off" : "Switch on"}</ActionButton>
              </div>
            )}
          </li>
        ))}
      </ul>
      <section className="mt-10 max-w-md"><h2>Invite someone</h2><p className="mt-2 text-soft">You’ll get a private link to send them yourself. No email goes out.</p><Fresh><InviteForm /></Fresh></section>
    </>
  );
}
