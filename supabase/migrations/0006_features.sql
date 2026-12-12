-- Yangi funksiyalar: sevimlilar, buyurtma suhbati, Telegram botlar, mijoz teglari
alter table public.clients add column tags text[] not null default '{}';

create table public.favorites (
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null check (kind in ('project','media')),
  item_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (user_id, kind, item_id)
);

create table public.order_messages (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  sender text not null check (sender in ('customer','admin')),
  body text not null check (char_length(body) between 1 and 2000),
  created_at timestamptz not null default now()
);
create index order_messages_idx on public.order_messages (order_id, created_at);

create table public.telegram_bots (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 60),
  username text,
  token text not null,
  webhook_secret text not null,
  admin_chat_id bigint,
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);
create table public.telegram_subscribers (
  bot_id uuid not null references public.telegram_bots (id) on delete cascade,
  chat_id bigint not null,
  name text,
  created_at timestamptz not null default now(),
  primary key (bot_id, chat_id)
);
create table public.order_watchers (
  order_id uuid not null references public.orders (id) on delete cascade,
  bot_id uuid not null references public.telegram_bots (id) on delete cascade,
  chat_id bigint not null,
  primary key (order_id, bot_id, chat_id)
);

alter table public.favorites enable row level security;
alter table public.order_messages enable row level security;
alter table public.telegram_bots enable row level security;
alter table public.telegram_subscribers enable row level security;
alter table public.order_watchers enable row level security;

revoke all on public.favorites, public.order_messages, public.telegram_bots,
  public.telegram_subscribers, public.order_watchers from anon, authenticated;
grant all on public.favorites, public.order_messages, public.telegram_bots,
  public.telegram_subscribers, public.order_watchers to service_role;

-- Admin faqat suhbat va sevimlilarni ko'radi. Bot tokenlari FAQAT server (service_role) orqali.
grant select, insert, delete on public.order_messages to authenticated;
grant select on public.favorites to authenticated;
create policy admin_all on public.order_messages for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
create policy admin_read on public.favorites for select to authenticated using ((select public.is_admin()));

-- Telegram'da "/watch RAQAM KOD": kod to'g'ri bo'lsa, shu chatga holat xabarlari boradi
create function public.watch_order(p_number text, p_code text, p_bot uuid, p_chat bigint)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_id uuid;
begin
  select o.id into v_id from public.orders o
  where o.order_number = upper(trim(p_number))
    and o.tracking_code_hash = encode(sha256(convert_to(upper(trim(p_code)), 'UTF8')), 'hex');
  if v_id is null then return false; end if;
  insert into public.order_watchers (order_id, bot_id, chat_id) values (v_id, p_bot, p_chat) on conflict do nothing;
  return true;
end $$;
revoke execute on function public.watch_order(text,text,uuid,bigint) from public, anon, authenticated;
grant execute on function public.watch_order(text,text,uuid,bigint) to service_role;
