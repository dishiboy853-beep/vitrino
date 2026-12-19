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

---

## Bot Factory (mijozlar uchun o'z Telegram botlari) — v13

- Mijoz: `/my-bots` → **+ Yangi bot** (5 bosqich: nom, tur, tavsif, BotFather tokeni, tasdiq). Token Telegram `getMe` bilan tekshiriladi va AES-256-GCM bilan shifrlanib saqlanadi.
- Admin: `/admin/bot-orders` (yoki Telegram botlar sahifasidagi havola) → botni **Tasdiqlash** = 24 soatlik sinov boshlanadi va haqiqiy Telegram webhook ulanadi.
- Sinov tugasa bot avtomatik to'xtaydi (webhook o'chadi). Mijoz tarif tanlab chek yuklaydi, admin tasdiqlasa bot tarif muddatiga faollashadi.
- Admin: tariflar (CRUD), sinov soati, bot limiti, to'lov rekvizitlari, sinovni uzaytirish, bot to'xtatish/ishga tushirish/o'chirish, daromad va "sinovdan to'lovga" ko'rsatkichi.
- Himoya: har bir bot o'z maxfiy kaliti bilan webhook qiladi; bir Telegram bot faqat bir marta sinov oladi (o'chirilsa ham); jadvallar RLS bilan yopiq; mijoz botni o'zi faollashtira olmaydi.
- Kerak: Supabase'da `0010_botstudio.sql`. Ixtiyoriy: Vercel env `BF_ENCRYPTION_KEY` (uzun tasodifiy matn). Hozircha bot: /start salomlashuv va avtomatik javob bilan ishlaydi.

### Bot mazmuni (v14): kino bot, Mini App bot, tugmalar
- Bot turlari: **Kino bot**, **Mini App bot**, savdo/do'kon va boshqalar. `/my-bots/<bot>` sahifasida **Bot mazmuni va sozlash** bo'limi bor — sinov paytida ham, tasdiqdan oldin ham sozlash mumkin.
- **Kino bot:** kino kanalingizga joylang → botni o'sha kanalga administrator qiling → post havolasini (`https://t.me/kanal/12`) kino bilan birga qo'shing. Foydalanuvchi kod yoki nom yozsa, bot kinoni nusxalab yuboradi. `/list` — ro'yxat.
- **Mini App bot:** katalog (nom, narx, rasm, tavsif) va sarlavha/aloqa havolasi sozlanadi. Chat pastidagi «Ochish» tugmasi va /start dagi tugma ilovani Telegram ichida ochadi (`/tg/<bot-id>`).
- **Menyu tugmalari:** istalgan bot uchun 20 tagacha tugma — bosilganda siz yozgan javob yuboriladi.
- SQL: `0011_botstudio_content.sql`.

### v15: yangi funksiyalar
**Mijoz uchun (5):** 1) bot statistikasi (24 soat / 7 kun / jami xabar, obunachilar), 2) obunachilarga ommaviy xabar (soatiga 3 marta, 300 tagacha), 3) obunachilar CSV, 4) to'lovlar tarixi va 5) faoliyat tarixi + yutuq nishonlari + profil to'laligi; bot havolasi (t.me) ko'rsatiladi. Profil sahifasi yangilandi: bo'limlar menyusi, botlar, to'lovlar, faoliyat.
**Admin uchun (5):** 1) botlarni qidirish/filtr, 2) bot egalariga e'lon (guruh bo'yicha), 3) xato va ogohlantirishlar jurnali, 4) oylik daromad grafigi + to'lovlar CSV, 5) sovg'a/kompensatsiya kunlar berish.
SQL: `0012_botstudio_subs.sql`.

