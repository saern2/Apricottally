-- Apricot Tally: tables, publishing rules and access rules.
-- Every rule that matters is enforced here, so a mistake in the admin screens can't bypass it.

-- Some hosted projects open every new table to visitors. Turn that off, so only the grants below apply.
alter default privileges in schema public revoke all on tables from anon, authenticated, service_role;
alter default privileges in schema public revoke all on sequences from anon, authenticated, service_role;
alter default privileges in schema public revoke all on functions from anon, authenticated, service_role;

create schema private;
grant usage on schema private to anon, authenticated, service_role;

create type public.staff_role as enum ('owner', 'editor');
create type public.publish_status as enum ('draft', 'published', 'hidden');
create type public.lead_status as enum ('new', 'contacted', 'booked', 'won', 'lost');

-- ---------------------------------------------------------------- people
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  name text not null check (length(trim(name)) between 1 and 100),
  email text not null,
  role public.staff_role not null default 'editor',
  active boolean not null default true,
  created_at timestamptz not null default now()
);

-- Staff means: an active profile AND a sign-in that passed the second step (aal2).
create function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
    and exists (select 1 from public.profiles where id = auth.uid() and active);
$$;
create function private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select coalesce(auth.jwt() ->> 'aal', '') = 'aal2'
    and exists (select 1 from public.profiles where id = auth.uid() and active and role = 'owner');
$$;
revoke execute on all functions in schema private from public;
grant execute on function private.is_staff(), private.is_owner() to anon, authenticated, service_role;

-- There must always be one active owner, or nobody could let anyone back in.
create function private.keep_one_owner() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.role = 'owner' and old.active
     and (tg_op = 'DELETE' or new.role <> 'owner' or not new.active) then
    perform pg_advisory_xact_lock(hashtext('keep_one_owner'));
    if not exists (select 1 from public.profiles where id <> old.id and role = 'owner' and active) then
      raise exception 'There must be at least one active owner.' using errcode = 'P0001';
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger keep_one_owner before update or delete on public.profiles
  for each row execute function private.keep_one_owner();

-- ---------------------------------------------------------------- images
create table public.media (
  id uuid primary key default gen_random_uuid(),
  path text not null unique,
  alt text not null check (length(trim(alt)) between 3 and 300),
  width int not null check (width > 0),
  height int not null check (height > 0),
  created_at timestamptz not null default now(),
  created_by uuid default auth.uid() references public.profiles on delete set null
);

-- ---------------------------------------------------------------- content
create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 100),
  job_title text not null check (length(trim(job_title)) between 1 and 120),
  credentials text check (length(credentials) <= 200),
  bio text check (length(bio) <= 1200),
  is_reviewer boolean not null default false,
  photo_id uuid references public.media,
  status public.publish_status not null default 'draft',
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles on delete set null
);

create table public.testimonials (
  id uuid primary key default gen_random_uuid(),
  quote text not null check (length(trim(quote)) between 1 and 1000),
  client_name text not null check (length(trim(client_name)) between 1 and 100),
  client_role text check (length(client_role) <= 120),
  company text check (length(company) <= 120),
  photo_id uuid references public.media,
  permission_received boolean not null default false,
  permission_date date,
  permission_file text,
  status public.publish_status not null default 'draft',
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles on delete set null,
  constraint testimonial_needs_permission check
    (status <> 'published' or (permission_received and permission_date is not null))
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 160),
  client_type text check (length(client_type) <= 160),
  problem text check (length(problem) <= 2000),
  work_done text check (length(work_done) <= 2000),
  result text check (length(result) <= 2000),
  is_sample boolean not null default true,
  permission_received boolean not null default false,
  permission_date date,
  image_id uuid references public.media,
  image2_id uuid references public.media,
  image3_id uuid references public.media,
  status public.publish_status not null default 'draft',
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles on delete set null,
  constraint project_needs_permission check
    (status <> 'published' or is_sample or (permission_received and permission_date is not null))
);

create table public.pricing_items (
  id uuid primary key default gen_random_uuid(),
  service text not null check (service in ('health_check', 'monthly', 'reconciliation', 'back_books', 'extra_account')),
  name text not null check (length(trim(name)) between 1 and 120),
  price_from numeric(9,2) check (price_from >= 0),
  price_to numeric(9,2) check (price_to >= 0),
  minimum numeric(9,2) check (minimum >= 0),
  unit text check (length(unit) <= 60),
  note text check (length(note) <= 400),
  approved boolean not null default false,
  approved_by uuid references public.profiles on delete set null,
  approved_at timestamptz,
  status public.publish_status not null default 'draft',
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles on delete set null,
  constraint price_range check (price_to is null or price_from is null or price_to >= price_from),
  constraint price_needs_approval check (status <> 'published' or (approved and price_from is not null))
);
create unique index one_live_price_per_service on public.pricing_items (service) where status = 'published';

