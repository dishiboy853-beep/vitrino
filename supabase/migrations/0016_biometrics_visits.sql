-- 1) Admin uchun yuz va ovoz izi (shifrlangan, faqat service_role o'qiydi). Rasm/audio SAQLANMAYDI.
create table if not exists public.admin_biometrics (
  admin_id uuid primary key references auth.users (id) on delete cascade,
  face text,
  voice text,
  updated_at timestamptz not null default now()
);
alter table public.admin_biometrics enable row level security;
revoke all on public.admin_biometrics from anon, authenticated;
grant all on public.admin_biometrics to service_role;

-- 2) Haqiqiy tashrif hisoblagich: yangi 'visit' hodisasi (birinchi marta kelgan mehmon)
alter table public.analytics_events drop constraint if exists analytics_events_event_check;
alter table public.analytics_events add constraint analytics_events_event_check check (event in ('page_view','order_submitted','visit'));

create or replace function public.visit_stats()
returns table (views bigint, visitors bigint) language sql stable security definer set search_path = '' as $$
  select count(*) filter (where event = 'page_view'), count(*) filter (where event = 'visit') from public.analytics_events
$$;
revoke execute on function public.visit_stats() from public;
grant execute on function public.visit_stats() to anon, authenticated, service_role;
