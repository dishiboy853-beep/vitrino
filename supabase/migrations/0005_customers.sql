-- Mijoz hisoblari: bloklash va buyurtmani foydalanuvchiga bog'lash
create table public.blocked_users (
  user_id uuid primary key references auth.users (id) on delete cascade,
  reason text,
  created_at timestamptz not null default now()
);
alter table public.blocked_users enable row level security;
create policy blocked_admin_all on public.blocked_users for all to authenticated
  using (public.is_admin()) with check (public.is_admin());
revoke all on public.blocked_users from anon, authenticated;
grant select, insert, delete on public.blocked_users to authenticated;
grant all on public.blocked_users to service_role;

alter table public.orders add column user_id uuid references auth.users (id) on delete set null;
create index orders_user_idx on public.orders (user_id);

drop function public.create_order(text,text,text,boolean,uuid,text,text,text,text);
create function public.create_order(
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
  if p_user_id is not null and exists (select 1 from public.blocked_users b where b.user_id = p_user_id) then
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
