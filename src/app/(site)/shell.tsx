/* eslint-disable @next/next/no-img-element, @next/next/no-html-link-for-pages -- pictures are already sized; plain links keep one page in memory, so "#book" always finds the visible form */
import type { Metadata } from "next";
import { Logo } from "@/components/logo";
import { money } from "@/lib/content";
import { siteUrl } from "@/lib/email";
import { legalPages } from "@/lib/legal";
import { getSite, type Img, type Site } from "@/lib/site";
import { Header, LeadForm, StickyBook, Visits } from "./parts";
import "./site.css";

export function meta(path: string, title: string, description: string, more: Metadata = {}): Metadata {
  const full = path === "/" ? title : `${title} | Apricot Tally`;
  return {
    title: { absolute: full }, description, alternates: { canonical: path },
    openGraph: { title: full, description, url: path, siteName: "Apricot Tally", type: "website", locale: "en_US", images: [{ url: "/img/share.jpg", width: 1200, height: 630, alt: "Apartment buildings standing on an open ledger at dusk, beside the Apricot Tally name" }] },
    twitter: { card: "summary_large_image" },
    ...more,
  };
}

/** Facts for search engines. "<" is escaped so content can never close the script tag. */
export const Facts = ({ data }: { data: object }) => <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c") }} />;

export const Pic = ({ img, eager }: { img: Img; eager?: boolean }) => <img src={img.src} alt={img.alt} width={img.width} height={img.height} loading={eager ? undefined : "lazy"} />;

export async function Shell({ path, name, book = "end", children }: { path: string; name?: string; book?: "end" | "page" | "none"; children: React.ReactNode }) {
  const site = await getSite();
  const { settings: s, prices, resources } = site;
  const links: [string, string][] = [["/property-management-bookkeeping", "Bookkeeping"], ["/back-books-rescue", "Back-books Rescue"], ["/how-it-works", "How it works"]];
  if (Object.keys(prices).length) links.push(["/pricing", "Pricing"]);
  links.push(["/security", "Security"]);
  if (resources.length) links.push(["/resources", "Resources"]);
  return (
    <div className="site">
      <a className="skip" href="#main">Skip to content</a>
      <Header links={links} path={path} book={book === "none" ? "/book" : "#book"} />
      <main id="main">{children}{book === "end" && <Book site={site} path={path} />}</main>
      <footer><div className="in">
        <div><a className="logo" href="/" aria-label="Apricot Tally home"><Logo /></a><p>{s.disclaimer}</p></div>
        <div><h2 className="h3">Services</h2><ul><li><a href="/how-it-works#health-check">Health check</a></li><li><a href="/property-management-bookkeeping">Monthly bookkeeping</a></li><li><a href="/back-books-rescue">Back-books Rescue</a></li>{Object.keys(prices).length > 0 && <li><a href="/pricing">Pricing</a></li>}</ul></div>
        <div><h2 className="h3">Company</h2><ul><li><a href="/how-it-works">How it works</a></li><li><a href="/security">Security</a></li><li><a href="/team">Team</a></li><li><a href="/our-work">Our work</a></li>{resources.length > 0 && <li><a href="/resources">Resources</a></li>}</ul></div>
        <div><h2 className="h3">Contact</h2><ul>
          <li><a href="/book">Book a health check</a></li>
          {s.contact_email && <li><a href={`mailto:${s.contact_email}`}>{s.contact_email}</a></li>}
          {s.phone && <li><a href={`tel:${s.phone.replace(/[^+\d]/g, "")}`}>{s.phone}</a></li>}
          {s.hours && <li>{s.hours}</li>}{s.linkedin_url && <li><a href={s.linkedin_url}>LinkedIn</a></li>}
        </ul></div>
      </div>
      {(s.legal_name || s.legal_approved) && <div className="in low" style={{ display: "flex" }}>{s.legal_name && <span>{s.legal_name}</span>}{s.legal_approved && legalPages.map((p) => <a key={p.slug} href={`/${p.slug}`}>{p.short}</a>)}</div>}
      </footer>
      {book === "end" && <StickyBook />}
      {name && <Facts data={{ "@type": "BreadcrumbList", itemListElement: [["Home", "/"], [name, path]].map(([n, p], i) => ({ "@type": "ListItem", position: i + 1, name: n, item: siteUrl() + (p === "/" ? "" : p) })) }} />}
      {process.env.PLAUSIBLE_DOMAIN && <Visits domain={process.env.PLAUSIBLE_DOMAIN} />}
    </div>
  );
}

