-- VITRINO: funksiyalar, triggerlar, huquqlar va RLS
create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.user_roles where user_id = auth.uid() and role = 'admin')
$$;

create function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;

do $$ declare t record; begin
  for t in select table_name from information_schema.columns
           where table_schema = 'public' and column_name = 'updated_at' loop
    execute format('create trigger touch before update on public.%I
      for each row execute function public.touch_updated_at()', t.table_name);
  end loop;
end $$;

-- Audit: faqat kim, nima, qaysi yozuv. Shaxsiy ma'lumot nusxalanmaydi.
create function public.write_audit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare r jsonb := to_jsonb(case when tg_op = 'DELETE' then old else new end);
begin
  if auth.uid() is not null then
    insert into public.audit_logs (actor_id, action, entity, entity_id)
    values (auth.uid(), tg_op, tg_table_name, coalesce(r->>'id', r->>'key'));
  end if;
  return null;
end $$;

do $$ declare t text; begin
  foreach t in array array['projects','project_categories','project_images','services',
    'media_items','blog_posts','news_posts','guides','orders','order_files','clients',
    'client_notes','reviews','social_links','tasks','finance_records','site_settings','pages'] loop
    execute format('create trigger audit after insert or update or delete on public.%I
      for each row execute function public.write_audit()', t);
  end loop;
end $$;

create function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create function public.log_order_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status is distinct from old.status then
    insert into public.order_events (order_id, status) values (new.id, new.status);
  end if;
  return new;
end $$;
create trigger order_status_event after update on public.orders
  for each row execute function public.log_order_status();

-- Rate limit (server bir nechta nusxada ishlasa ham to'g'ri hisoblaydi)
create function public.check_rate_limit(p_key text, p_max int, p_window_seconds int)
returns boolean language plpgsql security definer set search_path = '' as $$
declare v_hits int;
begin
  insert into public.rate_limits as r (key, hits, window_start) values (p_key, 1, now())
  on conflict (key) do update set
    hits = case when r.window_start < now() - make_interval(secs => p_window_seconds)
                then 1 else r.hits + 1 end,
    window_start = case when r.window_start < now() - make_interval(secs => p_window_seconds)
                then now() else r.window_start end
  returning hits into v_hits;
  return v_hits <= p_max;
end $$;

-- Buyurtma: mijoz, buyurtma, tarix va bildirishnoma bitta tranzaksiyada
create function public.create_order(
  p_name text, p_phone text, p_description text, p_consent boolean,
  p_service_id uuid default null, p_telegram text default null, p_email text default null,
  p_budget text default null, p_deadline text default null)
returns table (order_id uuid, order_number text, tracking_code text)
language plpgsql security definer set search_path = '' as $$
#variable_conflict use_column
declare v_client uuid; v_id uuid; v_number text; v_code text;
begin
  if p_consent is not true then
    raise exception 'consent_required' using errcode = '22023';
  end if;
  v_number := 'VT-' || to_char(now(), 'YYMMDD') || '-' ||
              upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 6));
  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 12));

  insert into public.clients (name, phone, telegram, email)
  values (p_name, p_phone, p_telegram, p_email)
  on conflict (phone) do nothing;
  select id into v_client from public.clients where phone = p_phone;

  insert into public.orders (order_number, tracking_code_hash, client_id, service_id, name, phone,
    telegram, email, description, budget, deadline, consent_at)
  values (v_number, encode(sha256(convert_to(v_code, 'UTF8')), 'hex'), v_client, p_service_id,
    p_name, p_phone, p_telegram, p_email, p_description, p_budget, p_deadline, now())
  returning id into v_id;

  insert into public.order_events (order_id, status) values (v_id, 'NEW');
  insert into public.notifications (title, body, link)
  values ('Yangi buyurtma', v_number, '/admin/orders');

  return query select v_id, v_number, v_code;
end $$;

-- Kuzatuv: raqam VA maxfiy kod kerak; shaxsiy ma'lumot qaytarilmaydi
create function public.track_order(p_number text, p_code text)
returns table (order_number text, status public.order_status, created_at timestamptz, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select o.order_number, o.status, o.created_at, o.updated_at from public.orders o
  where o.order_number = upper(trim(p_number))
    and o.tracking_code_hash = encode(sha256(convert_to(upper(trim(p_code)), 'UTF8')), 'hex')
$$;

-- Funksiyalarni kim chaqira oladi
revoke execute on function public.check_rate_limit(text,int,int) from public, anon, authenticated;
revoke execute on function public.create_order(text,text,text,boolean,uuid,text,text,text,text)
  from public, anon, authenticated;
revoke execute on function public.track_order(text,text) from public, anon, authenticated;
grant execute on function public.check_rate_limit(text,int,int) to service_role;
grant execute on function public.create_order(text,text,text,boolean,uuid,text,text,text,text) to service_role;
grant execute on function public.track_order(text,text) to service_role;
grant execute on function public.is_admin() to anon, authenticated, service_role;

-- Jadval huquqlari: avval hammasi olinadi, keyin keragi beriladi
revoke all on all tables in schema public from anon, authenticated;
grant usage on schema public to anon, authenticated, service_role;
grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to service_role;
grant select on public.project_categories, public.projects, public.project_images, public.services,
  public.media_items, public.blog_posts, public.news_posts, public.guides, public.reviews,
  public.social_links, public.site_settings, public.pages to anon, authenticated;
grant insert, update, delete on public.project_categories, public.projects, public.project_images,
  public.services, public.media_items, public.blog_posts, public.news_posts, public.guides,
  public.reviews, public.social_links, public.site_settings, public.pages to authenticated;
grant select, insert, update, delete on public.clients, public.client_notes, public.orders,
  public.order_files, public.tasks, public.finance_records, public.notifications to authenticated;
grant select, insert on public.order_events to authenticated;
grant select, update on public.profiles to authenticated;
grant select on public.user_roles, public.audit_logs, public.analytics_events to authenticated;

-- RLS barcha jadvallarda
do $$ declare t record; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;

-- Administrator uchun
do $$ declare t record; begin
  for t in select tablename from pg_tables where schemaname = 'public'
           and tablename not in ('profiles','rate_limits') loop
    execute format('create policy admin_all on public.%I for all to authenticated
      using ((select public.is_admin())) with check ((select public.is_admin()))', t.tablename);
  end loop;
end $$;

create policy own_profile_read on public.profiles for select to authenticated using (id = auth.uid());
create policy own_profile_update on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

-- Ommaviy o'qish: faqat nashr qilingan kontent.
-- 'scheduled' yozuv vaqti kelganda o'zi ko'rinadi.
do $$ declare t text; begin
  foreach t in array array['projects','media_items','blog_posts','news_posts','guides'] loop
    execute format('create policy public_read on public.%I for select to anon, authenticated
      using (status <> ''draft'' and published_at <= now())', t);
  end loop;
end $$;
create policy public_read on public.project_categories for select to anon, authenticated using (true);
create policy public_read on public.project_images for select to anon, authenticated using (
  exists (select 1 from public.projects p where p.id = project_id
          and p.status <> 'draft' and p.published_at <= now()));
create policy public_read on public.services for select to anon, authenticated using (is_visible);
create policy public_read on public.social_links for select to anon, authenticated using (is_visible);
create policy public_read on public.reviews for select to anon, authenticated using (is_published);
create policy public_read on public.pages for select to anon, authenticated using (is_published);
create policy public_read on public.site_settings for select to anon, authenticated
  using (scope = 'published');
