-- Kino botga saytdan (qurilmadan) video yuklash uchun vaqtinchalik shaxsiy bucket.
-- Fayl Telegram'ga yuborilgach o'chiriladi. Bucketga faqat server (service_role) kiradi.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('movie-uploads', 'movie-uploads', false, 52428800,
    array['video/mp4','video/webm','video/quicktime','video/x-matroska','application/octet-stream'])
on conflict (id) do nothing;
