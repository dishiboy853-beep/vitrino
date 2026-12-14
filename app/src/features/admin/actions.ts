"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { resources } from "@/config/resources";
import { homeDefaults } from "@/config/site";
import { STATUSES, statusText } from "@/config/status";
import { requireAdmin } from "@/lib/auth";
import { notifyWatchers } from "@/lib/telegram";
import { parseResource } from "@/lib/resource-form";
import { SUPABASE_URL, sb } from "@/lib/supabase";

const isId = (id: string) => /^[0-9a-f-]{36}$/i.test(id);

export async function saveResource(slug: string, id: string, _: string[], form: FormData): Promise<string[]> {
  const { token } = await requireAdmin();
  const res = Object.hasOwn(resources, slug) ? resources[slug] : undefined;
  if (!res || (id !== "new" && !isId(id))) return ["Noto‘g‘ri so‘rov"];
  const { row, errors } = parseResource(res, form);
  if (errors.length) return errors;
  const response = await sb(`/rest/v1/${res.table}${id === "new" ? "" : `?id=eq.${id}`}`, {
    token, method: id === "new" ? "POST" : "PATCH", body: JSON.stringify(row), headers: { Prefer: "return=minimal" },
  });
  if (!response.ok) return [response.status === 409 ? "Bu slug yoki qiymat allaqachon mavjud." : "Saqlanmadi. Qiymatlarni tekshiring."];
  revalidatePath("/", "layout");
  redirect(`/admin/${slug}?saved=1`);
}

export async function deleteResource(slug: string, id: string) {
  const { token } = await requireAdmin();
  const res = Object.hasOwn(resources, slug) ? resources[slug] : undefined;
  if (!res || !isId(id)) return;
  const response = await sb(`/rest/v1/${res.table}?id=eq.${id}`, { token, method: "DELETE" });
  if (!response.ok) throw new Error("O‘chirilmadi");
  revalidatePath("/", "layout");
  redirect(`/admin/${slug}`);
}

// Brauzer faylni to'g'ridan-to'g'ri Storage'ga yuklaydi. Hajm va turni bucket cheklaydi.
export async function createUploadUrl(mime: string): Promise<{ upload: string; url: string } | null> {
  const { token } = await requireAdmin();
  const ext: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif", "video/mp4": "mp4", "video/webm": "webm", "audio/mpeg": "mp3", "audio/mp3": "mp3", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/ogg": "ogg", "audio/wav": "wav" };
  if (!ext[mime]) return null;
  const path = `${new Date().getFullYear()}/${crypto.randomUUID()}.${ext[mime]}`;
  const res = await sb(`/storage/v1/object/upload/sign/media/${path}`, { token, method: "POST", body: "{}" });
  if (!res.ok) return null;
  const { url } = (await res.json()) as { url: string };
  return { upload: `${SUPABASE_URL}/storage/v1${url}`, url: `${SUPABASE_URL}/storage/v1/object/public/media/${path}` };
}

export async function setOrderStatus(id: string, form: FormData) {
  await changeOrderStatus(id, String(form.get("status")));
}

// Admin paneldan ham, kanban doskadan ham shu funksiya ishlaydi.
export async function changeOrderStatus(id: string, status: string): Promise<boolean> {
  const { token } = await requireAdmin();
  if (!isId(id) || !(STATUSES as readonly string[]).includes(status)) return false;
  const res = await sb(`/rest/v1/orders?id=eq.${id}`, { token, method: "PATCH", body: JSON.stringify({ status }) });
  if (!res.ok) throw new Error("Holat o‘zgarmadi");
  await notifyWatchers(id, `📦 Buyurtma holati: ${statusText[status]}`);
  revalidatePath("/admin", "layout");
  return true;
}

export async function saveHome(form: FormData) {
  const { token } = await requireAdmin();
  const value = Object.fromEntries(Object.keys(homeDefaults).map((k) => [k, String(form.get(k) ?? "").trim().slice(0, 300)]));
  const res = await sb("/rest/v1/site_settings?on_conflict=key,scope", {
    token, method: "POST", headers: { Prefer: "resolution=merge-duplicates" }, body: JSON.stringify({ key: "home", scope: "published", value }),
  });
  if (!res.ok) throw new Error("Saqlanmadi");
  revalidatePath("/", "layout");
  redirect("/admin/design?saved=1");
}
