 
import { getSite } from "@/lib/site";
import { Faq, Limits, meta, PageTop, Shell } from "../shell";

const path = "/security";
export const metadata = meta(path, "Security", "We have read-only bank access and no signing authority. See exactly what we can do, what we can’t, and how you stay in control.");

export default async function Page() {
  const site = await getSite();
  return (
    <Shell path={path} name="Security">
      <PageTop title="We can see the money. We can’t touch it." image="safe" alt="Stacks of gold coins under a glass dome, visible but out of reach">It’s your clients’ money. So we ask for the least access that lets us do the work, and you can take it back whenever you like.</PageTop>
      <section className="sec" style={{ gridTemplateColumns: "minmax(0,1fr)" }}><div className="in" style={{ paddingInline: 0 }}><h2>The line we don’t cross</h2><Limits /></div></section>
      <section className="pad"><div className="in split">
        <div><h2>You hold the keys</h2><p>You set up our access. You can end it without asking us.</p></div>
        <ol className="rows">
          <li><h3>At your bank</h3><p>You add us as a view-only user. If your bank doesn’t offer that, send us the statements instead. Never give us your own login.</p></li>
          <li><h3>In your software</h3><p>You add a user in our name, with only the permissions the work needs. Your software can then show which changes were ours.</p></li>
          <li><h3>If you leave</h3><p>You remove those users and our access ends. The books stay in your software, because that’s where we worked.</p></li>
        </ol>
      </div></section>
      <section className="pad mist"><div className="in split">
        <div><h2>Ask any bookkeeper these questions</h2><p>Including us. If the answer is vague, keep looking.</p></div>
        <ul className="rows">
          <li><h3>Can you move money from my account?</h3><p>Our answer: no. We only have read-only access.</p></li>
          <li><h3>Who will see my records, by name?</h3><p>Our answer: you’ll know the person who does your books and the person who checks them.</p></li>
          <li><h3>Who signs the reconciliation?</h3><p>Our answer: your licensed broker. We never sign for them.</p></li>
          <li><h3>What happens if you find money missing?</h3><p>Our answer: we tell you in writing, with the amount and the month.</p></li>
        </ul>
      </div></section>
      <section className="pad"><div className="in split">
        <div><h2>Please don’t email bank details</h2></div>
        <div><p style={{ marginTop: 0 }}>The form on this site never asks for bank details, passwords or tenant information. If a message claims to be from us and asks for them, don’t reply to it. Contact us through this site instead.</p></div>
      </div></section>
      <Faq site={site} page="security" />
    </Shell>
  );
}
