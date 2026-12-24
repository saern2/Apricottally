 
import { getSite } from "@/lib/site";
import { SampleReport } from "../parts";
import { Faq, meta, PageTop, Service, Shell } from "../shell";

const path = "/property-management-bookkeeping", about = "Monthly trust account bookkeeping for residential property managers. We close the books, match the bank and prepare one report for your broker to sign.";
export const metadata = meta(path, "Property management bookkeeping", about);

const work = [
  ["Close the month", "Every payment in and out goes in the right place, under the right owner and property."],
  ["Match the bank", "We compare your books with the bank statement, line by line, and explain every difference."],
  ["Prove whose money it is", "The bank, the books and the total you owe people must be the same number. This is called a three-way reconciliation. We prepare it, and your broker signs it."],
  ["Check owner statements", "We read each one before it goes out, so you find the odd number before an owner does."],
  ["Check security deposits", "Every deposit should have a tenant’s name beside it. We look for the ones that don’t."],
  ["Get 1099s ready", "We collect the names and totals as the year goes on, not in a rush in January."],
  ["Clean up the software", "We fix duplicates, old open items and entries in the wrong place."],
];

export default async function Page() {
  const site = await getSite();
  return (
    <Shell path={path} name="Property management bookkeeping">
      <Service name="Monthly bookkeeping" about={about} path={path} from={site.prices.monthly?.price_from} />
      <PageTop title="Close every month knowing the money is all there" image="month" alt="Twelve monthly binders on a shelf, with December pulled forward">We do your trust account books inside AppFolio or Buildium. A second person checks them. Your broker gets one clear report to review and sign.</PageTop>
      <section className="pad"><div className="in split">
        <div><h2>What gets done every month</h2><p>The same seven jobs, whether the month was quiet or a mess.</p></div>
        <ol className="rows">{work.map(([a, b]) => <li key={a}><h3>{a}</h3><p>{b}</p></li>)}</ol>
      </div></section>
      <section className="proof pad mist" id="sample"><div className="in">
        <div><h2>This is what your broker gets</h2><p>Three numbers that must match. If they don’t, the report says how much is off and why.</p><p>Try it. Move the missing deposit and watch the difference go to zero.</p></div>
        <SampleReport />
      </div></section>
      <section className="pad"><div className="in">
        <h2>Is this for you?</h2>
        <div className="fit">
          <div><h3>A good fit</h3><ul><li>You manage about 100 to 300 homes for other owners</li><li>You use AppFolio or Buildium</li><li>A licensed broker reviews and signs your reports</li><li>You want your books checked every month, not once a year</li></ul></div>
          <div><h3>Not our work</h3><ul><li>Tax advice or filing tax returns</li><li>Payroll</li><li>Commercial CAM charges</li><li>Construction job costing</li><li>Moving you to new software</li></ul></div>
        </div>
      </div></section>
      <Faq site={site} page="bookkeeping" />
    </Shell>
  );
}
