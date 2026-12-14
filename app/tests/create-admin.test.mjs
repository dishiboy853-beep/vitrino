import test from "node:test";
import assert from "node:assert/strict";
import { createAdmin } from "../scripts/create-admin.mjs";

const env = {
  NEXT_PUBLIC_SUPABASE_URL: "https://example.supabase.co/",
  SUPABASE_SERVICE_ROLE_KEY: "sb_secret_test",
  ADMIN_EMAIL: "a@example.com",
  ADMIN_PASSWORD: "x".repeat(16),
};

function fake({ admins = [], roleFails = false } = {}) {
  const calls = [];
  const fn = async (url, init) => {
    const method = init.method ?? "GET";
    const path = new URL(url).pathname;
    calls.push({ method, path, headers: init.headers });
    if (method === "GET") return new Response(JSON.stringify(admins));
    if (path === "/rest/v1/user_roles") return new Response("", { status: roleFails ? 409 : 201 });
    return new Response(JSON.stringify({ id: "u1" }));
  };
  return { fn, calls };
}

test("admin yaratadi va rol beradi", async () => {
  const { fn, calls } = fake();
  assert.equal(await createAdmin(env, fn), "u1");
  assert.deepEqual(calls.map((c) => `${c.method} ${c.path}`), [
    "GET /rest/v1/user_roles", "POST /auth/v1/admin/users", "POST /rest/v1/user_roles",
  ]);
  assert.equal(calls[0].headers.Authorization, undefined);
});
test("admin bor bo'lsa bloklanadi", async () => {
  const { fn, calls } = fake({ admins: [{ user_id: "u0" }] });
  await assert.rejects(createAdmin(env, fn), /allaqachon/);
  assert.equal(calls.length, 1);
});
test("rol berilmasa foydalanuvchi o'chiriladi", async () => {
  const { fn, calls } = fake({ roleFails: true });
  await assert.rejects(createAdmin(env, fn), /409/);
  assert.equal(calls.at(-1).method, "DELETE");
});
test("qisqa parol va bo'sh sozlama rad etiladi", async () => {
  await assert.rejects(createAdmin({ ...env, ADMIN_PASSWORD: "123" }, fake().fn), /kamida/);
  await assert.rejects(createAdmin({}, fake().fn), /yetishmayapti/);
});
