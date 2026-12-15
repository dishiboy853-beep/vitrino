-- Admin qurilmalari: qaysi qurilmalardan kirilgani (login paytida yoziladi)
create table if not exists public.admin_devices (
  device_id text primary key check (char_length(device_id) between 16 and 64),
  admin_id uuid not null references auth.users (id) on delete cascade,
  label text not null default '' check (char_length(label) <= 120),
  ip_hint text check (char_length(ip_hint) <= 40),
  logins integer not null default 1,
  first_seen timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
create index if not exists admin_devices_idx on public.admin_devices (admin_id, last_seen desc);
alter table public.admin_devices enable row level security;
revoke all on public.admin_devices from anon, authenticated;
grant all on public.admin_devices to service_role;
