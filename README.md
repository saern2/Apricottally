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

- Copy the auth settings and email templates from `supabase/` into the hosted project: sign-ups off, 12-character passwords, authenticator app on, 24-hour sessions, and the site's real address.
- Set up an email provider in Supabase, or invites and password resets won't arrive.
- Create the first owner without a password, so they choose their own by email. Then invite a second owner.
- Set `ALLOW_INDEXING=true` only on the live site.
- Hosting must pass the visitor's address in `x-real-ip` or `x-forwarded-for`, and visitors must not be able to set it themselves. Sign-in limits depend on it.
