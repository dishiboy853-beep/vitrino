import { notFound } from "next/navigation";
import { ResourceForm } from "@/components/admin/resource-form";
import { resources } from "@/config/resources";
import { requireAdmin } from "@/lib/auth";
import { list } from "@/lib/supabase";

export default async function EditPage({ params }: { params: Promise<{ resource: string; id: string }> }) {
  const { token } = await requireAdmin();
  const { resource: slug, id } = await params;
  if (!Object.hasOwn(resources, slug) || (id !== "new" && !/^[0-9a-f-]{36}$/i.test(id))) notFound();
  const res = resources[slug];
  const row = id === "new" ? null : (await list(`${res.table}?select=*&id=eq.${id}`, { token }))[0];
  if (id !== "new" && !row) notFound();
  const categories = slug === "projects" ? (await list<{ id: string; name: string }>("project_categories?select=id,name&order=sort_order", { token })).map((c) => [c.id, c.name] as [string, string]) : [];
  return (
    <div className="stack page" style={{ maxWidth: 760 }}>
      <h1 className="h2">{res.one}: {row ? "tahrirlash" : "yangi"}</h1>
      <ResourceForm key={id} slug={slug} resource={res} row={row} categories={categories} />
    </div>
  );
}
