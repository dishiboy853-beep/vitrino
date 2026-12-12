# Google bilan kirish va domen ulash

## Google (Supabase)
1. console.cloud.google.com → yangi loyiha → APIs & Services → OAuth consent screen: External, app name VITRINO, "Publish app" (Production).
2. Credentials → Create credentials → OAuth client ID → Web application.
   Authorized redirect URI: `https://<loyiha-ref>.supabase.co/auth/v1/callback`
3. Client ID va Client secret ni Supabase → Authentication → Sign In / Providers → Google ga qo'ying, yoqing.
4. Supabase → Authentication → URL Configuration → Redirect URLs:
   `http://localhost:3000/auth/callback`, `https://vitrino-nine.vercel.app/auth/callback`, (domen) `https://domeningiz.uz/auth/callback`
5. "Allow new users to sign up" YONIQ bo'lsin (admin baribir `user_roles` jadvalidagi yagona admin).

## Apple
Apple Sign-In pullik Apple Developer Program (yiliga ~99 USD) talab qiladi. Sozlangach Vercelda `NEXT_PUBLIC_APPLE_LOGIN=1`.

## Domen
Vercel → Project → Settings → Domains → Add → domen. Vercel ko'rsatgan DNS yozuvlarini registrator panelida kiriting
(apex uchun A, www uchun CNAME). Keyin `NEXT_PUBLIC_SITE_URL`, Supabase Site URL va Redirect URLs ni yangilang, Redeploy.
