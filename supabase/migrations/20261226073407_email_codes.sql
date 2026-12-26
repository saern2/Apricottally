-- Sign-in codes by email, with an authenticator app as an optional extra.
-- The second step counts only if this database saw it happen. Otherwise someone with a stolen
-- password could add their own authenticator app straight through Supabase and walk in.

create table public.sign_in_codes (
  session_id uuid primary key,
  user_id uuid not null references public.profiles on delete cascade,
  code text,
  expires_at timestamptz not null,
  tries int not null default 0,
  passed_at timestamptz
);
create index sign_in_codes_by_user on public.sign_in_codes (user_id);
create table public.approved_apps (
  factor_id uuid primary key,
  user_id uuid not null references public.profiles on delete cascade,
  created_at timestamptz not null default now()
);
create index approved_apps_by_user on public.approved_apps (user_id);
alter table public.sign_in_codes enable row level security;
alter table public.approved_apps enable row level security;
grant select, insert, update, delete on public.sign_in_codes, public.approved_apps to service_role;

-- Apps that people already use keep working.
insert into public.approved_apps (factor_id, user_id)
  select f.id, f.user_id from auth.mfa_factors f join public.profiles p on p.id = f.user_id where f.status = 'verified';

create function private.has_app() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.approved_apps a join auth.mfa_factors f on f.id = a.factor_id
    where f.user_id = auth.uid() and a.user_id = f.user_id and f.status = 'verified');
$$;
-- An email code counts after a password. After an emailed link it proves nothing new, so anyone with an app needs the app.
create function private.passed() returns boolean
language sql stable security definer set search_path = '' as $$
  select (coalesce(auth.jwt() ->> 'aal', '') = 'aal2' and private.has_app())
    or ((coalesce(auth.jwt() -> 'amr', '[]') @> '[{"method": "password"}]' or not private.has_app())
      and exists (select 1 from public.sign_in_codes
      where session_id = (auth.jwt() ->> 'session_id')::uuid and user_id = auth.uid() and passed_at is not null));
$$;
revoke execute on function private.has_app(), private.passed() from public;

-- Staff means: an active profile AND a sign-in that passed the second step.
create or replace function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.passed() and exists (select 1 from public.profiles where id = auth.uid() and active);
$$;
create or replace function private.is_owner() returns boolean
language sql stable security definer set search_path = '' as $$
  select private.passed() and exists (select 1 from public.profiles where id = auth.uid() and active and role = 'owner');
$$;

-- What the sign-in screens need to know about the person asking.
create function public.my_sign_in() returns table (passed boolean, has_app boolean, code_sent boolean)
language sql stable security definer set search_path = '' as $$
  select private.passed(), private.has_app(), exists (select 1 from public.sign_in_codes
    where session_id = (auth.jwt() ->> 'session_id')::uuid and user_id = auth.uid() and code is not null and expires_at > now() and tries < 5);
$$;
revoke execute on function public.my_sign_in from public, anon;
grant execute on function public.my_sign_in to authenticated;

-- Counts the try and checks the code in one step, so many guesses at once can't slip past the limit.
create function public.check_code(p_session uuid, p_user uuid, p_code text) returns boolean
language plpgsql security definer set search_path = '' as $$
declare ok boolean;
begin
  update public.sign_in_codes set tries = tries + 1
    where session_id = p_session and user_id = p_user and code is not null and expires_at > now() and tries < 5
    returning code = p_code into ok;
  if ok then
    update public.sign_in_codes set code = null, passed_at = now() where session_id = p_session;
  end if;
  return coalesce(ok, false);
end $$;
revoke execute on function public.check_code from public, anon, authenticated;
grant execute on function public.check_code to service_role;

create or replace function private.tidy() returns void
language sql security definer set search_path = '' as $$
  delete from public.leads l where l.status <> 'won'
    and greatest(l.updated_at, coalesce(l.booking_at, l.updated_at),
        (select coalesce(max(e.created_at), l.updated_at) from public.lead_events e where e.lead_id = l.id)) < now() - interval '24 months';
  delete from public.rate_limits where resets_at < now();
  delete from public.sign_in_codes c where not exists (select 1 from auth.sessions s where s.id = c.session_id);
  delete from public.approved_apps a where not exists (select 1 from auth.mfa_factors f where f.id = a.factor_id);
$$;
