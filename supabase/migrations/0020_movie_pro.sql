-- Kino bot: atomik sozlama yangilash, baholash, premium (VIP) va rejalashtirilgan xabarlar
create or replace function public.bf_cfg_patch(p_key text, p_patch jsonb)
returns void language sql security definer set search_path = public as $$
  insert into public.site_settings (key, scope, value, updated_at)
  values (p_key, 'published', p_patch, now())
  on conflict (key, scope) do update set value = coalesce(public.site_settings.value, '{}'::jsonb) || excluded.value, updated_at = now();
$$;
revoke all on function public.bf_cfg_patch(text, jsonb) from public, anon, authenticated;
grant execute on function public.bf_cfg_patch(text, jsonb) to service_role;

create table if not exists public.bf_votes (
  bot_id uuid not null references public.bf_bots (id) on delete cascade,
  chat_id bigint not null,
  code text not null check (char_length(code) <= 30),
  v smallint not null check (v in (-1, 1)),
  created_at timestamptz not null default now(),
  primary key (bot_id, chat_id, code)
);
create table if not exists public.bf_vip_list (
  bot_id uuid not null references public.bf_bots (id) on delete cascade,
  chat_id bigint not null,
  until timestamptz not null,
  primary key (bot_id, chat_id)
);
create table if not exists public.bf_sched (
  id uuid primary key default gen_random_uuid(),
  bot_id uuid not null references public.bf_bots (id) on delete cascade,
  send_at timestamptz not null,
  text text not null check (char_length(text) between 1 and 1000),
  done boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists bf_sched_due on public.bf_sched (done, send_at);
alter table public.bf_votes enable row level security;
alter table public.bf_vip_list enable row level security;
alter table public.bf_sched enable row level security;
revoke all on public.bf_votes, public.bf_vip_list, public.bf_sched from anon, authenticated;
grant all on public.bf_votes, public.bf_vip_list, public.bf_sched to service_role;

create or replace function public.bf_movie_rating(p_bot uuid, p_code text)
returns jsonb language sql stable security definer set search_path = public as $$
  select jsonb_build_object('up', count(*) filter (where v = 1), 'down', count(*) filter (where v = -1))
  from public.bf_votes where bot_id = p_bot and code = p_code;
$$;
revoke all on function public.bf_movie_rating(uuid, text) from public, anon, authenticated;
grant execute on function public.bf_movie_rating(uuid, text) to service_role;