create table public.faqs (
  id uuid primary key default gen_random_uuid(),
  question text not null check (length(trim(question)) between 1 and 200),
  answer text not null check (length(trim(answer)) between 1 and 2000),
  page text not null default 'home' check (page in ('home', 'bookkeeping', 'rescue', 'pricing', 'how-it-works', 'security')),
  status public.publish_status not null default 'draft',
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles on delete set null
);

create table public.resources (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 1 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and length(slug) <= 100),
  topic text not null default 'trust-accounts' check (topic in ('trust-accounts', 'month-end', 'back-books', '1099', 'software')),
  summary text not null check (length(trim(summary)) between 1 and 300),
  body text check (length(body) <= 40000),
  file_path text,
  file_name text,
  downloads int not null default 0,
  status public.publish_status not null default 'draft',
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles on delete set null,
  constraint resource_has_content check
    (status <> 'published' or length(trim(coalesce(body, ''))) > 0 or file_path is not null)
);

create table public.site_settings (
  id boolean primary key default true check (id),
  legal_name text check (length(legal_name) <= 200),
  contact_email text check (contact_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  phone text check (length(phone) <= 40),
  hours text check (length(hours) <= 160),
  booking_url text check (booking_url ~ '^https://'),
  linkedin_url text check (linkedin_url ~ '^https://'),
  disclaimer text not null check (length(trim(disclaimer)) between 1 and 600),
  team_photo_id uuid references public.media,
  lead_email text check (lead_email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  leads_open boolean not null default false,
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles on delete set null,
  -- Personal details can't be collected until someone is named as responsible for them.
  constraint leads_need_a_responsible_party check
    (not leads_open or (length(trim(coalesce(legal_name, ''))) > 0 and lead_email is not null))
);

-- ---------------------------------------------------------------- leads
create table public.leads (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 100),
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 200),
  company text check (length(company) <= 160),
  doors int check (doors between 1 and 100000),
  software text check (length(software) <= 60),
  state text check (length(state) <= 40),
  months_behind int check (months_behind between 0 and 240),
  current_setup text check (length(current_setup) <= 1000),
  message text check (length(message) <= 3000),
  source_page text check (length(source_page) <= 200),
  step int not null default 1 check (step in (1, 2)),
  booking_id text,
  consent_at timestamptz not null default now(),
  status public.lead_status not null default 'new',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles on delete set null
);
create index leads_newest on public.leads (created_at desc);

create table public.lead_events (
  id bigint generated always as identity primary key,
  lead_id uuid not null references public.leads on delete cascade,
  kind text not null check (kind in ('created', 'status', 'note')),
  detail text not null check (length(trim(detail)) between 1 and 3000),
  actor uuid references public.profiles on delete set null,
  created_at timestamptz not null default now()
);
create index lead_events_by_lead on public.lead_events (lead_id, created_at desc);

create function private.log_lead() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.lead_events (lead_id, kind, detail, actor)
      values (new.id, 'created', 'Lead received from the website', auth.uid());
  elsif new.status is distinct from old.status then
    insert into public.lead_events (lead_id, kind, detail, actor)
      values (new.id, 'status', old.status || ' to ' || new.status, auth.uid());
  end if;
  return new;
end $$;
create trigger log_lead after insert or update on public.leads
  for each row execute function private.log_lead();

-- ---------------------------------------------------------------- history and limits
create table public.audit_log (
  id bigint generated always as identity primary key,
  table_name text not null,
  row_id text not null,
  label text,
  action text not null,
  fields text[] not null default '{}',
  actor uuid references public.profiles on delete set null,
  created_at timestamptz not null default now()
);
create index audit_newest on public.audit_log (created_at desc);

-- Records who changed which fields. Values are left out so personal details don't pile up here.
create function private.audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  o jsonb := case when tg_op = 'INSERT' then '{}'::jsonb else to_jsonb(old) end;
  n jsonb := case when tg_op = 'DELETE' then '{}'::jsonb else to_jsonb(new) end;
  r jsonb := case when tg_op = 'DELETE' then to_jsonb(old) else to_jsonb(new) end;
  changed text[];
