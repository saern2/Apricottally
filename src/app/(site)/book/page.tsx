 
import { money } from "@/lib/content";
import { getSite } from "@/lib/site";
import { BookingForm, meta, Shell } from "../shell";

const path = "/book";
export const metadata = meta(path, "Book a trust account health check", "Tell us four things about your properties. We’ll arrange a short call and confirm the price before any work starts.");

export default async function Page() {
  const site = await getSite();
  const { settings: s, prices: { health_check: check } } = site;
  return (
    <Shell path={path} name="Book" book="page">
      <section className="ptop" id="book"><div className="in">
        <div><h1>Find out if your trust account adds up</h1><p>Tell us four things. We’ll arrange a short call, then check one account and show you what we find, in writing.</p>{check && <p><strong>From {money(check.price_from)}, taken off your first month if you stay.</strong></p>}</div>
        <div style={{ color: "var(--ink)" }} className="bookform"><BookingForm site={site} path={path} /></div>
      </div></section>
      <section className="pad"><div className="in">
        <h2>What happens next</h2>
        <ol className="steps">
          <li><h3>We reply by email</h3><p>To agree a time for a short call.</p></li>
          <li><h3>We talk</h3><p>About your doors, your software and what worries you.</p></li>
          <li><h3>You see the price</h3><p>In writing, before any work starts.</p></li>
          <li><h3>You decide</h3><p>If we’re not the right fit, we’ll say so.</p></li>
        </ol>
        {(s.contact_email || s.phone) && <p style={{ marginTop: 48 }}>Rather talk first? {s.contact_email && <>Email <a href={`mailto:${s.contact_email}`}>{s.contact_email}</a></>}{s.contact_email && s.phone && " or call "}{!s.contact_email && s.phone && "Call "}{s.phone && <a href={`tel:${s.phone.replace(/[^+\d]/g, "")}`}>{s.phone}</a>}.{s.hours && ` ${s.hours}.`}</p>}
      </div></section>
    </Shell>
  );
}
