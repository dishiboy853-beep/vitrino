\set ON_ERROR_STOP on
create function public.t_ok(cond boolean, name text) returns void language plpgsql as $$
begin
  if cond is not true then raise exception 'FAIL: %', name; end if;
  raise notice 'PASS: %', name;
end $$;
create function public.t_denied(q text, name text) returns void language plpgsql as $$
begin
  begin execute q;
  exception when insufficient_privilege then raise notice 'PASS: %', name; return;
  end;
  raise exception 'FAIL (ruxsat berildi): %', name;
end $$;
grant execute on function public.t_ok(boolean,text), public.t_denied(text,text) to anon, authenticated, service_role;

insert into auth.users values ('00000000-0000-0000-0000-00000000000a','admin@test.local'),
                              ('00000000-0000-0000-0000-00000000000b','user@test.local');
insert into public.user_roles values ('00000000-0000-0000-0000-00000000000a','admin');
insert into public.projects (title, slug, status, published_at) values
  ('Ochiq','ochiq','published', now() - interval '1 day'),
  ('Qoralama','qoralama','draft', null),
  ('Kelajak','kelajak','scheduled', now() + interval '1 day');
insert into public.site_settings (key, scope, value) values ('hero','draft','1'), ('hero','published','2');

set role service_role;
create temp table o as select * from public.create_order('Test Mijoz','+998901234567','Test loyiha tavsifi', true);
grant select on o to anon, authenticated;
select public.t_ok((select count(*) from o) = 1, 'buyurtma yaratildi');
select public.t_ok((select count(*) from public.track_order((select order_number from o),(select tracking_code from o))) = 1, 'to''g''ri kod bilan kuzatish');
select public.t_ok((select count(*) from public.track_order((select order_number from o),'000000000000')) = 0, 'noto''g''ri kod hech narsa bermaydi');
select public.t_ok((select tracking_code_hash <> (select tracking_code from o) from public.orders), 'kod ochiq matnda saqlanmaydi');
select public.t_ok(public.check_rate_limit('k',2,60) and public.check_rate_limit('k',2,60) and not public.check_rate_limit('k',2,60), 'rate limit 3-urinishni bloklaydi');
reset role;

set role anon;
select public.t_ok((select array_agg(slug) from public.projects) = array['ochiq'], 'mehmon faqat nashr qilinganni ko''radi');
select public.t_ok((select count(*) from public.site_settings) = 1, 'mehmon qoralama sozlamani ko''rmaydi');
select public.t_denied('select * from public.orders', 'mehmon buyurtmalarni o''qiy olmaydi');
select public.t_denied('select * from public.clients', 'mehmon mijozlarni o''qiy olmaydi');
select public.t_denied('insert into public.services(title,slug) values (''x'',''x'')', 'mehmon xizmat qo''sha olmaydi');
select public.t_denied('select * from public.create_order(''A B'',''+998900000000'',''0123456789ab'',true)', 'mehmon create_order ni chaqira olmaydi');
select public.t_denied('select * from public.track_order(''a'',''b'')', 'mehmon track_order ni chaqira olmaydi');
select public.t_denied('insert into storage.objects(bucket_id,name) values (''media'',''x'')', 'mehmon fayl yuklay olmaydi');
reset role;

-- Roli yo'q, ro'yxatdan o'tgan foydalanuvchi
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select public.t_ok(not public.is_admin(), 'oddiy foydalanuvchi admin emas');
select public.t_ok((select count(*) from public.orders) = 0, 'oddiy foydalanuvchi buyurtmalarni ko''rmaydi');
select public.t_ok((select count(*) from public.audit_logs) = 0, 'oddiy foydalanuvchi auditni ko''rmaydi');
select public.t_denied('insert into public.services(title,slug) values (''x'',''x'')', 'oddiy foydalanuvchi yoza olmaydi');
select public.t_denied('insert into public.user_roles values (''00000000-0000-0000-0000-00000000000b'',''admin'')', 'o''ziga admin roli bera olmaydi');
select public.t_denied('insert into storage.objects(bucket_id,name) values (''media'',''x'')', 'oddiy foydalanuvchi fayl yuklay olmaydi');

