-- Boshlang'ich ma'lumot. Narx va muddatlar ataylab bo'sh: ularni admin kiritadi.
insert into public.project_categories (name, slug, sort_order) values
  ('Mobil ilovalar', 'mobil-ilovalar', 1),
  ('Veb-saytlar', 'veb-saytlar', 2),
  ('Telegram botlar', 'telegram-botlar', 3),
  ('AI', 'ai', 4),
  ('Avtomatlashtirish', 'avtomatlashtirish', 5),
  ('Boshqa', 'boshqa', 6)
on conflict (slug) do nothing;

insert into public.services (title, slug, sort_order) values
  ('Android ilovalar', 'android-ilovalar', 1),
  ('iOS ilovalar', 'ios-ilovalar', 2),
  ('Veb-saytlar', 'veb-saytlar', 3),
  ('Internet do‘konlar', 'internet-dokonlar', 4),
  ('Telegram botlar', 'telegram-botlar', 5),
  ('AI chatbotlar', 'ai-chatbotlar', 6),
  ('AI integratsiyalar', 'ai-integratsiyalar', 7),
  ('CRM tizimlari', 'crm-tizimlari', 8),
  ('UI/UX dizayn', 'ui-ux-dizayn', 9),
  ('Brending', 'brending', 10),
  ('Motion design', 'motion-design', 11),
  ('Video montaj', 'video-montaj', 12),
  ('API integratsiya', 'api-integratsiya', 13),
  ('Avtomatlashtirish', 'avtomatlashtirish', 14),
  ('SEO', 'seo', 15),
  ('Hosting va texnik yordam', 'hosting-texnik-yordam', 16)
on conflict (slug) do nothing;
