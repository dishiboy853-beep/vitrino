// Birinchi (va yagona) administratorni yaratadi. Faqat o'z kompyuteringizda ishga tushiring.
// Ishga tushirish: npm run admin:create
import { pathToFileURL } from "node:url";

const MIN_PASSWORD = 12;

export async function createAdmin(env, fetchImpl = fetch) {
  const url = env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/+$/, "");
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  const email = env.ADMIN_EMAIL?.trim();
  const password = env.ADMIN_PASSWORD;

  const missing = Object.entries({
    NEXT_PUBLIC_SUPABASE_URL: url,
    SUPABASE_SERVICE_ROLE_KEY: key,
    ADMIN_EMAIL: email,
    ADMIN_PASSWORD: password,
  }).filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) throw new Error(`.env.local da yetishmayapti: ${missing.join(", ")}`);
  if (password.length < MIN_PASSWORD) throw new Error(`Parol kamida ${MIN_PASSWORD} belgi bo'lsin.`);

  const headers = { apikey: key, "Content-Type": "application/json" };
  // Eski (JWT) kalit Authorization sarlavhasini ham talab qiladi, yangi sb_secret_ kaliti esa yo'q.
  if (key.startsWith("eyJ")) headers.Authorization = `Bearer ${key}`;

  const call = async (path, init = {}) => {
    const res = await fetchImpl(`${url}${path}`, { ...init, headers });
    const text = await res.text();
    // Javob matnini chiqarmaymiz: unda maxfiy ma'lumot bo'lishi mumkin.
    if (!res.ok) throw new Error(`Supabase so'rovi rad etildi (${res.status}): ${path.split("?")[0]}`);
    return text ? JSON.parse(text) : null;
  };

  const admins = await call("/rest/v1/user_roles?role=eq.admin&select=user_id");
  if (admins.length > 0) throw new Error("Administrator allaqachon mavjud. Skript bloklandi.");

  const user = await call("/auth/v1/admin/users", {
    method: "POST",
    body: JSON.stringify({ email, password, email_confirm: true }),
  });
  try {
    await call("/rest/v1/user_roles", {
      method: "POST",
      body: JSON.stringify({ user_id: user.id, role: "admin" }),
    });
  } catch (error) {
    // Rol berilmasa, yarim yaratilgan foydalanuvchini qoldirmaymiz.
    await call(`/auth/v1/admin/users/${user.id}`, { method: "DELETE" });
    throw error;
  }
  return user.id;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    await createAdmin(process.env);
    console.log("Administrator yaratildi. Endi .env.local dan ADMIN_PASSWORD qatorini o'chiring.");
  } catch (error) {
    console.error(`Xato: ${error.message}`);
    process.exit(1);
  }
}