begin
  if tg_op = 'UPDATE' then
    select coalesce(array_agg(k order by k), '{}') into changed
      from jsonb_object_keys(n) k
      where n -> k is distinct from o -> k and k not in ('updated_at', 'updated_by', 'position', 'downloads');
    if changed = '{}' then return new; end if;
  end if;
  insert into public.audit_log (table_name, row_id, label, action, fields, actor)
  values (tg_table_name, r ->> 'id',
    case when tg_table_name = 'leads' then null
         else left(coalesce(r ->> 'name', r ->> 'title', r ->> 'question', r ->> 'client_name', 'Site settings'), 120) end,
    lower(tg_op), coalesce(changed, '{}'),
    (select id from public.profiles where id = auth.uid()));
  return case when tg_op = 'DELETE' then old else new end;
end $$;

create table public.rate_limits (
  key text primary key,
  hits int not null,
  resets_at timestamptz not null
);
-- Returns true while the caller is under the limit.
create function public.under_limit(p_key text, p_max int, p_seconds int) returns boolean
language sql security definer set search_path = '' as $$
  insert into public.rate_limits as r (key, hits, resets_at)
  values (p_key, 1, now() + make_interval(secs => p_seconds))
  on conflict (key) do update set
    hits = case when r.resets_at < now() then 1 else r.hits + 1 end,
    resets_at = case when r.resets_at < now() then excluded.resets_at else r.resets_at end
  returning hits <= p_max;
$$;
revoke execute on function public.under_limit from public, anon, authenticated;
grant execute on function public.under_limit to service_role;

-- ---------------------------------------------------------------- shared behaviour
create function private.stamp() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  new.updated_by := (select id from public.profiles where id = auth.uid());
  return new;
end $$;

create function private.next_position() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.position = 0 then
    execute format('select coalesce(max(position), 0) + 1 from public.%I', tg_table_name) into new.position;
  end if;
  return new;
end $$;

create function private.approve_price() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not new.approved then
    new.approved_by := null; new.approved_at := null;
  elsif tg_op = 'INSERT' or not old.approved
     or (new.price_from, new.price_to, new.minimum, new.unit) is distinct from (old.price_from, old.price_to, old.minimum, old.unit) then
    new.approved_by := auth.uid(); new.approved_at := now();
  else
    new.approved_by := old.approved_by; new.approved_at := old.approved_at;
  end if;
  return new;
end $$;
create trigger approve_price before insert or update on public.pricing_items
  for each row execute function private.approve_price();

-- An invented example can never be relabelled as real client work.
create function private.keep_sample_label() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.is_sample and not new.is_sample and old.status <> 'draft' then
    raise exception 'A sample can''t be turned into client work. Add a new project instead.' using errcode = 'P0001';
  end if;
  return new;
end $$;
create trigger keep_sample_label before update on public.projects
  for each row execute function private.keep_sample_label();

do $$
declare t text;
begin
  foreach t in array array['team_members','testimonials','projects','pricing_items','faqs','resources'] loop
    execute format('create trigger stamp before insert or update on public.%I for each row execute function private.stamp()', t);
    execute format('create trigger next_position before insert on public.%I for each row execute function private.next_position()', t);
    execute format('create trigger audit after insert or update or delete on public.%I for each row execute function private.audit()', t);
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated, service_role', t);
    execute format('create policy "public reads published" on public.%I for select to anon using (status = ''published'')', t);
    execute format('create policy "staff read" on public.%I for select to authenticated using ((select private.is_staff()))', t);
    execute format('create policy "write" on public.%I for all to authenticated using ((select private.%s())) with check ((select private.%s()))',
      t, case when t = 'pricing_items' then 'is_owner' else 'is_staff' end, case when t = 'pricing_items' then 'is_owner' else 'is_staff' end);
  end loop;
end $$;

create trigger stamp before update on public.site_settings for each row execute function private.stamp();
create trigger stamp before update on public.leads for each row execute function private.stamp();
create trigger audit after update on public.site_settings for each row execute function private.audit();
create trigger audit after insert or update or delete on public.profiles for each row execute function private.audit();
create trigger audit after delete on public.leads for each row execute function private.audit();

create function public.reorder(p_table text, p_ids uuid[]) returns void
language plpgsql security invoker set search_path = '' as $$
begin
  if p_table not in ('team_members','testimonials','projects','pricing_items','faqs','resources') then
    raise exception 'Unknown list';
  end if;
  execute format('update public.%I t set position = o.n from unnest($1) with ordinality as o(id, n) where t.id = o.id', p_table) using p_ids;
