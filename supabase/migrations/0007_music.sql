-- VITRINO: sayt musiqasi uchun audio formatlarni 'media' bucket'ida ruxsat etish.
update storage.buckets
set allowed_mime_types = array['image/jpeg','image/png','image/webp','image/avif','video/mp4','video/webm',
  'audio/mpeg','audio/mp4','audio/ogg','audio/wav','audio/x-m4a']
where id = 'media';
