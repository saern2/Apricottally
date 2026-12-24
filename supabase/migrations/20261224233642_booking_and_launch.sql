-- Booking, email alerts, downloads, legal approval and automatic clean-up.

alter table public.site_settings add column legal_approved boolean not null default false;
grant select (legal_approved) on public.site_settings to anon;
-- People must be able to read the privacy page before they hand over their details.
alter table public.site_settings add constraint leads_need_legal_pages check (not leads_open or legal_approved);

alter table public.leads
  add column booking_at timestamptz,
  add column alert text not null default 'waiting' check (alert in ('waiting', 'sent', 'failed'));
create unique index one_lead_per_booking on public.leads (booking_id) where booking_id is not null;

alter table public.lead_events drop constraint lead_events_kind_check;
alter table public.lead_events add constraint lead_events_kind_check check (kind in ('created', 'status', 'note', 'details', 'booking'));

create or replace function private.log_lead() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    insert into public.lead_events (lead_id, kind, detail, actor)
      values (new.id, 'created', case when new.source_page = 'calendar' then 'Booked straight from the calendar' else 'Lead received from the website' end, auth.uid());
    return new;
  end if;
  if new.step > old.step then
    insert into public.lead_events (lead_id, kind, detail) values (new.id, 'details', 'Added more details');
  end if;
  if new.booking_at is distinct from old.booking_at then
    insert into public.lead_events (lead_id, kind, detail) values (new.id, 'booking',
      case when new.booking_at is null then 'Call cancelled'
           else 'Call booked for ' || to_char(new.booking_at at time zone 'America/New_York', 'Mon FMDD, YYYY, FMHH12:MI AM') || ' ET' end);
  end if;
  if new.status is distinct from old.status then
    insert into public.lead_events (lead_id, kind, detail, actor)
      values (new.id, 'status', old.status || ' to ' || new.status, auth.uid());
  end if;
  return new;
end $$;

-- Counting a download isn't an edit, so it leaves "last updated" alone.
create or replace function private.stamp() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and tg_table_name = 'resources' and to_jsonb(new) - 'downloads' = to_jsonb(old) - 'downloads' then
    return new;
  end if;
  new.updated_at := clock_timestamp();
  new.updated_by := (select id from public.profiles where id = auth.uid());
  return new;
end $$;

create table public.download_events (
  id bigint generated always as identity primary key,
  resource_id uuid not null references public.resources on delete cascade,
  created_at timestamptz not null default now()
);
create index downloads_newest on public.download_events (created_at desc);
alter table public.download_events enable row level security;
grant select on public.download_events to authenticated;
grant all on public.download_events to service_role;
create policy "staff read downloads" on public.download_events for select to authenticated using ((select private.is_staff()));

create function public.count_download(p_id uuid) returns void
language sql security definer set search_path = '' as $$
  insert into public.download_events (resource_id) values (p_id);
  update public.resources set downloads = downloads + 1 where id = p_id;
$$;
revoke execute on function public.count_download from public, anon, authenticated;
grant execute on function public.count_download to service_role;

create view public.leads_by_state with (security_invoker = true) as
  select state, count(*)::int as leads, count(*) filter (where status = 'won')::int as won
  from public.leads where state is not null group by state order by count(*) desc, state;
grant update (alert) on public.leads to authenticated;
grant select on public.leads_by_state to authenticated;

-- Every night: leads with no contact for 24 months are removed, except clients, along with expired limits.
create function private.tidy() returns void
language sql security definer set search_path = '' as $$
  delete from public.leads l where l.status <> 'won'
    and greatest(l.updated_at, coalesce(l.booking_at, l.updated_at),
        (select coalesce(max(e.created_at), l.updated_at) from public.lead_events e where e.lead_id = l.id)) < now() - interval '24 months';
  delete from public.rate_limits where resets_at < now();
$$;
revoke execute on function private.tidy from public;
create extension if not exists pg_cron;
select cron.schedule('apricot-tidy', '17 7 * * *', 'select private.tidy()');