export function PageTop({ title, children, image, alt = "", book = true }: { title: string; children: React.ReactNode; image?: string; alt?: string; book?: boolean }) {
  return (
    <section className="ptop"><div className={image ? "in" : "in one"}>
      <div><h1>{title}</h1><p>{children}</p>{book && <a className="btn" href="#book">Book a trust account health check</a>}</div>
      {image && <img src={`/img/${image}.webp`} srcSet={`/img/${image}-s.webp 640w, /img/${image}.webp ${image === "safe" ? 1300 : 1100}w`} sizes="(max-width:820px) 100vw, 560px" width={image === "safe" ? 1300 : 1100} height={1200} fetchPriority="high" alt={alt} />}
    </div></section>
  );
}

export function BookingForm({ site, path }: { site: Site; path: string }) {
  const { leads_open, legal_approved, contact_email } = site.settings;
  if (leads_open) return <LeadForm from={path} privacy={legal_approved} />;
  return <div className="sent"><h2 className="h3">Booking opens soon</h2><p>We’re not taking requests through this page yet.{contact_email && " Email us and we’ll reply."}</p>{contact_email && <a className="btn" href={`mailto:${contact_email}`}>{contact_email}</a>}</div>;
}

const Book = ({ site, path }: { site: Site; path: string }) => (
  <section className="book pad" id="book"><div className="in">
    <div><h2>Find out where you stand. Then decide.</h2><p>Tell us four things. We’ll arrange a short call and confirm the price. If we’re not the right fit, we’ll say so.</p></div>
    <BookingForm site={site} path={path} />
  </div></section>
);

export function Faq({ site, page }: { site: Site; page: string }) {
  const list = site.faqs.filter((f) => f.page === page);
  if (!list.length) return null;
  return (
    <section className="faq pad" id="questions"><div className="in"><h2>Fair questions, straight answers</h2><div>
      {list.map((f, i) => <details key={f.id} open={i === 0}><summary>{f.question}</summary><p>{f.answer}</p></details>)}
    </div></div>
    <Facts data={{ "@type": "FAQPage", mainEntity: list.map((f) => ({ "@type": "Question", name: f.question, acceptedAnswer: { "@type": "Answer", text: f.answer } })) }} /></section>
  );
}

export const Crew = ({ team }: { team: Site["team"] }) => team.length === 0 ? null : (
  <ul className="crew" id="team">
    {team.map((t) => (
      <li key={t.id}>
        {t.photo && <Pic img={t.photo} />}
        <h3>{t.name}</h3><p>{t.job_title}{t.credentials && `, ${t.credentials}`}</p>
        {t.is_reviewer && <p className="rev">Reviews other bookkeepers’ work before you see it</p>}
        {t.bio && <p>{t.bio}</p>}
      </li>
    ))}
  </ul>
);

export const Quotes = ({ quotes }: { quotes: Site["quotes"] }) => quotes.length === 0 ? null : (
  <section className="pad" id="clients"><div className="in"><h2>What clients say</h2><div className="quotes">
    {quotes.map((q) => (
      <figure key={q.id}><blockquote>“{q.quote}”</blockquote>
        <figcaption>{q.photo && <Pic img={q.photo} />}<span><b>{q.client_name}</b>{[q.client_role, q.company].filter(Boolean).join(", ")}</span></figcaption></figure>
    ))}
  </div></div></section>
);

export const Limits = () => (
  <div className="two">
    <div><h3>What we can do</h3><ul><li>See your bank account, read-only</li><li>Work in your software under our own name</li><li>Read the statements you share</li></ul></div>
    <div><h3>What we can’t do</h3><ul><li>Move or withdraw money</li><li>Send payments</li><li>Sign for your broker</li></ul></div>
  </div>
);

export const Service = ({ name, about, path, from }: { name: string; about: string; path: string; from?: number }) => (
  <Facts data={{ "@type": "Service", name, description: about, serviceType: "Trust account bookkeeping", areaServed: "US", url: siteUrl() + path, provider: { "@type": "Organization", name: "Apricot Tally", url: siteUrl() }, ...(from != null && { offers: { "@type": "Offer", priceCurrency: "USD", description: `From ${money(from)}` } }) }} />
);
