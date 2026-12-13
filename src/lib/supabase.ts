// Supabase REST/Auth/Storage uchun kichik server mijozi (qo'shimcha paketsiz).
export const SUPABASE_URL = (process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").replace(/\/+$/, "");
const PUBLIC_KEY = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
export const isConfigured = () => Boolean(SUPABASE_URL && PUBLIC_KEY);

export type Row = Record<string, unknown> & { id: string };
type Auth = { token?: string; service?: boolean; revalidate?: number };

export async function sb(path: string, init: RequestInit & Auth = {}): Promise<Response> {
  const { token, service, headers, revalidate, ...rest } = init;
  const key = service ? (process.env.SUPABASE_SERVICE_ROLE_KEY ?? "") : PUBLIC_KEY;
  const h: Record<string, string> = { apikey: key, ...(headers as Record<string, string>) };
  if (token) h.Authorization = `Bearer ${token}`;
  else if (key.startsWith("eyJ")) h.Authorization = `Bearer ${key}`;
  if (typeof rest.body === "string") h["Content-Type"] = "application/json";
  // revalidate: faqat ommaviy (shaxsiy bo'lmagan) o'qishlar uchun — sayt tezroq ochiladi.
  const cacheOpt = revalidate && !token && !service && !rest.method ? { next: { revalidate } } : { cache: "no-store" as const };
  return fetch(`${SUPABASE_URL}${path}`, { ...rest, headers: h, ...cacheOpt });
}

// Ommaviy sahifalar: xato bo'lsa bo'sh ro'yxat (sahifa yiqilmaydi, xato logga yoziladi).
export async function list<T = Row>(query: string, auth: Auth = {}): Promise<T[]> {
  if (!isConfigured()) return [];
  try {
    const res = await sb(`/rest/v1/${query}`, auth);
    if (res.ok) return (await res.json()) as T[];
    console.error(`Supabase ${res.status}: ${query.split("?")[0]}`);
  } catch {
    console.error("Supabase bilan aloqa yo'q");
  }
  return [];
}

export async function count(query: string, auth: Auth = {}): Promise<number> {
  if (!isConfigured()) return 0;
  const res = await sb(`/rest/v1/${query}`, { ...auth, method: "HEAD", headers: { Prefer: "count=exact" } });
  return Number(res.headers.get("content-range")?.split("/")[1] ?? 0) || 0;
}
