-- 1) Mijozlar sharh yozadi (admin tasdiqlagach saytda chiqadi)
alter table public.reviews add column if not exists user_id uuid references auth.users (id) on delete set null;
create unique index if not exists reviews_user_uidx on public.reviews (user_id);

-- 2) Muddatli bloklash
alter table public.blocked_users add column if not exists until timestamptz;

-- 3) Admindan mijozga ogohlantirish / xabar
create table if not exists public.user_notices (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  kind text not null default 'warning' check (kind in ('warning', 'info')),
  body text not null check (char_length(body) between 1 and 500),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists user_notices_idx on public.user_notices (user_id, created_at desc);
alter table public.user_notices enable row level security;
revoke all on public.user_notices from anon, authenticated;
grant all on public.user_notices to service_role;

-- 4) Muddati o'tgan blok buyurtmaga xalaqit bermasin
create or replace function public.create_order(
  p_name text, p_phone text, p_description text, p_consent boolean,
  p_service_id uuid default null, p_telegram text default null, p_email text default null,
  p_budget text default null, p_deadline text default null, p_user_id uuid default null)
returns table (order_id uuid, order_number text, tracking_code text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v_client uuid; v_id uuid; v_number text; v_code text;
begin
  if p_consent is not true then
    raise exception 'consent_required' using errcode = '22023';
  end if;
  if p_user_id is not null and exists (select 1 from public.blocked_users b where b.user_id = p_user_id and (b.until is null or b.until > now())) then
    raise exception 'user_blocked' using errcode = '42501';
  end if;
  v_number := 'VT-' || to_char(now(), 'YYMMDD') || '-' ||
              upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));

  insert into public.clients (name, phone, telegram, email)
  values (p_name, p_phone, p_telegram, p_email)
  on conflict (phone) do nothing;
  select id into v_client from public.clients where phone = p_phone;

  insert into public.orders (order_number, tracking_code_hash, client_id, service_id, name, phone,
    telegram, email, description, budget, deadline, consent_at, user_id)
  values (v_number, encode(sha256(convert_to(v_code, 'UTF8')), 'hex'), v_client, p_service_id,
    p_name, p_phone, p_telegram, p_email, p_description, p_budget, p_deadline, now(), p_user_id)
  returning id into v_id;

  insert into public.order_events (order_id, status) values (v_id, 'NEW');
  insert into public.notifications (title, body, link)
  values ('Yangi buyurtma', v_number, '/admin/orders');

  return query select v_id, v_number, v_code;
end $$;
revoke execute on function public.create_order(text,text,text,boolean,uuid,text,text,text,text,uuid)
  from public, anon, authenticated;
grant execute on function public.create_order(text,text,text,boolean,uuid,text,text,text,text,uuid) to service_role;
