-- VITRINO BOT FACTORY: mijozlarga tegishli Telegram AI botlar va 1 kunlik sinov
create table public.factory_bots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 2 and 80),
  username text not null,
  token text not null,
  webhook_secret text not null,
  instructions text not null check (char_length(instructions) between 20 and 5000),
  status text not null default 'trial' check (status in ('trial','payment_pending','active','paused')),
  trial_started_at timestamptz not null default now(),
  trial_ends_at timestamptz not null default (now() + interval '1 day'),
  payment_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index factory_bots_user_idx on public.factory_bots(user_id, created_at desc);
create index factory_bots_status_idx on public.factory_bots(status, trial_ends_at);
alter table public.factory_bots enable row level security;
revoke all on public.factory_bots from anon, authenticated;
grant all on public.factory_bots to service_role;

create table public.factory_bot_events (
  id uuid primary key default gen_random_uuid(),
  bot_id uuid not null references public.factory_bots(id) on delete cascade,
  event text not null check (char_length(event) <= 80),
  detail text not null default '' check (char_length(detail) <= 500),
  created_at timestamptz not null default now()
);
create index factory_bot_events_bot_idx on public.factory_bot_events(bot_id, created_at desc);
alter table public.factory_bot_events enable row level security;
revoke all on public.factory_bot_events from anon, authenticated;
grant all on public.factory_bot_events to service_role;
