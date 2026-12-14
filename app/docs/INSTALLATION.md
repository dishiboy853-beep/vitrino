# O'rnatish (macOS, VS Code terminali)

## 1. Mavjud papkani tekshirish
Papkada nima borligini ko'rsatadi (hech narsani o'zgartirmaydi):
```bash
ls -la ~/Desktop/VITRINO
```
"No such file or directory" chiqsa, papka u joyda emas. Agar papka **bo'sh bo'lmasa**, arxivni uning
ustiga ochmang: avval ro'yxatni yuboring.

## 2. Arxivni ochish
Zip faylni Downloads'dan Desktop'ga yangi papka qilib ochadi (`-n` mavjud faylni ustidan yozmaydi):
```bash
unzip -n ~/Downloads/vitrino-1-bosqich.zip -d ~/Desktop
```
Loyiha papkasiga o'tadi:
```bash
cd ~/Desktop/VITRINO
```

## 3. Node.js versiyasi
22.6 yoki undan yuqori bo'lishi kerak:
```bash
node -v
```

## 4. Paketlar
`package.json` dagi paketlarni o'rnatadi va `package-lock.json` yaratadi:
```bash
npm install
```

## 5. Tekshiruvlar
Admin skripti testlari:
```bash
npm test
```
TypeScript tekshiruvi:
```bash
npm run typecheck
```
Kod sifati:
```bash
npm run lint
```
Ishlab chiqarish build'i:
```bash
npm run build
```
Lokal serverni ishga tushiradi (http://localhost:3000, to'xtatish: Ctrl+C):
```bash
npm run dev
```

## 6. Supabase
1. supabase.com da yangi loyiha yarating.
2. SQL Editor'da tartib bilan bajaring: `0001_schema.sql`, `0002_security.sql`, `0003_storage.sql`, `seed.sql`.
   Migratsiyalar faqat bir marta, **bo'sh** loyihada bajariladi.
3. Authentication sozlamalarida yangi foydalanuvchi ro'yxatdan o'tishini (sign up) **o'chiring**.

Namuna faylidan maxfiy sozlamalar faylini yaratadi (`-n` mavjudini saqlaydi):
```bash
cp -n .env.example .env.local
```
Faylni VS Code'da ochadi:
```bash
code .env.local
```
Supabase URL, publishable key, service role (secret) key, `ADMIN_EMAIL` va kamida 12 belgili
`ADMIN_PASSWORD` ni o'zingiz yozing.

## 7. Birinchi administrator
Administratorni yaratadi va rol beradi; ikkinchi marta ishlamaydi:
```bash
npm run admin:create
```
Keyin `.env.local` dan `ADMIN_PASSWORD` qatorini o'chiring. Parolni almashtirish sahifasi 2-bosqichda
qo'shiladi; unga qadar kuchli, boshqa joyda ishlatilmagan parol tanlang.

## Ixtiyoriy: baza testlari
Lokal PostgreSQL o'rnatilgan bo'lsa (`pg_config` ishlasa), vaqtinchalik bazada RLS ni sinaydi:
```bash
npm run test:db
```


## 8. BOT FACTORY (ixtiyoriy modul)

1. `supabase/migrations/0008_bot_factory.sql` faylini Supabase → SQL Editor'da bir marta ishga tushiring.
2. Vercel → Settings → Environment Variables bo‘limiga `OPENAI_API_KEY` qo‘shing (server secret, `NEXT_PUBLIC_` qo‘shmang). Ixtiyoriy `OPENAI_MODEL` qiymati standart holatda `gpt-4o-mini`.
3. `NEXT_PUBLIC_SITE_URL` production HTTPS domeningiz bo‘lishi va Vercel'da Redeploy qilinishi kerak.
4. Mijoz `/bot-factory` sahifasida Google/Apple bilan kiradi, @BotFather tokenini va bot vazifasini kiritadi. Har bir bot uchun 24 soatlik sinov avtomatik boshlanadi.
5. Sinovdan keyin mijoz to‘lov tekshiruvi so‘rovini yuboradi. Admin `/admin/factory` sahifasida to‘lovni alohida tekshiradi va faqat shundan keyin botni faollashtiradi.

**Muhim:** Telegram bot tokeni @BotFather'dan mijoz tomonidan olinadi. Token serverdagi `factory_bots` jadvalida service-role orqali saqlanadi; brauzerga qaytarilmaydi. AI javoblari `OPENAI_API_KEY` mavjud bo‘lgandagina ishlaydi.
