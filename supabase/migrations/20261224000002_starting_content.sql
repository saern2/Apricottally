-- Starting content. Prices begin as unapproved drafts, so none of them show until an owner approves them.
insert into public.site_settings (disclaimer) values
  ('Trust account bookkeeping for residential property managers. Apricot Tally is a bookkeeping service, not a CPA firm.');

insert into public.pricing_items (service, name, price_from, price_to, minimum, unit, note) values
  ('health_check', 'Trust account health check', 400, null, null, null, 'Taken off your first month if you stay'),
  ('monthly', 'Monthly bookkeeping', 7, 10, 750, 'a door each month', null),
  ('reconciliation', 'Reconciliation only', null, null, null, 'a month', 'Price still to be decided'),
  ('back_books', 'Back-books Rescue', 150, null, null, 'per month behind', 'Quoted after the health check'),
  ('extra_account', 'Extra bank or trust account', 25, null, null, 'a month', null);

insert into public.faqs (question, answer, page, status) values
  ('Do I have to change software?', 'No. We work inside AppFolio or Buildium. We also work with clients on Yardi, Rent Manager, QuickBooks Online and Xero.', 'home', 'published'),
  ('Who signs off on the report?', 'Your licensed broker. We prepare the report and answer every question about it. Signing rules differ by state, so check yours.', 'home', 'published'),
  ('What if the health check finds nothing wrong?', 'Then you know, and you have it in writing. If you start a monthly plan, the fee comes off your first month.', 'home', 'published'),
  ('Do you give tax advice?', 'No. We get your 1099 information ready. Your tax adviser handles tax questions.', 'home', 'published'),
  ('Will this create more work for me?', 'You give us access and answer questions we can’t answer from the records. We do the checking.', 'home', 'published');
