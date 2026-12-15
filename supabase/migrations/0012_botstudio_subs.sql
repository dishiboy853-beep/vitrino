-- Bot Factory: bot obunachilari (ommaviy xabar va statistika uchun)
create table if not exists public.bf_subscribers (
  bot_id uuid not null references public.bf_bots (id) on delete cascade,
  chat_id bigint not null,
  first_name text check (char_length(first_name) <= 100),
  username text check (char_length(username) <= 64),
  blocked boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now(),
  primary key (bot_id, chat_id)
);
create index if not exists bf_subs_idx on public.bf_subscribers (bot_id, blocked, created_at);
alter table public.bf_subscribers enable row level security;
revoke all on public.bf_subscribers from anon, authenticated;
grant all on public.bf_subscribers to service_role;
