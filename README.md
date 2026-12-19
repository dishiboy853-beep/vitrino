# VITRINO — Digital Studio

Premium IT-studiya platformasi: ommaviy sayt, media markaz, xizmatlar, loyihalar, buyurtmalar, CRM, xavfsiz admin panel va **Bot Factory** (mijozlar o'z Telegram kino botini yaratadi).

**Stek:** Next.js 16 (App Router, TypeScript strict), Supabase (Postgres/Auth/Storage, `fetch` orqali), oddiy CSS, Vercel.

## Holat
| Modul | Holat |
|---|---|
| Sayt, xizmatlar, loyihalar, media, buyurtma/kuzatuv, CRM, admin | Tayyor |
| Mijoz kirishi (Google, to'g'ridan-to'g'ri OAuth) | Tayyor |
| Admin xavfsizligi: parol, passkey, yuz (face-api), ovoz, qurilmalar, audit | Tayyor |
| Bot Factory: Kino bot (menyu / Mini App), majburiy obuna, egasi paneli botning o'zida | Tayyor |
| Kino pro: seriyalar, sevimlilar, baholash 👍/👎, premium/VIP, rejalashtirilgan xabar | Tayyor |
| Tashrif hisoblagich, reklama bannerlari | Tayyor |

Haqiqiy qurilmada (Telegram webhook, passkey/yuz/ovoz, fayl yuklash) qo'lda sinash kerak — avtomatik testlar mock bilan.

## Tuzilma
- `src/app` — sahifalar: `(public)`, `admin`, `tg/[id]` (Mini App), `api/bf/[id]` (bot webhook), `api/cron/bf` (kunlik reja).
- `src/features` — server amallari (`botstudio`, ...). `src/lib` — `bf.ts` (Bot Factory), `telegram.ts`, `bio.ts`, `supabase.ts`.
- `supabase/migrations` — `0001…0020` ketma-ket Run qilinadi. `supabase/tests` — RLS testlari.
- `docs/` — QOLLANMA, SECURITY, DATABASE, INSTALLATION.

## Muhim env o'zgaruvchilar (Vercel)
`NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (faqat server), `GOOGLE_CLIENT_ID/SECRET`, **`BF_ENCRYPTION_KEY`** (bot tokenlarini shifrlash, 32+ belgi), `BF_KINDS` (default `movie`), `CRON_SECRET` (rejalashtirilgan xabarlar uchun). Sirlar Git'ga tushmaydi.

## Xavfsizlik
RLS hamma maxfiy jadvalda; service-role faqat serverda; admin roli har so'rovda serverda tekshiriladi; admin ro'yxatdan o'tish orqali yaratilmaydi; rate limit, yuklash tekshiruvi, audit jurnal. Batafsil: `docs/SECURITY.md`.

## Ishga tushirish
`docs/INSTALLATION.md`. Lokal: `npm install && npm run dev`; build: `npm run build`.
