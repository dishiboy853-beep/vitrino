"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { C_ACCESS, C_REFRESH } from "@/lib/customer";
import { sb } from "@/lib/supabase";

export async function customerLogout() {
  const jar = await cookies();
  const token = jar.get(C_ACCESS)?.value;
  if (token) await sb("/auth/v1/logout", { method: "POST", token }).catch(() => null);
  jar.delete(C_ACCESS); jar.delete(C_REFRESH);
  redirect("/order");
}
