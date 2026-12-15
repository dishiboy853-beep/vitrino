-- Bot Factory: bot mazmuni (tugmalar, kinolar, Mini App katalogi)
create table if not exists public.bf_items (
  id uuid primary key default gen_random_uuid(),
  bot_id uuid not null references public.bf_bots (id) on delete cascade,
  kind text not null check (kind in ('button','movie','item')),
  code text check (char_length(code) <= 30),
  title text not null check (char_length(title) between 1 and 80),
  body text not null default '' check (char_length(body) <= 1000),
  url text check (char_length(url) <= 500),
  price text check (char_length(price) <= 40),
  sort integer not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists bf_items_idx on public.bf_items (bot_id, kind, sort, created_at);
create unique index if not exists bf_items_code_uidx on public.bf_items (bot_id, code) where code is not null;
alter table public.bf_items enable row level security;
revoke all on public.bf_items from anon, authenticated;
grant all on public.bf_items to service_role;