end $$;
revoke execute on function public.reorder from public, anon;
grant execute on function public.reorder to authenticated;

-- ---------------------------------------------------------------- access to the rest
alter table public.profiles enable row level security;
alter table public.media enable row level security;
alter table public.site_settings enable row level security;
alter table public.leads enable row level security;
alter table public.lead_events enable row level security;
alter table public.audit_log enable row level security;
alter table public.rate_limits enable row level security;

-- Visitors can only ask for the columns the site shows. Permission notes and internal emails stay private.
grant select (id, name, job_title, credentials, bio, is_reviewer, photo_id, status, position) on public.team_members to anon;
grant select (id, quote, client_name, client_role, company, photo_id, status, position) on public.testimonials to anon;
grant select (id, title, client_type, problem, work_done, result, is_sample, image_id, image2_id, image3_id, status, position) on public.projects to anon;
grant select (id, service, name, price_from, price_to, minimum, unit, note, status, position) on public.pricing_items to anon;
grant select (id, question, answer, page, status, position) on public.faqs to anon;
grant select (id, title, slug, topic, summary, body, file_name, status, position, created_at, updated_at) on public.resources to anon;
grant select (id, legal_name, contact_email, phone, hours, booking_url, linkedin_url, disclaimer, team_photo_id, leads_open) on public.site_settings to anon;
grant select (id, path, alt, width, height) on public.media to anon;

-- An image can be looked up only while something published is using it.
create function private.image_is_live(p_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.team_members where photo_id = p_id and status = 'published')
      or exists (select 1 from public.testimonials where photo_id = p_id and status = 'published')
      or exists (select 1 from public.projects where p_id in (image_id, image2_id, image3_id) and status = 'published')
      or exists (select 1 from public.site_settings where team_photo_id = p_id);
$$;
revoke execute on function private.image_is_live from public;
grant execute on function private.image_is_live to anon;
create policy "public reads live images" on public.media for select to anon using (private.image_is_live(id));
create policy "public reads settings" on public.site_settings for select to anon using (true);

grant select, insert, update, delete on public.media to authenticated;
create policy "staff manage images" on public.media for all to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));

grant select, update on public.site_settings to authenticated;
create policy "staff read settings" on public.site_settings for select to authenticated using ((select private.is_staff()));
create policy "owners change settings" on public.site_settings for update to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));

grant select on public.profiles to authenticated;
grant update (name, role, active) on public.profiles to authenticated;
create policy "read own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "staff read profiles" on public.profiles for select to authenticated using ((select private.is_staff()));
create policy "owners change profiles" on public.profiles for update to authenticated
  using ((select private.is_owner())) with check ((select private.is_owner()));

grant select, delete on public.leads to authenticated;
grant update (status) on public.leads to authenticated;
create policy "staff read leads" on public.leads for select to authenticated using ((select private.is_staff()));
create policy "staff update leads" on public.leads for update to authenticated
  using ((select private.is_staff())) with check ((select private.is_staff()));
create policy "owners delete leads" on public.leads for delete to authenticated using ((select private.is_owner()));

grant select on public.lead_events to authenticated;
grant insert (lead_id, kind, detail, actor) on public.lead_events to authenticated;
create policy "staff read lead history" on public.lead_events for select to authenticated using ((select private.is_staff()));
create policy "staff add notes" on public.lead_events for insert to authenticated
  with check ((select private.is_staff()) and kind = 'note' and actor = (select auth.uid()));

grant select on public.audit_log to authenticated;
create policy "owners read history" on public.audit_log for select to authenticated using ((select private.is_owner()));

-- The server's secret key: invites, rate limits and saving leads.
grant select, insert, update, delete on public.profiles, public.leads, public.rate_limits, public.media to service_role;
grant select on public.lead_events, public.site_settings, public.audit_log to service_role;

-- ---------------------------------------------------------------- files
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('media', 'media', true, 5242880, array['image/webp']),
  ('downloads', 'downloads', false, 5242880, array['application/pdf']),
  ('permissions', 'permissions', false, 5242880, array['application/pdf', 'image/webp']);
create policy "staff manage files" on storage.objects for all to authenticated
  using (bucket_id in ('media', 'downloads', 'permissions') and (select private.is_staff()))
  with check (bucket_id in ('media', 'downloads', 'permissions') and (select private.is_staff()));
