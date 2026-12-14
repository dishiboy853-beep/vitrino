# VITRINO — Digital Studio

## Holat
| Bosqich | Mazmuni | Holat |
|---|---|---|
| 1 | Poydevor, baza, RLS, admin yaratish skripti | Yozildi. Baza va skript testlangan; Next.js build qilinmagan |
| 2 | Supabase ulanishi, admin login, himoyalangan /admin | Qilinmagan |
| 3 | Xizmatlar va loyihalar (admin CRUD + ommaviy sahifalar) | Qilinmagan |
| 4 | Buyurtma, kuzatuv, fayllar, Telegram, CRM | Qilinmagan |
| 5 | Media, blog, yangiliklar, qo'llanmalar | Qilinmagan |
| 6 | Dashboard, analytics, moliya, vazifalar, dizayn, SEO | Qilinmagan |
| 7 | Backup, Playwright testlari, deploy | Qilinmagan |

Boshlash: [docs/INSTALLATION.md](docs/INSTALLATION.md) · Baza: [docs/DATABASE.md](docs/DATABASE.md) · Xavfsizlik: [docs/SECURITY.md](docs/SECURITY.md)

## Arxitektura
- `src/app` — Next.js App Router: `(public)` ommaviy sayt, `admin` boshqaruv paneli.
- `src/features/<modul>` — har bir modulning server amallari va so'rovlari (2-bosqichdan).
- `src/components` — qayta ishlatiladigan interfeys.
- `src/lib` — Supabase mijozlari, validatsiya, xavfsizlik (2-bosqichdan).
- `supabase` — migratsiyalar, seed, testlar.

Ruxsat uch qatlamda tekshiriladi: sahifa himoyasi, server amali, bazadagi RLS.