set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select public.t_ok(public.is_admin(), 'admin aniqlanadi');
select public.t_ok((select count(*) from public.orders) = 1, 'admin buyurtmani ko''radi');
select public.t_ok((select count(*) from public.projects) = 3, 'admin qoralamalarni ko''radi');
update public.orders set status = 'REVIEWING';
select public.t_ok((select count(*) from public.order_events) = 2, 'holat o''zgarishi tarixga yozildi');
select public.t_ok(exists(select 1 from public.audit_logs where entity='orders' and action='UPDATE'), 'admin amali auditga yozildi');
select public.t_denied('delete from public.audit_logs', 'audit logni o''chirib bo''lmaydi');
insert into storage.objects(bucket_id,name) values ('media','a.png');
select public.t_ok(true, 'admin fayl yuklay oladi');
reset role;
select public.t_ok((select bool_and(relrowsecurity) from pg_class where relnamespace='public'::regnamespace and relkind='r'), 'barcha jadvallarda RLS yoqilgan');
do $$ begin
  insert into public.user_roles values ('00000000-0000-0000-0000-00000000000b','admin');
  raise exception 'FAIL: ikkinchi admin yaratildi';
exception when unique_violation then raise notice 'PASS: ikkinchi admin bloklandi';
end $$;

insert into public.analytics_events (event, path) values ('page_view','/'), ('page_view','/media');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select public.t_ok((select count(*) = 7 and sum(views) = 2 from public.daily_views(7)), 'admin statistikani ko''radi');
select public.t_ok((select count(*) from public.top_paths(7)) = 2, 'mashhur sahifalar');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select public.t_ok((select sum(views) from public.daily_views(7)) = 0, 'oddiy foydalanuvchiga statistika 0');
set role anon;
select public.t_denied('select * from public.daily_views(7)', 'mehmon statistikani chaqira olmaydi');
reset role;

-- 0005: bloklash va foydalanuvchiga bog'langan buyurtma
set role anon;
select public.t_denied('select * from public.blocked_users', 'mehmon bloklanganlarni ko''ra olmaydi');
select public.t_denied('select * from public.create_order(''A B'',''+998900000001'',''0123456789ab'',true,null,null,null,null,null,''00000000-0000-0000-0000-00000000000b'')', 'mehmon create_order (user_id) ni chaqira olmaydi');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select public.t_ok((select count(*) from public.blocked_users) = 0, 'oddiy foydalanuvchi bloklanganlarni ko''rmaydi');
select public.t_denied('insert into public.blocked_users (user_id) values (''00000000-0000-0000-0000-00000000000a'')', 'oddiy foydalanuvchi blok qo''ya olmaydi');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.blocked_users (user_id, reason) values ('00000000-0000-0000-0000-00000000000b', 'test');
select public.t_ok((select count(*) from public.blocked_users) = 1, 'admin blok qo''yadi va ko''radi');
set role service_role;
select public.t_ok((select count(*) from public.create_order('Mijoz','+998900000002','0123456789ab',true,null,null,null,null,null,null)) = 1, 'blokdan tashqari buyurtma o''tadi');
do $$ begin
  perform * from public.create_order('Bloklangan','+998900000003','0123456789ab',true,null,null,null,null,null,'00000000-0000-0000-0000-00000000000b');
  raise exception 'FAIL: bloklangan foydalanuvchi buyurtma berdi';
exception when insufficient_privilege then raise notice 'PASS: bloklangan foydalanuvchi buyurtma bera olmaydi'; end $$;
delete from public.blocked_users;
select public.t_ok((select count(*) from public.create_order('Ochilgan','+998900000004','0123456789ab',true,null,null,null,null,null,'00000000-0000-0000-0000-00000000000b')) = 1, 'blok olingach buyurtma o''tadi');
select public.t_ok((select user_id from public.orders where phone='+998900000004') = '00000000-0000-0000-0000-00000000000b', 'buyurtma user_id ga bog''langan');
reset role;

-- 0006: yangi jadvallar
set role anon;
select public.t_denied('select * from public.telegram_bots', 'mehmon bot tokenini ko''ra olmaydi');
select public.t_denied('select * from public.order_messages', 'mehmon suhbatni ko''ra olmaydi');
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select public.t_denied('select * from public.telegram_bots', 'hatto admin ham tokenni brauzer kaliti bilan ko''ra olmaydi');
select public.t_denied('select * from public.telegram_subscribers', 'obunachilar faqat serverda');
select public.t_ok((select count(*) from public.order_messages) = 0, 'admin suhbatni ko''radi');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select public.t_ok((select count(*) from public.order_messages) = 0, 'oddiy foydalanuvchi suhbat ko''rmaydi');
select public.t_denied('insert into public.order_messages (order_id, sender, body) values (gen_random_uuid(), ''admin'', ''x'')', 'oddiy foydalanuvchi suhbatga yoza olmaydi');
select public.t_denied('select public.watch_order(''A'',''B'',gen_random_uuid(),1)', 'oddiy foydalanuvchi watch_order ni chaqira olmaydi');
set role service_role;
insert into public.telegram_bots (name, token, webhook_secret) values ('T','123456:abc','s');
insert into public.order_messages (order_id, sender, body) select id, 'customer', 'salom' from public.orders limit 1;
select public.t_ok((select count(*) from public.order_messages) = 1, 'server suhbatga yozadi');
select public.t_ok(public.watch_order('XX','YY',(select id from public.telegram_bots limit 1), 5) = false, 'noto''g''ri kod bilan kuzatib bo''lmaydi');
select public.t_ok(public.watch_order((select order_number from public.orders limit 1),'ZZ',(select id from public.telegram_bots limit 1), 5) = false, 'noto''g''ri kod 2');
reset role;

