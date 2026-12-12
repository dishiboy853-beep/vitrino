import test from "node:test";
import assert from "node:assert/strict";
import { parseOrder, slugify, sniffFile, youtubeId } from "../src/lib/validate.ts";
import { parseResource } from "../src/lib/resource-form.ts";
import { resources } from "../src/config/resources.ts";

const form = (o) => { const f = new FormData(); for (const [k, v] of Object.entries(o)) f.set(k, v); return f; };

test("slug o'zbekcha harflar bilan", () => assert.equal(slugify("Internet do‘konlar & G'oya"), "internet-dokonlar-goya"));

test("youtube havolalari", () => {
  for (const u of ["https://youtu.be/dQw4w9WgXcQ", "https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3", "https://youtube.com/shorts/dQw4w9WgXcQ", "dQw4w9WgXcQ"])
    assert.equal(youtubeId(u), "dQw4w9WgXcQ", u);
  assert.equal(youtubeId("https://evil.com/watch?v=dQw4w9WgXcQ"), null);
  assert.equal(youtubeId("javascript:alert(1)"), null);
});

test("buyurtma validatsiyasi", () => {
  const ok = parseOrder(form({ name: "Ali", phone: "+998 90 123-45-67", description: "Yetarlicha uzun tavsif", consent: "on" }));
  assert.equal(ok.data.p_phone, "+998901234567");
  assert.deepEqual(Object.keys(parseOrder(form({})).errors).sort(), ["consent", "description", "name", "phone"]);
});

test("fayl turi baytlardan aniqlanadi", () => {
  assert.equal(sniffFile(new TextEncoder().encode("%PDF-1.7")).ext, "pdf");
  assert.equal(sniffFile(new TextEncoder().encode("<svg onload=alert(1)>")), null);
});

test("media formasi", () => {
  const good = parseResource(resources.media, form({ kind: "video", title: "Studiya turi", youtube_id: "https://youtu.be/dQw4w9WgXcQ", status: "published", tags: "a, b, a" }), new Date("2026-01-01T00:00:00Z"));
  assert.deepEqual(good.errors, []);
  assert.equal(good.row.slug, "studiya-turi");
  assert.equal(good.row.published_at, "2026-01-01T00:00:00.000Z");
  assert.deepEqual(good.row.tags, ["a", "b"]);
  const bad = parseResource(resources.media, form({ kind: "x", title: "T", status: "scheduled", thumbnail_url: "javascript:alert(1)" }));
  assert.equal(bad.errors.length, 3);
});

test("rejalashtirilgan vaqt Toshkent vaqti sifatida", () => {
  const { row } = parseResource(resources.blog, form({ title: "A", status: "scheduled", published_at: "2026-12-20T10:00" }));
  assert.equal(row.published_at, "2026-12-20T05:00:00.000Z");
});
