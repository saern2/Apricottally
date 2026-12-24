/* eslint-disable @next/next/no-img-element -- pictures are already sized and compressed */
import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { money } from "@/lib/content";
import { getSite } from "@/lib/site";
import { Calculator, Header, LeadForm, SampleReport, SelfCheck } from "./parts";
import "./site.css";

export const metadata: Metadata = {
  title: { absolute: "Apricot Tally: trust account bookkeeping for property managers" },
  description: "Know whose money is in your trust account, to the dollar. Monthly trust account bookkeeping for residential property managers on AppFolio or Buildium.",
};

export default async function Home() {
  const { settings, teamPhoto, team, quotes, prices, faqs } = await getSite();
  const { health_check: check, monthly, back_books: rescue, extra_account: extra } = prices;
  const homeFaqs = faqs.filter((f) => f.page === "home");
  const anyPrice = check || monthly || rescue || extra;
  const links: [string, string][] = [["#services", "Services"], ["#process", "How it works"]];
  if (anyPrice) links.push(["#pricing", "Pricing"]);
  links.push(["#security", "Security"]);
  if (homeFaqs.length) links.push(["#questions", "Questions"]);
  const priceRows = [check && [check.name, `from ${money(check.price_from)}`], extra && [extra.name, `from ${money(extra.price_from)} ${extra.unit ?? ""}`], rescue && [rescue.name, `from ${money(rescue.price_from)} ${rescue.unit ?? ""}`]].filter((x): x is string[] => !!x);

  return (
    <div className="site">
      <a className="skip" href="#main">Skip to content</a>
      <Header links={links} />
      <main id="main">
        <section className="hero" id="top">
          <div className="in"><div className="say">
            <h1>Know whose money is in your trust account, to the dollar.</h1>
            <p>Every month we check your bank, your books and every owner’s balance against each other. Your broker gets one clear report to review and sign.</p>
            <div className="acts"><a className="btn" href="#book">Book a trust account health check</a><a className="lnk" href="#sample">See how money goes missing</a></div>
            {check && <small>From {money(check.price_from)}. It comes off your first month if you stay with us.</small>}
          </div></div>
          <picture><source media="(max-width:820px)" srcSet="/img/hero-tall.webp" width={1080} height={1440} /><img src="/img/hero-wide.webp" width={2560} height={1440} fetchPriority="high" alt="Apartment buildings and houses with lit windows standing on the pages of an open trust account ledger at dusk" /></picture>
        </section>

        <section className="paths" aria-label="Where to start">
          <a href="#check"><h2>My books look fine. I want to be sure.</h2><p>We check one trust account and show you, in writing, what adds up and what doesn’t.</p><span>See the health check</span></a>
          <a href="#rescue"><h2>I’m months behind. I need to catch up.</h2><p>We find the last month that was right, then fix each month after it until you’re current.</p><span>See Back-books Rescue</span></a>
        </section>

        <section className="proof pad" id="sample"><div className="in">
          <div>
            <h2>Your bank balance can be right while your books are wrong</h2>
            <p>A tenant pays a $1,400 deposit. It lands in your bank. Nobody puts it under the tenant’s name.</p>
            <p>The bank looks fine, so nobody notices. Then the tenant moves out and asks for the money back.</p>
            <p><strong>One check catches it: add up everyone you owe, and compare that with what the bank holds.</strong> We do that every month.</p>
          </div>
          <SampleReport />
        </div></section>

        <section className="ppl pad" id="people"><div className="in">
          <div className="top"><h2>Know who is looking after your books</h2><p>You’ll know the name of the person who does your books, and the name of the person who checks them.</p></div>
          {teamPhoto && (
            <div className="stage">
              <div className="photo"><img src={teamPhoto.src} alt={teamPhoto.alt} width={teamPhoto.width} height={teamPhoto.height} loading="lazy" /></div>
              <ul className="slips" aria-label="Sample of a finished month"><li><b>Bank matched</b><span>Sample: 180,754.75</span></li><li><b>Checked by a second person</b><span>Sample: reviewer’s name and date</span></li><li><b>Ready for your broker</b><span>Sample: to review and sign</span></li></ul>
            </div>
          )}
          {team.length > 0 && (
            <ul className="crew" id="team">
              {team.map((t) => (
                <li key={t.id}>
                  {t.photo && <img src={t.photo.src} alt={t.photo.alt} width={t.photo.width} height={t.photo.height} loading="lazy" />}
                  <h3>{t.name}</h3><p>{t.job_title}{t.credentials && `, ${t.credentials}`}</p>
                  {t.is_reviewer && <p className="rev">Reviews every month before you see it</p>}
                  {t.bio && <p>{t.bio}</p>}
                </li>
              ))}
            </ul>
          )}
          <ol className="why">
            <li><h3>We can’t move your money</h3><p>Our bank access is read-only. We can look, and that’s all.</p></li>
            <li><h3>Two people see every month</h3><p>One does the work. Another checks it before it reaches you.</p></li>
            <li><h3>Your broker has the final say</h3><p>We prepare the report. Only your licensed broker signs it.</p></li>
            {monthly ? <li><h3>You see the price first</h3><p>It’s on this page. We confirm it before you commit to a monthly plan.</p></li>
              : <li><h3>You see the price first</h3><p>We confirm it in writing before you commit to a monthly plan.</p></li>}
          </ol>
        </div></section>

        {quotes.length > 0 && (
          <section className="pad" id="clients"><div className="in"><h2>What clients say</h2><div className="quotes">
            {quotes.map((q) => (
              <figure key={q.id}><blockquote>“{q.quote}”</blockquote>
                <figcaption>{q.photo && <img src={q.photo.src} alt={q.photo.alt} width={54} height={54} loading="lazy" />}<span><b>{q.client_name}</b>{[q.client_role, q.company].filter(Boolean).join(", ")}</span></figcaption></figure>
            ))}
          </div></div></section>
        )}

        <section className="score pad" id="selfcheck"><SelfCheck /></section>

        <section className="serv pad" id="services"><div className="in">
          <div className="head"><h2>Pick the problem you want gone</h2>{anyPrice && <a className="lnk" href="#pricing">Compare prices</a>}</div>
          <div className="cards">
            <article className="card" id="check"><div className="im"><img src="/img/check.webp" width={1100} height={1200} loading="lazy" alt="A magnifying glass over a security deposit ledger" /></div><div><h3>Trust account health check</h3><p>Find out where you stand. We check one account and give you a written list of problems, worst first.</p>{check && <b>From {money(check.price_from)}, taken off your first month</b>}</div></article>
            <article className="card"><div className="im"><img src="/img/month.webp" width={1100} height={1200} loading="lazy" alt="Twelve monthly binders on a shelf, with December pulled forward" /></div><div><h3>Monthly bookkeeping</h3><p>Stay right every month. We close the books, match the bank, check deposits and review owner statements before they go out.</p>{monthly && <b>From {money(monthly.price_from)} a door{monthly.minimum != null && `, ${money(monthly.minimum)} minimum`}</b>}</div></article>
            <article className="card" id="rescue"><div className="im"><img src="/img/back.webp" width={1100} height={1200} loading="lazy" alt="A leaning pile of ledgers with loose papers sticking out" /></div><div><h3>Back-books Rescue</h3><p>Get caught up. We fix the oldest month first, so every month after it starts from the right number.</p>{rescue && <b>From {money(rescue.price_from)} per month behind, quoted first</b>}</div></article>
          </div>
        </div></section>

        <section className="pad" id="process"><div className="in">
          <h2>You run the properties. We check the money.</h2>
          <ol className="steps">
            <li><h3>Short call</h3><p>Tell us how many doors you manage and what worries you.</p><i>You: 20 minutes</i></li>
            <li><h3>Health check</h3><p>We check one account and walk you through what we found.</p><i>You: read-only access</i></li>
            <li><h3>Every month</h3><p>One person does your books. A second person checks them before you see them.</p><i>You: answer open questions</i></li>
            <li><h3>Your sign-off</h3><p>Your licensed broker reads the report, asks us anything, and signs.</p><i>You: review and sign</i></li>
          </ol>
        </div></section>

        {anyPrice && (
          <section className="price pad" id="pricing"><div className="in">
            <div>
              <h2>See your price before you talk to anyone</h2>
              <p>Your price depends on how many doors you manage. We confirm it after the health check, before you commit.</p>
              {priceRows.length > 0 && <dl>{priceRows.map(([a, b]) => <div key={a}><dt>{a}</dt><dd>{b}</dd></div>)}</dl>}
              <p>Not included: tax advice, signing reconciliations, commercial CAM, payroll, construction job costing and software migration.</p>
            </div>
            {monthly && <Calculator from={Number(monthly.price_from)} to={Number(monthly.price_to ?? monthly.price_from)} minimum={Number(monthly.minimum ?? 0)} />}
          </div></section>
        )}

        <section className="sec" id="security">
          <img src="/img/safe.webp" width={1300} height={1200} loading="lazy" alt="Stacks of gold coins under a glass dome, visible but out of reach" />
          <div>
            <h2>Don’t trust us yet. Test us on one account.</h2>
            <p>You’ll see our work in writing before you pay for a single month. And your money stays out of our reach the whole time.</p>
            <div className="two">
              <div><h3>What we can do</h3><ul><li>See your bank account, read-only</li><li>Work in your software under our own name</li><li>Read the statements you share</li></ul></div>
              <div><h3>What we can’t do</h3><ul><li>Move or withdraw money</li><li>Send payments</li><li>Sign for your broker</li></ul></div>
            </div>
          </div>
        </section>

        {homeFaqs.length > 0 && (
          <section className="faq pad" id="questions"><div className="in"><h2>Fair questions, straight answers</h2><div>
            {homeFaqs.map((f, i) => <details key={f.id} open={i === 0}><summary>{f.question}</summary><p>{f.answer}</p></details>)}
          </div></div></section>
        )}

        <section className="book pad" id="book"><div className="in">
          <div><h2>Find out where you stand. Then decide.</h2><p>Tell us four things. We’ll arrange a short call and confirm the price. If we’re not the right fit, we’ll say so.</p></div>
          {settings.leads_open ? <LeadForm /> : (
            <div className="sent"><h3>Booking opens soon</h3><p>We’re not taking requests through this page yet.{settings.contact_email && " Email us and we’ll reply."}</p>{settings.contact_email && <a className="btn" href={`mailto:${settings.contact_email}`}>{settings.contact_email}</a>}</div>
          )}
        </div></section>
      </main>
      <footer><div className="in">
        <div><a className="logo" href="#top"><Logo /></a><p>{settings.disclaimer}</p></div>
        <div><h3>Services</h3><ul><li><a href="#check">Health check</a></li><li><a href="#services">Monthly bookkeeping</a></li><li><a href="#rescue">Back-books Rescue</a></li></ul></div>
        <div><h3>Company</h3><ul><li><a href="#process">How it works</a></li><li><a href="#security">Security</a></li><li><a href="#people">Who does the work</a></li></ul></div>
        {(settings.contact_email || settings.phone || settings.hours || settings.linkedin_url || settings.legal_name) && (
          <div><h3>Contact</h3><ul>
            {settings.contact_email && <li><a href={`mailto:${settings.contact_email}`}>{settings.contact_email}</a></li>}
            {settings.phone && <li><a href={`tel:${settings.phone.replace(/[^+\d]/g, "")}`}>{settings.phone}</a></li>}
            {settings.hours && <li>{settings.hours}</li>}{settings.linkedin_url && <li><a href={settings.linkedin_url}>LinkedIn</a></li>}{settings.legal_name && <li>{settings.legal_name}</li>}
          </ul></div>
        )}
      </div></footer>
    </div>
  );
}
