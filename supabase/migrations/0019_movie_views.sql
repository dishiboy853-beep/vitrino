-- Kino ko'rishlari alohida jadvalda (haqiqiy statistika), eski jurnal tozalanadi.
create table if not exists public.bf_views (
  id bigint generated always as identity primary key,
  bot_id uuid not null references public.bf_bots (id) on delete cascade,
  code text not null check (char_length(code) <= 80),
  chat_id bigint,
  created_at timestamptz not null default now()
);
create index if not exists bf_views_bot_time on public.bf_views (bot_id, created_at desc);
create index if not exists bf_views_bot_code on public.bf_views (bot_id, code);
alter table public.bf_views enable row level security;
revoke all on public.bf_views from anon, authenticated;
grant all on public.bf_views to service_role;

-- Eski «kino:KOD» jurnal yozuvlarini bir marta ko'chirish
insert into public.bf_views (bot_id, code, created_at)
select bot_id, substr(message, 6), created_at from public.bf_logs
where level = 'msg' and message like 'kino:%' and not exists (select 1 from public.bf_views limit 1);

create or replace function public.bf_movie_stats(p_bot uuid)
returns json language sql stable security definer set search_path = '' as $$
  select json_build_object(
    'total', (select count(*) from public.bf_views where bot_id = p_bot),
    'd1', (select count(*) from public.bf_views where bot_id = p_bot and created_at > now() - interval '1 day'),
    'd7', (select count(*) from public.bf_views where bot_id = p_bot and created_at > now() - interval '7 days'),
    'top', coalesce((select json_agg(t) from (select code, count(*) as n from public.bf_views where bot_id = p_bot group by code order by n desc, code limit 5) t), '[]'::json)
  )
$$;
revoke execute on function public.bf_movie_stats(uuid) from public, anon, authenticated;
grant execute on function public.bf_movie_stats(uuid) to service_role;

-- Jurnalni tozalash (30 kundan eskisi); bot o'zi vaqti-vaqti bilan chaqiradi
create or replace function public.bf_cleanup() returns void language sql security definer set search_path = '' as $$
  delete from public.bf_logs where created_at < now() - interval '30 days'
$$;
revoke execute on function public.bf_cleanup() from public, anon, authenticated;
grant execute on function public.bf_cleanup() to service_role;
