-- VITRINO: fayl saqlash. SVG va HTML ataylab ruxsat etilmagan (XSS xavfi).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('media', 'media', true, 52428800,
    array['image/jpeg','image/png','image/webp','image/avif','video/mp4','video/webm']),
  ('order-files', 'order-files', false, 10485760,
    array['image/jpeg','image/png','image/webp','application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'])
on conflict (id) do nothing;

create policy vitrino_admin_files on storage.objects for all to authenticated
  using (bucket_id in ('media','order-files') and (select public.is_admin()))
  with check (bucket_id in ('media','order-files') and (select public.is_admin()));
