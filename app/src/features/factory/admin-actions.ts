"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { sb } from "@/lib/supabase";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export async function setFactoryBotStatus(id: string, form: FormData) {
  await requireAdmin();
  const status = String(form.get("status") ?? "");
  if (!UUID.test(id) || !["active", "paused"].includes(status)) redirect("/admin/factory?err=Noto‘g‘ri so‘rov");
  const res = await sb(`/rest/v1/factory_bots?id=eq.${id}`, { service: true, method: "PATCH", body: JSON.stringify({ status, updated_at: new Date().toISOString() }) });
  if (!res.ok) redirect("/admin/factory?err=Holat saqlanmadi");
  await sb("/rest/v1/factory_bot_events", { service: true, method: "POST", body: JSON.stringify({ bot_id: id, event: status === "active" ? "admin_activated" : "admin_paused", detail: status === "active" ? "Admin to‘lovni tasdiqladi" : "Admin botni to‘xtatdi" }) });
  revalidatePath("/admin/factory");
  revalidatePath("/bot-factory");
  redirect(`/admin/factory?ok=${encodeURIComponent(status === "active" ? "Bot faollashtirildi." : "Bot to‘xtatildi.")}`);
}
