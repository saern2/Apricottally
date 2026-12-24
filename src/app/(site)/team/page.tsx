 
import { getSite } from "@/lib/site";
import { Crew, meta, PageTop, Pic, Shell } from "../shell";

const path = "/team";
export const metadata = meta(path, "Team", "You’ll know the name of the person who does your books, and the name of the person who checks them.");

export default async function Page() {
  const { team, teamPhoto } = await getSite();
  return (
    <Shell path={path} name="Team">
      <PageTop title="Two names on every month of your books">One person does the work. Another checks it. You’ll know who both of them are, and you can ask either one a question.</PageTop>
      {(team.length > 0 || teamPhoto) && <section className="ppl pad"><div className="in"><h2>Who you’ll work with</h2>{teamPhoto && <div className="stage" style={{ paddingBottom: 0 }}><div className="photo"><Pic img={teamPhoto} /></div></div>}<Crew team={team} /></div></section>}
      <section className="pad"><div className="in split">
        <div><h2>Why two people?</h2><p>It’s hard to spot your own mistake. A second person hasn’t seen the numbers yet, so they don’t read past the odd one.</p></div>
        <ul className="rows">
          <li><h3>Your bookkeeper</h3><p>Closes the month, matches the bank and asks you about anything the records don’t explain.</p></li>
          <li><h3>Your reviewer</h3><p>Goes through the finished month before it reaches you, and sends it back if something doesn’t add up.</p></li>
          <li><h3>Your broker</h3><p>Has the final say. We prepare the report. Only your licensed broker signs it.</p></li>
        </ul>
      </div></section>
    </Shell>
  );
}
