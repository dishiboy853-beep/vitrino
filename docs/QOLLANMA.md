# VITRINO qo'llanma: ro'yxatdan o'tish, profil, Telegram bot

## 0. Avval bir marta: SQL (Supabase → SQL Editor)
`supabase/migrations/0005_customers.sql`, keyin `0006_features.sql` ni to'liq nusxalab Run bosing.
Keyin admin → **Tizim tekshiruvi** sahifasida hammasi ✅ bo'lishi kerak.

## 1. Mijoz ro'yxatdan o'tishi (Google)
1. Supabase → Authentication → Sign In / Providers → **Google** yoqilgan (Client ID/Secret Google Cloud'dan).
2. Authentication → URL Configuration:
   - Site URL: `https://vitrino-nine.vercel.app`
   - Redirect URLs: `https://vitrino-nine.vercel.app/auth/callback` va `http://localhost:3000/auth/callback`
3. Vercel → Settings → Environment Variables: `NEXT_PUBLIC_SITE_URL=https://vitrino-nine.vercel.app` → Redeploy.
4. Saytda "Buyurtma berish" yoki Hisob (👤) → "Google bilan kirish" → hisobni tanlang → `/account` ochiladi.
Admin alohida: faqat `npm run admin:create` orqali, ro'yxatdan o'tish bilan admin bo'lib bo'lmaydi.

## 2. Profil
`/account` — avatar, mijoz darajasi, buyurtmalar, holat bosqichlari, javoblar (chat), saqlanganlar.
Profil chiqmasa: `/account?auth=error&why=...` dagi kodni qarang (kod_yoq, cookie_yoq, token_..., redirect_uri_mismatch) yoki 0005 SQL ishga tushmagan.

## 3. Telegram bot qo'shish
1. Telegram → @BotFather → `/newbot` → nom va `...bot` bilan tugaydigan username → TOKEN beradi.
2. Tokenni hech kimga/chatga yubormang. Faqat admin panelga kiriting.
3. Admin → **Telegram botlar** → tokenni qo'ying → Qo'shish (sayt getMe + webhook o'zi o'rnatadi; `NEXT_PUBLIC_SITE_URL` https bo'lishi shart).
4. Botga `/id` yozing → chat ID chiqadi → "Admin chat ID" ga saqlang → **Test xabar**.
5. Mijoz buyruqlari: `/start /status RAQAM KOD /watch RAQAM KOD /stop`; admin: `/stats /new`.
Xato bo'lsa: Vercel redeploy qilinganini va 0006 SQL ishlaganini tekshiring.

## 4. Sayt musiqasi (admin → Sayt musiqasi)
1. Bir marta: `supabase/migrations/0007_music.sql` ni SQL Editor'da Run qiling.
2. Admin → **Sayt musiqasi** → MP3/M4A yuklang (yoki https havola) → "Musiqani yoqish" → Saqlash.
3. Sozlamalar: nom, ovoz, boshlanish rejimi (mijozning birinchi bosishida / faqat tugma), takrorlash, yumshoq kirish, pleyer joyi.
Brauzer ovozli avtoplayni taqiqlaydi, shuning uchun musiqa birinchi bosishda boshlanadi. Mijoz o'chirsa, eslab qolinadi.

---

## Yangi: sharhlar, foydalanuvchilarni boshqarish, 3D kristall (v11)

**Sharh:** ro'yhatdan o'tgan mijoz `/account` sahifasida "Sharh qoldiring ★" formasi orqali 1–5 yulduz va matn yozadi (har bir foydalanuvchi bitta sharh). Sharh admin tasdiqlamaguncha saytda ko'rinmaydi.

**Admin → Foydalanuvchilar:** filtr (hammasi / faol / bloklangan / buyurtmali / yangi), qidiruv, CSV eksport, "Barchasini blokdan chiqarish", muddatli bloklash (1/7/30 kun yoki doimiy), `Profil` sahifasi: ogohlantirish yuborish (mijoz hisobida ko'rinadi), sharhni tasdiqlash/yashirish/o'chirish, buyurtmalar ro'yxati, hisobni o'chirish (email yozib tasdiqlanadi).
SQL: `supabase/migrations/0009_users_reviews.sql` ni Supabase SQL Editor'da ishga tushiring.

**3D kristall (bosh sahifa):** sichqoncha/barmoq bilan buring, bosing — puls, ikki marta bosing — transformatsiya (3-sidan easter egg). Sifatni majburlash: `?gl=high|medium|low`. Web/Mobil/Bot/AI yozuvlari orbita bilan birga aylanadi. WebGL yo'q yoki "kamroq harakat" yoqilgan bo'lsa yengil variant ko'rinadi.
Kerak: `npm install three && npm install -D @types/three`
