import type { Metadata } from "next";
import { TrackForm } from "@/components/forms/order-forms";

export const metadata: Metadata = { title: "Buyurtmani tekshirish", robots: { index: false } };

export default function TrackPage() {
  return <section className="section stack" style={{ maxWidth: 520, marginInline: "auto" }}><h1 className="h2">Buyurtmani tekshirish</h1><TrackForm /></section>;
}
