/** First drafts for a lawyer to check. They describe what this site really does, so update them when that changes. */
export type LegalSettings = { legal_name: string | null; contact_email: string | null; phone: string | null };
type Part = [title: string, ...lines: (string | string[])[]];
export type LegalPage = { slug: string; short: string; title: string; about: string; parts: (s: LegalSettings) => Part[] };

export const legalUpdated = "December 24, 2026";
const us = (s: LegalSettings) => s.legal_name ?? "the owner of Apricot Tally";
const reach = (s: LegalSettings) => s.contact_email ? `Email ${s.contact_email}${s.phone ? ` or call ${s.phone}` : ""}.` : "Use the booking form on this site.";

export const legalPages: LegalPage[] = [
  {
    slug: "privacy", short: "Privacy", title: "Privacy policy", about: "What we collect on this website, why we need it, and how to have it deleted.",
    parts: (s) => [
      ["Who is responsible", `This website is run by ${us(s)}. In this policy, “we” means that person or company.`, "This policy covers this website. If you become a client, our agreement with you covers your business records."],
      ["What we collect", "When you send the booking form, we collect:", ["Your name, work email and the number of doors you manage", "The property management software you use", "If you choose to add them: your company, state, how many months behind your books are, who does your books today, and your message", "Which page of the site you sent it from, and when"], "When you book a call, we also collect the date and time, and the name and email you give the calendar.", "To stop abuse, we turn your internet address into a scrambled code and use it to count recent requests. We don’t store the address itself with your details."],
      ["What we ask you not to send", "Please don’t send bank details, passwords, Social Security numbers or tenant information through this site."],
      ["How we use it", ["To reply to you and arrange a call", "To prepare for that call and give you a price", "To keep a record of what we discussed", "To protect the site from spam and abuse"], "We don’t sell your details. We don’t share them for advertising. We don’t add you to a mailing list unless you ask."],
      ["Who helps us run the site", "These companies process information for us so the site can work:", ["Supabase, which stores the database and files", "Our web hosting company, which delivers the pages and keeps technical logs", "Resend, which sends our emails", "Cal.com, which runs the booking calendar", "Plausible, which counts visits without cookies, if we have it switched on"], "We may also share information if the law requires it."],
      ["How long we keep it", "If you don’t become a client, we delete your details 24 months after our last contact with you. You can ask us to delete them sooner. Copies in backups are deleted as those backups expire."],
      ["Your choices", "You can ask what we hold about you, and ask us to correct or delete it. Some states give you extra rights under law. We won’t treat you differently for using them.", reach(s) + " We may need to check that the request really comes from you."],
      ["Keeping it safe", "The site uses an encrypted connection. Only our team can open the details you send, and each of them needs a password and a second code to sign in. No system is perfect, so please send only what we ask for."],
      ["Children", "This site is for businesses. It isn’t meant for anyone under 18, and we don’t knowingly collect their information."],
      ["Changes", "If we change this policy, we’ll post the new version here and change the date below."],
      ["Contact", reach(s)],
    ],
  },
  {
    slug: "terms", short: "Terms", title: "Website terms", about: "The rules for using this website. Client work is covered by a separate written agreement.",
    parts: (s) => [
      ["About these terms", `This website is run by ${us(s)}. By using it, you accept these terms. If you don’t accept them, please don’t use the site.`],
      ["Information, not advice", "This site gives general information about trust account bookkeeping. It isn’t legal, tax or accounting advice. Rules differ by state and change over time, so check with a qualified adviser before you act."],
      ["What we are, and aren’t", "Apricot Tally is a bookkeeping service. It’s not a CPA firm. We don’t give tax advice, and we don’t sign trust account reconciliations. Your licensed broker or other responsible person reviews and signs them."],
      ["No client relationship from this site", "Sending the form or booking a call doesn’t make you a client. We start work only after we both agree to a written agreement."],
      ["Prices", "Prices and calculator results are estimates. Your price is the one in our written quote or agreement."],
      ["Samples", "Reports and findings marked as samples use invented figures. They don’t describe a real client, and they don’t promise a result."],
      ["Fair use", "Please don’t:", ["Send false details or spam", "Try to break into the site or overload it", "Send anyone’s bank details or tenant information through the form"]],
      ["Our content", "We own the text, design and pictures on this site, or have permission to use them. You can read, print and share them for your own business. Please don’t republish them as your own."],
      ["Other companies", "AppFolio, Buildium, Yardi, Rent Manager, QuickBooks and Xero belong to their owners. We name them only to say which software we work with. They don’t sponsor or endorse us.", "Links to other sites are for convenience. We don’t control those sites."],
      ["Our responsibility", "We try to keep this site correct and available, but we can’t promise it always will be. As far as the law allows, we aren’t responsible for losses that come from relying on this site’s general information. Nothing here limits a responsibility the law doesn’t let us limit."],
      ["Changes", "If we change these terms, we’ll post the new version here and change the date below."],
      ["Contact", reach(s)],
    ],
  },
  {
    slug: "cookies", short: "Cookies", title: "Cookies", about: "This site doesn’t use advertising or tracking cookies.",
    parts: (s) => [
      ["If you’re visiting", "We don’t put any cookies on your device when you read this site or send the form. That’s why you don’t see a cookie banner."],
      ["If you’re on our team", "The private admin area uses sign-in cookies. They keep a team member signed in and do nothing else."],
      ["Counting visits", "If we count visits, we use Plausible. It doesn’t use cookies or follow you to other sites. It gives us totals, such as how many people read a page."],
      ["When you leave this site", "Our booking calendar is run by Cal.com on its own website. Cal.com may use cookies there, under its own policy."],
      ["Questions", reach(s)],
    ],
  },
  {
    slug: "accessibility", short: "Accessibility", title: "Accessibility", about: "Everyone should be able to read this site, use it and contact us.",
    parts: (s) => [
      ["Our aim", "We aim to meet the Web Content Accessibility Guidelines (WCAG) 2.1, level AA."],
      ["What we do", ["Every page is built to work with a keyboard", "Text and buttons are checked for contrast", "Pictures have a written description", "Forms say in words what needs fixing", "Movement is switched off if your device asks for less motion"]],
      ["What may fall short", "We test with automated tools, and those can’t find every problem. PDF downloads and the Cal.com calendar may not meet the same standard. If either gets in your way, tell us and we’ll help you another way."],
      ["Tell us", `${reach(s)} Say which page you were on and what went wrong. If you need information in another format, ask for that too.`],
    ],
  },
];
