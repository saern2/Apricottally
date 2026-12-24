 
import { money, priceText } from "@/lib/content";
import { getSite } from "@/lib/site";
import { Calculator } from "../parts";
import { Faq, meta, PageTop, Shell } from "../shell";

const path = "/pricing";
export const metadata = meta(path, "Pricing", "See what trust account bookkeeping costs before you talk to anyone. Priced by the number of doors you manage.");

const gets: Record<string, string> = {
  health_check: "We check one trust account and give you a written list of problems, worst first.",
  monthly: "The full month: books closed, bank matched, deposits and owner statements checked, and the report ready for your broker.",
  reconciliation: "You keep doing the books. We match the bank, the books and what you owe people.",
  back_books: "We bring late months up to date, oldest first.",
  extra_account: "For each bank or trust account after the first.",
};

export default async function Page() {
  const site = await getSite();
  const { prices } = site, monthly = prices.monthly;
  const rows = Object.keys(gets).flatMap((k) => prices[k] ?? []);
  return (
    <Shell path={path} name="Pricing">
      <PageTop title={rows.length ? "See your price before you talk to anyone" : "You’ll see the price before you commit"}>{rows.length ? "Your price depends on how many doors you manage. We confirm it in writing after the health check, before you commit." : "Your price depends on how many doors you manage. We confirm it in writing before any work starts."}</PageTop>
      {rows.length > 0 && (
        <section className="pad"><div className="in"><h2>Every price on one page</h2>
          <dl className="tariff">{rows.map((p) => <div key={p.id}><dt>{p.name}</dt><dd>{priceText(p).replace(/^from/, "From")}</dd><dd className="n">{gets[p.service]}{p.note && ` ${p.note}.`.replace("..", ".")}</dd></div>)}</dl>
        </div></section>
      )}
      {monthly && (
        <section className="price pad"><div className="in">
          <div><h2>What would you pay?</h2><p>Move the slider to your number of doors.</p>{monthly.minimum != null && Number(monthly.price_from) > 0 && <p>The {money(monthly.minimum)} minimum applies below {Math.ceil(Number(monthly.minimum) / Number(monthly.price_from))} doors at the lowest rate. Every trust account needs the same monthly checks, however few doors sit behind it.</p>}</div>
          <Calculator from={Number(monthly.price_from)} to={Number(monthly.price_to ?? monthly.price_from)} minimum={Number(monthly.minimum ?? 0)} />
        </div></section>
      )}
      <section className="pad mist"><div className="in">
        <h2>What’s in, and what’s not</h2>
        <div className="fit">
          <div><h3>In every monthly plan</h3><ul><li>Monthly close</li><li>Bank matching</li><li>Three-way reconciliation, ready to sign</li><li>Owner statement review</li><li>Security deposit checks</li><li>1099 preparation</li><li>Software cleanup</li></ul></div>
          <div><h3>Not included</h3><ul><li>Tax advice</li><li>Signing reconciliations. Your licensed broker does that</li><li>Commercial CAM charges</li><li>Payroll</li><li>Construction job costing</li><li>Moving you to new software</li></ul></div>
        </div>
      </div></section>
      <Faq site={site} page="pricing" />
    </Shell>
  );
}
