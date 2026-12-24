-- Questions for the inner pages, and three guides to check before publishing.
insert into public.faqs (question, answer, page, status, position) values
  ('Do we have to give you our bank login?', 'No. Add us as a view-only user. If your bank doesn’t offer that, send us the statements instead.', 'bookkeeping', 'published', 1),
  ('Can you work with more than one trust account?', 'Yes. Each account gets its own three-way check. A problem in one can’t hide behind a good balance in another.', 'bookkeeping', 'published', 2),
  ('Do you replace the person in our office?', 'Not unless you want us to. Some managers hand over the whole month. Others keep their own person and use us to match the accounts.', 'bookkeeping', 'published', 3),
  ('Do you file our 1099s?', 'We get the names and totals ready. You or your tax adviser files them.', 'bookkeeping', 'published', 4),
  ('How long will it take?', 'It depends on how many months are behind and what records you have. We tell you after the health check, before you agree to anything.', 'rescue', 'published', 1),
  ('Can we keep working while you fix old months?', 'Yes. Your office carries on with today’s work. We start from the oldest month and work forward.', 'rescue', 'published', 2),
  ('What if we’re missing statements?', 'Your bank can usually supply old ones. If a record can’t be found, we list it as a gap. We don’t guess.', 'rescue', 'published', 3),
  ('Do we have to sign up for monthly work?', 'No. When you’re current, you can take the books back or keep us on.', 'rescue', 'published', 4),
  ('What makes the price go up or down?', 'The number of doors, the number of bank accounts, and how many months are behind. We confirm the price in writing first.', 'pricing', 'published', 1),
  ('Is the health check a separate cost?', 'Yes. If you start a monthly plan afterwards, the fee comes off your first month.', 'pricing', 'published', 2),
  ('What counts as a door?', 'One home you manage and collect rent for. A duplex is two doors.', 'pricing', 'published', 3),
  ('Which account should we check first?', 'The one that holds the most owner or tenant money, or the one that worries you. We’ll help you choose on the call.', 'how-it-works', 'published', 1),
  ('What if we disagree with a finding?', 'Tell us. We show you the records behind it, and correct the report if we got it wrong.', 'how-it-works', 'published', 2),
  ('Can you sign the reconciliation for us?', 'No. We prepare it. Your licensed broker reviews and signs it. Signing rules differ by state, so check yours.', 'how-it-works', 'published', 3),
  ('Can you pay our bills?', 'No. We don’t send payments or hold signing authority. You stay in charge of every dollar that leaves the account.', 'security', 'published', 1),
  ('Is this an independent CPA review?', 'No. We’re a bookkeeping service, not a CPA firm. If your state or lender asks for a CPA’s report, you’ll need a CPA.', 'security', 'published', 2);

insert into public.resources (title, slug, topic, summary, body) values
('Whose money is it? The three-way check, explained', 'three-way-reconciliation-explained', 'trust-accounts',
 'Your bank balance can match your books and still be wrong. Here’s the third number that catches it.',
$t$A trust account holds other people’s money. Rent belongs to owners. Deposits belong to tenants until they’re used or returned. So one question matters more than any other: does every dollar have a name on it?

Matching the books to the bank doesn’t answer that. You need a third number.

## The three numbers

- What the bank holds: the statement balance, plus deposits still clearing, minus checks nobody has cashed yet
- What your books say: the trust account balance in your software on the same date
- What you owe people: every owner’s balance plus every tenant’s deposit

All three must be the same, on the same day.

## A small example

The bank holds $50,000. Your books say $50,000. That looks fine.

Now add up what you owe. Owners are owed $31,000 and tenants are owed $17,600. That’s $48,600.

So $1,400 is in the account with no name on it. Someone paid it, and someone will want it back. Better to find that person now than when they ask.

## When the total you owe is higher than the bank

This is the more serious one. It means the account can’t pay everyone at once. Common causes are an owner whose balance went below zero, a payment recorded twice, or a deposit that never reached the bank.

Find the cause before you send any more money out, and tell your broker straight away.

## How often to do it

Many states set their own timing and say who must sign. Check your state’s rule. Whatever it says, monthly is a sensible habit: with one month to search, a problem is much easier to find.$t$),
('Seven checks before you close the month', 'month-end-checklist', 'month-end',
 'A short list to run through before owner statements go out.',
$t$You can do these in any property management software. Do them in this order, because each one makes the next easier.

## 1. Match every account to its bank statement

Use the statement’s closing date for both sides. Write a reason beside every difference.

## 2. Run the three-way check

Bank, books, and what you owe people. If they don’t agree, stop here and find out why.

## 3. Look for owners below zero

A balance below zero means one owner is using another owner’s money. Ask for a top-up before you pay anything else from it.

## 4. Look at old checks

List every check that hasn’t been cashed in 90 days. Call the person. If they can’t be found, look up your state’s rules on unclaimed money.

## 5. Match deposits to tenants

Your deposit list should show each current tenant and the amount you hold for them. Look for tenants with no deposit, and deposits with no tenant.

## 6. Read the owner statements

Read them the way an owner would. A repair with no description, or rent that’s missing, is a phone call you can avoid.

## 7. Have a second person look

Not to redo the work, but to ask about anything odd. It’s hard to see your own mistake.

Then save the bank statement, the three-way check and the list of open questions together. Next month you’ll be glad you did.$t$),
('The 1099 threshold is now $2,000. What property managers should check', '1099-threshold-2026', '1099',
 'The federal $600 rule changed for payments made in 2026. Here’s what changed and what didn’t.',
$t$For years, $600 was the number to remember. For payments made in 2026, the federal threshold for many payments is $2,000. The IRS lists $2,100 for payments made in 2027.

A lot of advice online still says $600, so check the date on anything you read.

## Where this touches a property manager

- Payments to contractors, such as a plumber or a cleaner, usually go on Form 1099-NEC
- Rent you collect and pass on to an owner usually goes on Form 1099-MISC

## What didn’t change

- You still need a W-9 from vendors and owners. Collect it before the first payment, not in January
- The amount is the total for the year, not each payment
- Some payments keep a lower limit. Certain payments to attorneys still use $600
- Your state may have its own threshold and deadline

## What to do now

Make a list of everyone you paid this year, with the total and whether you hold a W-9. Sort it by amount. Then ask your tax adviser which forms you need and when they’re due.

We can get the list ready. We don’t give tax advice, and your adviser has the final word.$t$);
