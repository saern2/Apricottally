 
import { money } from "@/lib/content";
import { getSite } from "@/lib/site";
import { Faq, meta, PageTop, Service, Shell } from "../shell";

const path = "/how-it-works", about = "A short call, a health check on one trust account, then the same careful month every month. See what we do and what you do.";
export const metadata = meta(path, "How it works", about);

export default async function Page() {
  const site = await getSite();
  const check = site.prices.health_check;
  return (
    <Shell path={path} name="How it works">
      <PageTop title="You run the properties. We check the money." image="check" alt="A magnifying glass over a security deposit ledger">Start small. We look at one account, show you what we found, and you decide whether to go further.</PageTop>
      <section className="pad"><div className="in split">
        <div><h2>From first call to first signed report</h2><p>Four steps. You can stop after any of them.</p></div>
        <ol className="rows">
          <li><h3>1. A short call</h3><p>Tell us how many doors you manage, which software you use and what worries you. We’ll say whether we can help.</p><span className="who">Your part: about 20 minutes</span></li>
          <li><h3>2. A health check on one account</h3><p>We compare the bank, the books and what you owe people. Then we walk you through the result.</p><span className="who">Your part: read-only access and a few answers</span></li>
          <li><h3>3. Your first month</h3><p>You learn who does your books and who checks them. We fix what the health check found, then close the month.</p><span className="who">Your part: answer what the records can’t</span></li>
          <li><h3>4. The report</h3><p>Your licensed broker reads it, asks us anything, and signs. Then the next month starts from a number you trust.</p><span className="who">Your part: review and sign</span></li>
        </ol>
      </div></section>
      <section className="proof pad mist" id="health-check"><div className="in" style={{ alignItems: "start" }}>
        <div>
          <Service name="Trust account health check" about="We check one trust account and give you a written list of problems, worst first." path={path} from={check?.price_from} />
          <h2>What you get from the health check</h2>
          <p>It’s a finished piece of work. It’s useful even if you never hire us again.</p>
          {check && <p><strong>From {money(check.price_from)}, taken off your first month if you stay.</strong></p>}
          <a className="lnk" href="/our-work">See a sample list of findings</a>
        </div>
        <ul style={{ marginTop: 0 }}>
          <li><b>The three numbers</b>What the bank holds, what the books say, and what you owe people.</li>
          <li><b>The difference</b>How much is off, if anything, and where it comes from.</li>
          <li><b>A list of problems, worst first</b>Each one in plain words, with the amount.</li>
          <li><b>What to fix first</b>So you can act on it with us, with someone else, or on your own.</li>
        </ul>
      </div></section>
      <section className="pad"><div className="in">
        <h2>What a normal month looks like</h2>
        <ol className="steps">
          <li><h3>Collect</h3><p>The bank statement arrives. We gather the month’s records from your software.</p></li>
          <li><h3>Match</h3><p>One person matches the bank, the books and every owner and tenant balance.</p></li>
          <li><h3>Check</h3><p>A second person goes through the work before you see it.</p></li>
          <li><h3>Sign</h3><p>Your broker gets the report, with any open questions listed on top.</p></li>
        </ol>
      </div></section>
      <Faq site={site} page="how-it-works" />
    </Shell>
  );
}
