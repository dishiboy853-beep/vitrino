-- VITRINO: jadvallar, cheklovlar va indekslar
create type public.publish_status as enum ('draft','scheduled','published');
create type public.order_status as enum
  ('NEW','REVIEWING','CONTACTED','NEGOTIATION','IN_PROGRESS','COMPLETED','CANCELLED');

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text check (char_length(full_name) <= 120),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.user_roles (
  user_id uuid primary key references auth.users(id) on delete cascade,
  role text not null check (role = 'admin'),
  created_at timestamptz not null default now()
);
-- Hozircha faqat BITTA administrator bo'lishi mumkin
create unique index user_roles_single_admin on public.user_roles (role) where role = 'admin';

create table public.project_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.projects (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(title) between 1 and 160),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  summary text not null default '',
  description text not null default '',
  cover_url text,
  video_url text check (video_url is null or video_url ~ '^https://'),
  category_id uuid references public.project_categories(id) on delete set null,
  technologies text[] not null default '{}',
  demo_url text check (demo_url is null or demo_url ~ '^https://'),
  github_url text check (github_url is null or github_url ~ '^https://'),
  project_state text not null default 'completed'
    check (project_state in ('planned','in_progress','completed')),
  status public.publish_status not null default 'draft',
  is_featured boolean not null default false,
  published_at timestamptz,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status = 'draft' or published_at is not null)
);
create index projects_public_idx on public.projects (status, published_at desc);
create index projects_category_idx on public.projects (category_id);

create table public.project_images (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  url text not null,
  alt text not null default '',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);
create index project_images_project_idx on public.project_images (project_id, sort_order);

create table public.services (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  summary text not null default '',
  description text not null default '',
  price_from numeric(14,2) check (price_from >= 0),
  currency text not null default 'UZS' check (currency in ('UZS','USD')),
  duration_text text,
  image_url text,
  features text[] not null default '{}',
  cta_text text,
  is_visible boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.media_items (
  id uuid primary key default gen_random_uuid(),
  kind text not null check (kind in ('video','announcement','gallery')),
  title text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  description text not null default '',
  file_url text,
  youtube_id text check (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  thumbnail_url text,
  gallery_urls text[] not null default '{}',
  category text,
  tags text[] not null default '{}',
  status public.publish_status not null default 'draft',
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status = 'draft' or published_at is not null)
);
create index media_items_public_idx on public.media_items (kind, status, published_at desc);

create table public.blog_posts (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  excerpt text not null default '',
  body text not null default '',
  cover_url text,
  category text,
  tags text[] not null default '{}',
  status public.publish_status not null default 'draft',
  published_at timestamptz,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status = 'draft' or published_at is not null)
);
create index blog_posts_public_idx on public.blog_posts (status, published_at desc);
create table public.news_posts (like public.blog_posts including all);
create table public.guides (like public.blog_posts including all);

create table public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  phone text not null unique,
  telegram text,
  email text,
  category text,
  is_important boolean not null default false,
  follow_up_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.client_notes (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  kind text not null default 'note' check (kind in ('note','call','message','meeting')),
  body text not null check (char_length(body) between 1 and 5000),
  created_at timestamptz not null default now()
);
create index client_notes_client_idx on public.client_notes (client_id, created_at desc);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  order_number text not null unique,
  tracking_code_hash text not null,
  client_id uuid references public.clients(id) on delete set null,
  service_id uuid references public.services(id) on delete set null,
  name text not null check (char_length(name) between 2 and 120),
  phone text not null check (phone ~ '^\+?[0-9]{7,15}$'),
  telegram text check (telegram ~ '^@?[A-Za-z0-9_]{5,32}$'),
  email text check (char_length(email) <= 254),
  description text not null check (char_length(description) between 10 and 5000),
  budget text check (char_length(budget) <= 100),
  deadline text check (char_length(deadline) <= 100),
  consent_at timestamptz not null,
  status public.order_status not null default 'NEW',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index orders_status_idx on public.orders (status, created_at desc);
create index orders_client_idx on public.orders (client_id);
create index orders_service_idx on public.orders (service_id);

create table public.order_files (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  storage_path text not null unique,
  file_name text not null,
  mime_type text not null,
  size_bytes bigint not null check (size_bytes between 1 and 10485760),
  created_at timestamptz not null default now()
);
create index order_files_order_idx on public.order_files (order_id);

create table public.order_events (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  status public.order_status not null,
  note text,
  created_at timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id, created_at);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  author_name text not null,
  author_role text,
  body text not null,
  rating int not null check (rating between 1 and 5),
  is_published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.social_links (
  id uuid primary key default gen_random_uuid(),
  platform text not null unique check (platform in
    ('telegram_channel','telegram_bot','youtube','instagram','tiktok','github','linkedin','facebook','x')),
  url text not null check (url ~ '^https://'),
  is_visible boolean not null default true,
  sort_order int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  notes text not null default '',
  due_at timestamptz,
  priority text not null default 'medium' check (priority in ('low','medium','high')),
  status text not null default 'todo' check (status in ('todo','doing','done')),
  order_id uuid references public.orders(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index tasks_status_idx on public.tasks (status, due_at);

create table public.finance_records (
  id uuid primary key default gen_random_uuid(),
  order_id uuid references public.orders(id) on delete set null,
  kind text not null check (kind in ('contract','advance','payment','expense')),
  amount numeric(14,2) not null check (amount > 0),
  currency text not null default 'UZS' check (currency in ('UZS','USD')),
  occurred_on date not null default current_date,
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index finance_records_idx on public.finance_records (occurred_on desc, kind);

-- Qoralama (draft) va nashr qilingan (published) sozlamalar alohida qatorlarda
create table public.site_settings (
  key text not null,
  scope text not null check (scope in ('draft','published')),
  value jsonb not null,
  updated_at timestamptz not null default now(),
  primary key (key, scope)
);

create table public.pages (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  body text not null default '',
  is_published boolean not null default false,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.analytics_events (
  id bigint generated always as identity primary key,
  event text not null check (event in ('page_view','order_submitted')),
  path text not null check (char_length(path) <= 500),
  referrer_host text,
  device text check (device in ('mobile','tablet','desktop')),
  created_at timestamptz not null default now()
);
create index analytics_events_idx on public.analytics_events (created_at desc, event);
create index analytics_events_path_idx on public.analytics_events (path);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid,
  action text not null,
  entity text not null,
  entity_id text,
  created_at timestamptz not null default now()
);
create index audit_logs_idx on public.audit_logs (created_at desc);

create table public.rate_limits (
  key text primary key,
  hits int not null,
  window_start timestamptz not null
);
