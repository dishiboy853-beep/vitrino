import type { MetadataRoute } from "next";
import { list } from "@/lib/supabase";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const projects = await list<{ id: string; slug: string }>(`projects?select=id,slug&status=neq.draft&published_at=lte.${new Date().toISOString()}`);
  return ["", "/projects", "/services", "/media", "/blog", "/news", "/guides", "/about", "/contact", "/order", ...projects.map((p) => `/projects/${p.slug}`)].map((path) => ({ url: base + path }));
}
