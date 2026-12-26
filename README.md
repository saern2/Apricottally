# Apricot Tally

The website and admin panel for apricottally.com. Built with Next.js, TypeScript, Tailwind and Supabase.

## What's here

| Folder | What it holds |
|---|---|
| `src/app/(site)` | The public site |
| `src/app/admin` | The admin panel: sign-in, content, leads, settings, people, history |
| `src/lib/content.ts` | One description per kind of content. Admin lists, forms and checks are built from it |
| `supabase/migrations` | The database, its publishing rules and its access rules |
| `tests` | Checks for the database rules and for the whole site in a real browser |
| `docs` | The approved plan, the homepage design and the 3D artwork source |

## Run it on your computer

You need Node 22 and Docker.

1. `npm install`
2. `npm run db:start`, then copy the URL, publishable key and secret key it prints into `.env.local` (see `.env.example`)
3. `npm run create-owner "Your Name" you@example.com "a-long-password-1"`
4. `npm run dev`, then open http://localhost:3000 and http://localhost:3000/admin

## Check it

`npm run test:db` checks the database rules. `npm run build && npm run test:e2e` checks the site in a browser.
The browser tests expect a fresh local database, so run `npm run db:reset` first. They refuse to run against a live one.

## Before it goes live

Do these in order. Each one can be checked before the next.

1. **Database.** Create a Supabase project on the Pro plan, in a US region. Run `npx supabase link`, then `npx supabase db push`. Copy the auth settings and email templates from `supabase/`: sign-ups off, 12-character passwords, authenticator app on, 24-hour sessions, and the site's real address.
2. **Email.** Create a Resend account and verify the domain (it gives you SPF and DKIM records; add DMARC too). Add `RESEND_API_KEY` and `EMAIL_FROM` to the hosting and redeploy. That switches on sign-in codes, password resets and lead alerts. Until then, people sign in with an authenticator app. If email ever breaks for good, remove the key and redeploy to go back to the app. Invites don't need email: owners copy a private link from the People page.
3. **Hosting.** Connect the repository and add the variables from `.env.example`. The host must pass the visitor's address in `x-real-ip` or `x-forwarded-for`, and visitors must not be able to set it themselves. Form and sign-in limits depend on it.
4. **First owner.** Run `create-owner` without a password, so they choose their own by email. Then invite a second owner.
5. **Calendar.** In Cal.com, make a 20-minute event. Add a webhook to `https://<site>/api/booking` for booking created, rescheduled and cancelled, with the secret in `CAL_WEBHOOK_SECRET`. Paste the event's address into Site settings.
6. **Content.** Work through the "Before the site is ready" list in the admin panel. Have a lawyer check the legal pages first.
7. **Test on the live address.** Send a lead, book a call, move it, cancel it, download the lead list. Delete the test leads.
8. **Go public.** Point the domain at the host, check that `www` and `http` redirect, set `ALLOW_INDEXING=true` and redeploy. Submit `/sitemap.xml` in Google Search Console.
9. **Keep it healthy.** Point an uptime monitor at `/api/health`. Run `npm run backup` weekly from a trusted computer with the live keys: Supabase's own backups leave out uploaded files. Restore one into a test project before launch.

Text on the pages lives in `src/app/(site)`. Legal wording is in `src/lib/legal.ts`; change its date when you change it. Leads that never became clients are deleted 24 months after the last contact, every night, by the database.
