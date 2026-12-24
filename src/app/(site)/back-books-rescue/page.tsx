 
import { money } from "@/lib/content";
import { getSite } from "@/lib/site";
import { Faq, meta, PageTop, Service, Shell } from "../shell";

const path = "/back-books-rescue", about = "Months behind on your trust account books? We find the last month that was right, then fix each month after it until you’re current.";
export const metadata = meta(path, "Back-books Rescue for property managers", about);

export default async function Page() {
  const site = await getSite();
  const price = site.prices.back_books;
  return (
    <Shell path={path} name="Back-books Rescue">
      <Service name="Back-books Rescue" about={about} path={path} from={price?.price_from} />
      <PageTop title="Months behind? Start with the last month that was right." image="back" alt="A leaning pile of ledgers with loose papers sticking out">You don’t have to untangle everything at once. We fix the oldest month first, so each month after it starts from a number you can trust.</PageTop>
      <section className="pad"><div className="in">
        <h2>One month at a time, oldest first</h2>
        <ol className="steps">
          <li><h3>Find solid ground</h3><p>We look back to the last month where the bank and the books agreed.</p><i>You get: a start date</i></li>
          <li><h3>Agree the price</h3><p>We count the months and tell you the cost in writing. Then you decide.</p><i>You get: a written quote</i></li>
          <li><h3>Fix each month</h3><p>We correct one month, match it to the bank, and only then start the next.</p><i>You get: a list of every change</i></li>
          <li><h3>Stay current</h3><p>We hand the books back to you, or keep them right every month. Your choice.</p><i>You get: books up to date</i></li>
        </ol>
      </div></section>
      {price && (
        <section className="price pad"><div className="in">
          <div><h2>Pay for the months you need</h2><p>The price depends on how many months are behind and how tangled they are. You see it before we start.</p></div>
          <div className="calc"><h3>{price.name}</h3><div className="sum">From {money(price.price_from)}</div><p>{price.unit ?? "per month behind"}. Six months behind starts at {money(Number(price.price_from) * 6)}.</p><a className="btn" href="#book">Book a trust account health check</a></div>
        </div></section>
      )}
      <section className={`pad${price ? "" : " mist"}`}><div className="in split">
        <div><h2>What to have ready</h2><p>Missing something? Tell us on the call. A gap is normal when books have fallen behind.</p></div>
        <ul className="rows">
          <li><h3>Bank statements</h3><p>For every trust account, for every month that’s behind.</p></li>
          <li><h3>Read-only bank access</h3><p>We can look. We can’t move money.</p></li>
          <li><h3>A login to your software</h3><p>In our own name, so you can see every change we make.</p></li>
          <li><h3>The last report you trusted</h3><p>Even if it’s old. It tells us where to start looking.</p></li>
        </ul>
      </div></section>
      <section className="price pad"><div className="in">
        <h2>If money is missing, we’ll tell you</h2>
        <div><p>We won’t bury a shortage in a correction. You’ll get the amount, the month it started, and where the trail stops.</p><p>What to do next is a decision for you, your broker and your lawyer. You’ll have the facts in writing when you make it.</p></div>
      </div></section>
      <Faq site={site} page="rescue" />
    </Shell>
  );
}
