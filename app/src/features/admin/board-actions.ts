"use server";
import { changeOrderStatus } from "./actions";

export async function moveOrder(id: string, status: string): Promise<boolean> {
  return changeOrderStatus(id, status);
}
