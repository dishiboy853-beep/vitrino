import test from "node:test";
import assert from "node:assert/strict";
import { challengeOf, newVerifier } from "../src/lib/pkce.ts";

test("RFC 7636 namunasi", () => {
  assert.equal(challengeOf("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk"), "E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
});
test("verifier uzunligi va tasodifiyligi", () => {
  const a = newVerifier(), b = newVerifier();
  assert.ok(a.length >= 43 && a.length <= 128);
  assert.match(a, /^[A-Za-z0-9_-]+$/);
  assert.notEqual(a, b);
});
