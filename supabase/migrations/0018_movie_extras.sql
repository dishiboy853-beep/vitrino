-- Kino bot: sevimlilar va "davom ettirish" (oxirgi ko'rilgan kino)
create table if not exists public.bf_favs (
  bot_id uuid not null references public.bf_bots (id) on delete cascade,
  chat_id bigint not null,
  code text not null check (char_length(code) <= 30),
  created_at timestamptz not null default now(),
  primary key (bot_id, chat_id, code)
);
alter table public.bf_favs enable row level security;
revoke all on public.bf_favs from anon, authenticated;
grant all on public.bf_favs to service_role;
alter table public.bf_subscribers add column if not exists last_code text check (char_length(last_code) <= 30);
