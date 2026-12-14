# VITRINO BOT FACTORY

BOT FACTORY — mijoz o'z Telegram botini ulaydigan, bot vazifasini yozadigan va AI bilan suhbatga tayyorlaydigan modul.

## Ishlash tartibi

- Mijoz avval Google yoki Apple orqali VITRINO hisobiga kiradi.
- Mijoz Telegram'da `@BotFather` orqali bot ochib, tokenni VITRINO'ga kiritadi.
- Server tokenni Telegram `getMe` bilan tekshiradi va webhook ulaydi.
- Har bir yangi bot yaratilgan vaqtdan boshlab 24 soatlik sinov oladi.
- Sinov vaqtida bot AI javoblarini qaytaradi.
- Mijoz to'lov tekshiruvi so'rovini yuboradi. Admin to'lovni tashqarida tekshiradi va `/admin/factory` sahifasida botni qo'lda faollashtiradi.
- Sinov muddati tugasa va admin hali faollashtirmagan bo'lsa, bot vaqtincha javob bermaydi va VITRINO'ga yo'naltiradi.

## Bir martalik sozlash

1. Supabase SQL Editor'da `supabase/migrations/0008_bot_factory.sql` ni bajaring.
2. Hosting environment variables'ga `OPENAI_API_KEY` ni server secret sifatida qo'shing. `NEXT_PUBLIC_` bilan boshlamasin.
3. `NEXT_PUBLIC_SITE_URL` HTTPS domeningizga mos bo'lsin.
4. Hosting'da Redeploy qiling.
5. Admin → Tizim tekshiruvi bo'limida `factory_bots`, `factory_bot_events` va `OPENAI_API_KEY` tekshiruvlarini ko'ring.

## Xavfsizlik

- Bot tokeni faqat server tomonda, Supabase service-role orqali o'qiladi va saqlanadi.
- Factory jadvallariga `anon` va `authenticated` uchun to'g'ridan-to'g'ri ruxsat berilmagan.
- Webhook Telegram secret header bilan tekshiriladi.
- Mijoz botlari faqat o'zining `user_id` yozuvi orqali ko'rsatiladi.
- Yangi bot yaratish va botdan keladigan xabarlarga server rate limit qo'llanadi.
- AI kaliti faqat serverda turadi. Bot xabarlari javob yaratish uchun OpenAI API'ga yuboriladi.

## Hozirgi modul chegarasi

Bu versiya mijoz taqdim etgan Telegram bot tokeni bilan AI suhbat botini ishga tushiradi. Vizual drag-and-drop konstruktor, to'lov provayderi integratsiyasi va bir nechta tariflarni avtomatik hisoblash ushbu bosqichga kiritilmagan. To'lovni admin qo'lda tekshiradi va faollashtiradi.
