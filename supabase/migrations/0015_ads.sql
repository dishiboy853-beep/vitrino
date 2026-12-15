-- Reklama bannerlari (admin boshqaradi). Ko'rishlar va bosishlar haqiqiy hisoblanadi.
create table if not exists public.ads (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 2 and 120),
  placement text not null default 'home' check (placement in ('top','home','inline','footer')),
  image_url text check (char_length(image_url) <= 600),
  link_url text check (char_length(link_url) <= 600 and (link_url is null or link_url ~* '^https://')),
  text text check (char_length(text) <= 200),
  is_active boolean not null default false,
  starts_at timestamptz,
  ends_at timestamptz,
  sort_order integer not null default 0,
  views bigint not null default 0,
  clicks bigint not null default 0,
  created_at timestamptz not null default now()
);
create index if not exists ads_idx on public.ads (placement, is_active, sort_order);
alter table public.ads enable row level security;
drop policy if exists admin_all on public.ads;
create policy admin_all on public.ads for all to authenticated
  using ((select public.is_admin())) with check ((select public.is_admin()));
drop policy if exists public_read on public.ads;
create policy public_read on public.ads for select to anon, authenticated
  using (is_active and (starts_at is null or starts_at <= now()) and (ends_at is null or ends_at > now()));
grant select on public.ads to anon, authenticated;
grant insert, update, delete on public.ads to authenticated;
grant all on public.ads to service_role;

create or replace function public.ad_hit(p_id uuid, p_kind text) returns void
language sql security definer set search_path = '' as $$
  update public.ads set views = views + (p_kind = 'view')::int, clicks = clicks + (p_kind = 'click')::int
  where id = p_id and p_kind in ('view','click');
$$;
revoke execute on function public.ad_hit(uuid, text) from public, anon, authenticated;
grant execute on function public.ad_hit(uuid, text) to service_role;
