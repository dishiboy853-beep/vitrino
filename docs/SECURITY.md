# Xavfsizlik

## Bazada amalga oshirilgan va testlangan
- Barcha jadvallarda RLS; admin huquqi `user_roles` orqali.
- Bitta administrator (unique index); rolni foydalanuvchi o'ziga bera olmaydi.
- Mehmon buyurtma va mijoz ma'lumotlarini o'qiy olmaydi.
- Kuzatuv kodi faqat xesh holida saqlanadi.
- Admin o'zgarishlari audit logga yoziladi; logni paneldan o'chirib bo'lmaydi.

## Hali QILINMAGAN (keyingi bosqichlar)
- Login, parol tiklash, sessiya va /admin sahifa himoyasi.
- `check_rate_limit` ni login, buyurtma va kuzatuvga ulash.
- Fayl tarkibini serverda tekshirish, kirish tarixi, CSP sarlavhasi.

## Qoidalar
- Service role kaliti faqat serverda. U RLS ni chetlab o'tadi.
- `.env.local` Git'ga tushmaydi. Kalit oshkor bo'lsa, Supabase panelida darhol almashtiring.

Testlar Supabase'ning soddalashtirilgan lokal taqlidida o'tkazilgan; haqiqiy loyihada qayta tekshirish kerak.