-- 0008: ogohlantirishlar, sharhlar, muddatli blok
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select public.t_denied('select * from public.user_notices', 'oddiy foydalanuvchi ogohlantirishlar jadvaliga kira olmaydi');
select public.t_denied('insert into public.user_notices (user_id, body) values (gen_random_uuid(), ''x'')', 'oddiy foydalanuvchi ogohlantirish yoza olmaydi');
set role anon;
select public.t_denied('select * from public.user_notices', 'anon ogohlantirishlarni ko''ra olmaydi');
select public.t_denied('insert into public.reviews (author_name, body, rating) values (''x'', ''y'', 5)', 'anon sharh yoza olmaydi');
set role service_role;
insert into public.reviews (author_name, body, rating, is_published) values ('Anon', 'Yaxshi', 5, false);
select public.t_ok((select count(*) from public.reviews where is_published) = 0, 'sharh tasdiqsiz nashr qilinmagan');
reset role;
set role anon;
select public.t_ok((select count(*) from public.reviews) = 0, 'anon tasdiqlanmagan sharhni ko''rmaydi');
reset role;

-- 0010: Bot Factory jadvallari faqat serverga ochiq
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select public.t_denied('select * from public.bf_bots', 'foydalanuvchi bf_bots ni ko''ra olmaydi (token_enc himoyada)');
select public.t_denied('insert into public.bf_payments (bot_id, user_id, plan_name, plan_days, amount) values (gen_random_uuid(), gen_random_uuid(), ''x'', 1, 1)', 'foydalanuvchi o''zi to''lovni yoza olmaydi');
select public.t_denied('update public.bf_bots set status = ''active''', 'foydalanuvchi botni o''zi faollashtira olmaydi');
select public.t_denied('select * from public.bf_notifications', 'foydalanuvchi bf_notifications ga kira olmaydi');
set role anon;
select public.t_denied('select * from public.bf_bots', 'anon bf_bots ni ko''ra olmaydi');
select public.t_denied('select * from public.bf_plans', 'anon bf_plans ga kira olmaydi');
set role service_role;
insert into public.bf_plans (name, price, days) values ('Oylik', 99000, 30);
select public.t_ok((select count(*) from public.bf_plans) = 1, 'server tarif yozadi');
reset role;

-- 0011: bot mazmuni
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select public.t_denied('select * from public.bf_items', 'foydalanuvchi bf_items ga to''g''ridan-to''g''ri kira olmaydi');
select public.t_denied('insert into public.bf_items (bot_id, kind, title) values (gen_random_uuid(), ''movie'', ''x'')', 'foydalanuvchi bf_items ga yoza olmaydi');
reset role;

-- 0012: bot obunachilari
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select public.t_denied('select * from public.bf_subscribers', 'foydalanuvchi obunachilar jadvaliga kira olmaydi');
set role anon;
select public.t_denied('select * from public.bf_subscribers', 'anon obunachilarni ko''ra olmaydi');
reset role;

-- 0013: admin qurilmalari
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select public.t_denied('select * from public.admin_devices', 'foydalanuvchi admin qurilmalarini ko''ra olmaydi');
reset role;

-- 0014: passkey
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select public.t_denied('select * from public.admin_passkeys', 'foydalanuvchi passkey jadvalini ko''ra olmaydi');
select public.t_denied('insert into public.admin_passkeys (id, admin_id, public_key) values (''abcdefgh1'', gen_random_uuid(), ''x'')', 'foydalanuvchi o''ziga passkey qo''sha olmaydi');
select public.t_denied('select * from public.webauthn_challenges', 'challenge jadvali yopiq');
reset role;

