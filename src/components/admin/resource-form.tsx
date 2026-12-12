"use client";
import { startTransition, useActionState } from "react";
import type { Field, Resource } from "@/config/resources";
import { deleteResource, saveResource } from "@/features/admin/actions";
import { Uploader } from "./uploader";

// timestamptz -> Toshkent vaqtidagi datetime-local qiymati
const local = (v: unknown) => (v ? new Date(new Date(String(v)).getTime() + 5 * 3600_000).toISOString().slice(0, 16) : "");

function Control({ field, value, isNew, categories }: { field: Field; value: unknown; isNew: boolean; categories: [string, string][] }) {
  const text = Array.isArray(value) ? value.join(field.type === "gallery" ? "\n" : ", ") : value === null || value === undefined ? "" : String(value);
  const { name, type, required } = field;
  if (type === "image" || type === "video" || type === "gallery") return <Uploader name={name} kind={type} initial={text} />;
  if (type === "textarea") return <textarea name={name} defaultValue={text} required={required} />;
  if (type === "select" || type === "category") {
    const options = type === "category" ? [["", "Tanlanmagan"], ...categories] : field.options!;
    return <select name={name} defaultValue={text || options[0][0]}>{options.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</select>;
  }
  if (type === "bool") return <input type="checkbox" name={name} defaultChecked={isNew ? name === "is_visible" : value === true} style={{ width: 22, height: 22 }} />;
  if (type === "date") return <input type="date" name={name} defaultValue={text.slice(0, 10)} />;
  if (type === "datetime") return <input type="datetime-local" name={name} defaultValue={local(value)} />;
  const shown = type === "youtube" && text ? `https://youtu.be/${text}` : text;
  return <input name={name} type={type === "number" ? "number" : "text"} step="any" defaultValue={shown} required={required} />;
}

export function ResourceForm({ slug, resource, row, categories }: { slug: string; resource: Resource; row: Record<string, unknown> | null; categories: [string, string][] }) {
  const id = row ? String(row.id) : "new";
  const [errors, action, pending] = useActionState(saveResource.bind(null, slug, id), [] as string[]);
  return (
    <>
      <form className="card stack" onSubmit={(e) => { e.preventDefault(); const data = new FormData(e.currentTarget); startTransition(() => action(data)); }}>
        {resource.fields.map((field) => {
          const Tag = ["image", "video", "gallery"].includes(field.type) ? "div" : "label";
          return (
            <Tag key={field.name} className="field">
              {field.label}{field.required ? " *" : ""}
              <Control field={field} value={row?.[field.name]} isNew={!row} categories={categories} />
            </Tag>
          );
        })}
        {errors.length > 0 && <ul className="toast error" role="alert">{errors.map((e) => <li key={e}>{e}</li>)}</ul>}
        <button className="btn primary" disabled={pending}>{pending ? "Saqlanmoqda..." : "Saqlash"}</button>
      </form>
      {row && (
        <form action={deleteResource.bind(null, slug, id)} onSubmit={(e) => { if (!confirm("Rostdan o‘chirilsinmi?")) e.preventDefault(); }}>
          <button className="btn danger">O‘chirish</button>
        </form>
      )}
    </>
  );
}
