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
