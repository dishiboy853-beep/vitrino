import type { Metadata } from "next";
import { MediaCenter } from "../center";

export const metadata: Metadata = { title: "Videolar" };

export default function VideosPage() {
  return <MediaCenter kind="video" />;
}
