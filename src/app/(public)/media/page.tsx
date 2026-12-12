import type { Metadata } from "next";
import { MediaCenter } from "./center";

export const metadata: Metadata = { title: "Media", description: "VITRINO videolari, galereyalari va e’lonlari." };

export default function MediaPage() {
  return <MediaCenter />;
}
