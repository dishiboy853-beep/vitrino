-- Admin uchun Face ID / Touch ID (WebAuthn passkey). Rasm saqlanmaydi: faqat ochiq kalit.
create table if not exists public.admin_passkeys (
  id text primary key check (char_length(id) between 8 and 600),
  admin_id uuid not null references auth.users (id) on delete cascade,
  public_key text not null,
  counter bigint not null default 0,
  transports text[] not null default '{}',
  label text not null default '' check (char_length(label) <= 120),
  created_at timestamptz not null default now(),
  last_used timestamptz
);
create index if not exists admin_passkeys_idx on public.admin_passkeys (admin_id);

create table if not exists public.webauthn_challenges (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('register','login')),
  admin_id uuid,
  challenge text not null,
  created_at timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['admin_passkeys','webauthn_challenges'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant all on public.%I to service_role', t);
  end loop;
end $$;
