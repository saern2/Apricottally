 
import { getSite } from "@/lib/site";
import { SampleReport } from "../parts";
import { meta, PageTop, Pic, Quotes, Shell } from "../shell";

const path = "/our-work";
export const metadata = meta(path, "Our work", "Try a sample trust account report and read a sample list of health check findings before you hire us.");

const finds = [
  ["A deposit with no name on it", "$1,400.00", "The money is in the bank, but no tenant is credited. When they move out, your books will say you owe them nothing. Fix: record it under the right tenant."],
  ["One owner’s balance is below zero", "$612.40", "A repair was paid before that owner’s rent came in, so other owners’ money covered it. Fix: ask the owner to top up, and stop payments that go past zero."],
  ["Three checks nobody has cashed", "$2,185.00", "All three are more than 90 days old. Fix: call each person, then check your state’s rules on unclaimed money."],
  ["A bank fee paid from the trust account", "$35.00", "The fee is the company’s cost, not the owners’. Fix: put the money back, and ask the bank to charge your operating account."],
];

export default async function Page() {
  const { projects, quotes } = await getSite();
  return (
    <Shell path={path} name="Our work">
      <PageTop title="See the work before you pay for it">Client books are private, so we built samples. The figures are invented. The checks are the ones we’d run on yours.</PageTop>
      <section className="proof pad" id="sample"><div className="in">
        <div><h2>The monthly report</h2><p>Your broker sees three numbers. They match, or the report says why they don’t.</p><p>Here, someone recorded a deposit without a tenant’s name. Press the button to fix it.</p></div>
        <SampleReport />
      </div></section>
      <section className="pad mist"><div className="in">
        <h2>The health check list</h2><p>Sample findings. All figures are invented. Yours will be about your account, worst problem first.</p>
        <ol className="finds">{finds.map(([a, n, b]) => <li key={a}><h3>{a}</h3><b>{n}</b><p>{b}</p></li>)}</ol>
      </div></section>
      {projects.length > 0 && (
        <section className="pad"><div className="in"><h2>Projects</h2><div className="work">
          {projects.map((p) => (
            <article key={p.id}>{p.is_sample && <span className="tag">Sample, invented figures</span>}<h3>{p.title}</h3>{p.client_type && <p>{p.client_type}</p>}
              <dl>{[["The problem", p.problem], ["What we did", p.work_done], ["The result", p.result]].map(([k, v]) => v && <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
              {p.images.length > 0 && <div className="pics">{p.images.map((i) => <Pic key={i.src} img={i} />)}</div>}
            </article>
          ))}
        </div></div></section>
      )}
      <Quotes quotes={quotes} />
    </Shell>
  );
}
