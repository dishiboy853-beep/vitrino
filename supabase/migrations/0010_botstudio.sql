-- BOT FACTORY (yangi modul): mijozlar o'z Telegram botlarini yaratadi, 24 soat sinaydi, to'laydi.
-- Barcha jadvallar bf_ bilan boshlanadi (boshqa jadvallar bilan aralashmaydi). RLS yoqilgan:
-- brauzer (anon/authenticated) hech narsaga kira olmaydi, faqat server (service_role) ruxsat tekshirib ishlaydi.

create table if not exists public.bf_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 2 and 60),
  price integer not null check (price >= 0),
  days integer not null check (days between 1 and 3650),
  features text[] not null default '{}',
  active boolean not null default true,
  sort integer not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.bf_bots (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 2 and 60),
  kind text not null,
  description text not null default '' check (char_length(description) <= 500),
  token_enc text not null,
  tg_bot_id bigint not null unique,
  username text,
  webhook_secret text not null,
  status text not null default 'pending' check (status in ('pending','trial','active','expired','rejected')),
  running boolean not null default false,
  reject_reason text,
  welcome text not null default 'Salom! Xush kelibsiz 👋' check (char_length(welcome) <= 1000),
  auto_reply text not null default '' check (char_length(auto_reply) <= 1000),
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  paid_until timestamptz,
  warned_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists bf_bots_user_idx on public.bf_bots (user_id) where deleted_at is null;
create index if not exists bf_bots_status_idx on public.bf_bots (status);

create table if not exists public.bf_logs (
  id bigint generated always as identity primary key,
  bot_id uuid not null references public.bf_bots (id) on delete cascade,
  level text not null default 'info' check (level in ('info','warn','error','msg')),
  message text not null check (char_length(message) <= 300),
  created_at timestamptz not null default now()
);
create index if not exists bf_logs_idx on public.bf_logs (bot_id, created_at desc);

create table if not exists public.bf_payments (
  id uuid primary key default gen_random_uuid(),
  bot_id uuid not null references public.bf_bots (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  plan_id uuid references public.bf_plans (id) on delete set null,
  plan_name text not null,
  plan_days integer not null,
  amount integer not null check (amount >= 0),
  status text not null default 'pending' check (status in ('pending','reviewing','approved','rejected','cancelled')),
  proof_path text,
  note text check (char_length(note) <= 300),
  reject_reason text,
  reviewed_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists bf_payments_idx on public.bf_payments (status, created_at desc);
create index if not exists bf_payments_bot_idx on public.bf_payments (bot_id);

create table if not exists public.bf_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  title text not null,
  body text not null default '',
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists bf_notif_idx on public.bf_notifications (user_id, created_at desc);

do $$
declare t text;
begin
  foreach t in array array['bf_plans','bf_bots','bf_logs','bf_payments','bf_notifications'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
grant usage, select on all sequences in schema public to service_role;