-- 0015: reklamalar
set role service_role;
insert into public.ads (title, placement, is_active) values ('Faol', 'home', true), ('O''chiq', 'home', false);
insert into public.ads (title, placement, is_active, ends_at) values ('Tugagan', 'top', true, now() - interval '1 day');
set role anon;
select public.t_ok((select count(*) from public.ads) = 1, 'anon faqat faol va muddati tugamagan reklamani ko''radi');
update public.ads set clicks = 999;
select public.t_ok((select count(*) from public.ads where clicks = 999) = 0, 'anon reklama hisobini o''zgartira olmaydi (RLS 0 qator)');
select public.t_denied('select public.ad_hit(gen_random_uuid(), ''click'')', 'anon ad_hit chaqira olmaydi');
select public.t_denied('insert into public.ads (title) values (''hack'')', 'anon reklama qo''sha olmaydi');
set role service_role;
select public.ad_hit((select id from public.ads where title = 'Faol'), 'view');
select public.t_ok((select views from public.ads where title = 'Faol') = 1, 'server ko''rishni sanaydi');
reset role;

-- 0016: yuz/ovoz izlari va tashrif hisoblagich
set role anon;
select public.t_denied('select * from public.admin_biometrics', 'anon yuz/ovoz izini ko''ra olmaydi');
select public.t_denied('insert into public.admin_biometrics (admin_id) values (gen_random_uuid())', 'anon yuz izi qo''sha olmaydi');
select public.t_ok((select views from public.visit_stats()) >= 0, 'anon umumiy tashrif sonini oladi');
select public.t_denied('insert into public.analytics_events (event, path) values (''visit'', ''/'')', 'anon hodisa yoza olmaydi');
set role authenticated;
select public.t_denied('select * from public.admin_biometrics', 'authenticated ham yuz izini ko''ra olmaydi');
reset role;
set role service_role;
insert into public.analytics_events (event, path) values ('visit', '/'), ('page_view', '/'), ('page_view', '/a');
select public.t_ok((select visitors from public.visit_stats()) = 1 and (select views from public.visit_stats()) >= 2, 'tashrif va ko''rishlar to''g''ri sanaladi');
reset role;

-- 0018: sevimlilar
set role anon;
select public.t_denied('select * from public.bf_favs', 'anon sevimlilarni ko''ra olmaydi');
select public.t_denied('insert into public.bf_favs (bot_id, chat_id, code) values (gen_random_uuid(), 1, ''x'')', 'anon sevimli qo''sha olmaydi');
set role authenticated;
select public.t_denied('select * from public.bf_favs', 'authenticated ham sevimlilarni ko''ra olmaydi');
reset role;

-- 0019: kino ko'rishlari statistikasi
set role anon;
select public.t_denied('select * from public.bf_views', 'anon ko''rishlarni ko''ra olmaydi');
select public.t_denied('select public.bf_movie_stats(gen_random_uuid())', 'anon statistika funksiyasini chaqira olmaydi');
select public.t_denied('select public.bf_cleanup()', 'anon jurnalni tozalay olmaydi');
set role authenticated;
select public.t_denied('select public.bf_movie_stats(gen_random_uuid())', 'authenticated ham statistika funksiyasini chaqira olmaydi');
reset role;
set role service_role;
select public.t_ok((select (public.bf_movie_stats(gen_random_uuid())->>'total')::int) = 0, 'service_role statistikani oladi');
reset role;

-- 0020: baholash, VIP, rejalashtirilgan xabarlar, atomik sozlama
set role anon;
select public.t_denied('select * from public.bf_votes', 'anon baholarni ko''ra olmaydi');
select public.t_denied('select * from public.bf_vip_list', 'anon VIP ro''yxatini ko''ra olmaydi');
select public.t_denied('select * from public.bf_sched', 'anon rejalarni ko''ra olmaydi');
select public.t_denied('select public.bf_cfg_patch(''bfc_x'', ''{}''::jsonb)', 'anon sozlamani o''zgartira olmaydi');
set role authenticated;
select public.t_denied('select public.bf_cfg_patch(''bfc_x'', ''{}''::jsonb)', 'authenticated sozlamani o''zgartira olmaydi');
select public.t_denied('select public.bf_movie_rating(gen_random_uuid(), ''1'')', 'authenticated baho funksiyasini chaqira olmaydi');
reset role;
set role service_role;
select public.bf_cfg_patch('bfc_t1', '{"a":1}'::jsonb);
select public.bf_cfg_patch('bfc_t1', '{"b":2}'::jsonb);
select public.t_ok((select (value->>'a')::int + (value->>'b')::int from public.site_settings where key = 'bfc_t1' and scope = 'published') = 3, 'sozlama atomik birlashadi (a va b saqlanadi)');
select public.t_ok((select (public.bf_movie_rating(gen_random_uuid(), '1')->>'up')::int) = 0, 'service_role bahoni oladi');
delete from public.site_settings where key = 'bfc_t1';
reset role;
