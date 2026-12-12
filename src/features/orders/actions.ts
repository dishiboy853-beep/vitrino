"use server";
import { allow, clientIp } from "@/lib/auth";
import { getCustomer } from "@/lib/customer";
import { isConfigured, sb } from "@/lib/supabase";
import { parseOrder, sniffFile } from "@/lib/validate";

export type OrderState = { errors?: Record<string, string>; message?: string; number?: string; code?: string; warning?: string };

export async function submitOrder(_: OrderState, form: FormData): Promise<OrderState> {
  if (form.get("website")) return { message: "So‘rov rad etildi." }; // botlar uchun yashirin maydon
  const customer = await getCustomer();
  if (!customer) return { message: "Buyurtma berish uchun Google yoki Apple hisobingiz bilan kiring." };
  if (customer.blocked) return { message: "Hisobingiz bloklangan. Buyurtma berish mumkin emas." };
  const { data, errors } = parseOrder(form);
  if (!data) return { errors };

  const file = form.get("file");
  let upload: { bytes: Uint8Array; mime: string; ext: string; name: string } | null = null;
  if (file instanceof File && file.size > 0) {
    if (file.size > 5 * 1024 * 1024) return { errors: { file: "Fayl 5 MB dan oshmasin." } };
    const bytes = new Uint8Array(await file.arrayBuffer());
    const type = sniffFile(bytes);
    if (!type) return { errors: { file: "Faqat PDF, PNG, JPG yoki WEBP." } };
    upload = { bytes, ...type, name: file.name.slice(0, 150) };
  }

  if (!isConfigured()) return { message: "Buyurtma qabul qilish hali sozlanmagan." };
  if (!(await allow(`order:${await clientIp()}`, 5, 3600))) return { message: "Juda ko‘p urinish. Keyinroq qayta urinib ko‘ring." };

  const res = await sb("/rest/v1/rpc/create_order", { service: true, method: "POST", body: JSON.stringify({ ...data, p_user_id: customer.id }) });
  if (!res.ok) return { message: "Buyurtma saqlanmadi. Qayta urinib ko‘ring." };
  const [order] = (await res.json()) as { order_id: string; order_number: string; tracking_code: string }[];

  let warning: string | undefined;
  if (upload) {
    const path = `${order.order_id}/${crypto.randomUUID()}.${upload.ext}`;
    const put = await sb(`/storage/v1/object/order-files/${path}`, { service: true, method: "POST", headers: { "Content-Type": upload.mime }, body: upload.bytes as BodyInit });
    const saved = put.ok && (await sb("/rest/v1/order_files", { service: true, method: "POST", body: JSON.stringify({ order_id: order.order_id, storage_path: path, file_name: upload.name, mime_type: upload.mime, size_bytes: upload.bytes.length }) })).ok;
    if (!saved) warning = "Buyurtma qabul qilindi, lekin fayl yuklanmadi.";
  }

  const bot = process.env.TELEGRAM_BOT_TOKEN, chat = process.env.TELEGRAM_ADMIN_CHAT_ID;
  if (bot && chat) {
    // Telegram ishlamasa ham buyurtma yo'qolmaydi.
    await fetch(`https://api.telegram.org/bot${bot}/sendMessage`, {
      method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(5000),
      body: JSON.stringify({ chat_id: chat, text: `🆕 Yangi buyurtma ${order.order_number}\n${data.p_name}, ${data.p_phone}\n${data.p_description.slice(0, 500)}` }),
    }).catch(() => console.error("Telegram xabari yuborilmadi"));
  }
  return { number: order.order_number, code: order.tracking_code, warning };
}

export type TrackState = { message?: string; status?: string; number?: string; updated?: string };

export async function trackOrder(_: TrackState, form: FormData): Promise<TrackState> {
  if (!isConfigured()) return { message: "Kuzatuv hali sozlanmagan." };
  if (!(await allow(`track:${await clientIp()}`, 10, 900))) return { message: "Urinishlar ko‘p. Keyinroq qayta urinib ko‘ring." };
  const res = await sb("/rest/v1/rpc/track_order", { service: true, method: "POST", body: JSON.stringify({ p_number: String(form.get("number")), p_code: String(form.get("code")) }) });
  const rows = res.ok ? ((await res.json()) as { order_number: string; status: string; updated_at: string }[]) : [];
  if (!rows[0]) return { message: "Buyurtma topilmadi. Raqam va kodni tekshiring." };
  return { number: rows[0].order_number, status: rows[0].status, updated: rows[0].updated_at };
}