### v16
- Kino bot: egasi botga `/owner KOD` yozib ulanadi, keyin videoni (sarlavha: `kod | nom | tavsif`) botning o'ziga yuboradi — kino botda saqlanadi. Majburiy obuna kanali (`@kanal`, bot kanalda admin bo'lishi kerak). Kino ko'rishlari statistikasi.
- Mini App: tayyor shablonlar (Do'kon / Restoran / Xizmatlar), barcha botlarda «⚡ VITRINO.UZ» belgisi.
- Admin: `/admin/devices` — ulangan qurilmalar (login paytida yoziladi) va "hamma qurilmadan chiqish". SQL: 0012, 0013.

### Face ID / Touch ID bilan admin kirishi (passkey)
`/admin/devices` → "Shu qurilmaga Face ID / Touch ID qo'shish". Keyin `/admin/login` da "🔐 Face ID / Touch ID bilan kirish" tugmasi. Rasm saqlanmaydi — qurilma yuzni o'zi tekshiradi (WebAuthn), biometrik tasdiq majburiy. Kerak: `npm install @simplewebauthn/server@13 @simplewebauthn/browser@13`, SQL `0014_admin_passkeys.sql`. Domen o'zgarsa (masalan vitrino.uz), passkey'larni qayta qo'shish kerak.

### Reklama bannerlari
Admin → `/admin/banners` (bosh sahifadagi havola) → **+ Qo'shish**: joylashuv (eng tepa chiziq / bosh sahifa / loyiha-xizmat sahifalari / barcha sahifalar pasti), rasm (1200×300), matn, havola (https), boshlanish-tugash vaqti, "Yoqilgan". Ko'rishlar va bosishlar haqiqiy sanaladi (ro'yxat pastidagi statistika). SQL: `0015_ads.sql`.

## Kino bot: 2 rejim
- **Menyu tugmalari rejimi**: botda "🎬 Kinolar ro‘yxati", "ℹ️ Qanday ishlaydi" va egasi qo‘shgan tugmalar; foydalanuvchi kino kodini yozadi.
- **Mini App rejimi**: bot menyusidagi tugma Mini App'ni ochadi (`/tg/<bot-id>`), qidiruv + kinolar ro‘yxati, "▶ Ko‘rish" tugmasi botga `/start k<kod>` yuboradi.
- Ikkala rejimda ham majburiy obuna (kanalga a‘zolik) tekshiriladi; bot kanalda admin bo‘lishi shart.
- Watermark: "⚡ VITRINO.UZ orqali yaratilgan". Rejim: Mening botlarim → bot → Kino bo‘limi.

## Admin: yuz → barmoq izi → ovoz
Admin → Ulangan qurilmalar → "Yuz va ovoz bilan qo‘shimcha himoya": yuzni (kamera, boshni burish — jonlilik) va ovozni (10 s × 2) saqlang. Keyin kirishda: 1) yuz, 2) Face ID/Touch ID, 3) ovoz. Faqat raqamli iz shifrlab saqlanadi. Parol bilan kirish zaxira.

## Tashrif hisoblagich
Sayt pastida: "Tashrif buyuruvchilar" (yangi mehmonlar, 0 dan haqiqiy) va "Sahifa ko‘rishlar" (bazadagi barcha eski ko‘rishlar bilan).

## Bot egasiga bildirishnomalar
Har qanday bot turida: botga `/owner KOD` yozing. Keyin yangi obunachilar va foydalanuvchi xabarlari sizga Telegramda keladi; xabarga **reply** qilsangiz, javob foydalanuvchiga ketadi. `/stats` — obunachilar soni.

## Kino bot: kanal tasdig'i va qurilmadan yuklash
1. Kino kanali (ochiq) yarating, botni **administrator** qiling, kanal nomini yozib «Tekshirish» ni bosing. Bot admin bo'lsa, kino joylash ochiladi.
2. Qurilmadan video: ≤ 50 MB (Telegram cheklovi). Video Telegram kanalga joylanadi va bot uni shu yerdan yuboradi.
3. Katta kinolar: botga `/owner KOD` yozib, videoni Telegram orqali botga yuboring (2 GB gacha).
4. Hozircha faqat kino bot yaratiladi. Boshqa turlarni yoqish: Vercel → `BF_KINDS=movie,miniapp,sales`.

## Kino bot: hammasi botning o'zidan (Egasi paneli)
Botga `/owner KOD` yozing, so'ng `/start` → «🛠 Egasi paneli».
- 📺 Kanalni ulash: @kanal yozasiz, bot admin ekanini tekshiradi.
- ➕ Kino qo'shish: video → nom → kod (yoki avtomatik) → tavsif. Tez usul: videoga «kod | nom | tavsif» sarlavha.
- 📋 Kinolarim, /del KOD, 📊 Statistika, 📢 Xabar yuborish, ❌ Bekor qilish.

## Bot egasi: Telegram ID saytdan
Mening botlarim → bot → «Bot egasi — Telegram ID» ga o'z ID raqamingizni yozing (ID: botga `/id` yozing yoki @userinfobot). `/owner KOD` endi shart emas (zaxira sifatida ishlaydi).

## 5. Kino bot: baholash, premium va rejalashtirilgan xabar
Avval SQL `0020_movie_pro.sql` ni Supabase'da Run qiling.
- **👍/👎**: har kino ostida tugmalar; bosganda bot umumiy bahoni ko'rsatadi.
- **💎 Premium** (egasi paneli): `/premium KOD` — kinoni pullik qiladi (qayta yozsangiz ochiladi). `/vip ID KUN` — foydalanuvchiga VIP (1–365 kun), `/unvip ID`. To'lovni (Click/Payme/naqd) o'zingiz qabul qilasiz.
- **⏰ Rejalash** (faqat asosiy ega): matn → vaqt (`18:30` yoki `25.12 09:00`, Toshkent). Xabar bot faol bo'lganda yoki kunlik tekshiruvda (04:00 UTC) ketadi. Kunlik tekshiruv uchun Vercel'da `CRON_SECRET` (tasodifiy uzun matn) qo'ying.
