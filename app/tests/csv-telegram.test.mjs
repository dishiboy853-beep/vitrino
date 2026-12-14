import test from "node:test";
import assert from "node:assert/strict";
import { toCsv } from "../src/lib/csv.ts";
import { BOT_TOKEN, parseCommand } from "../src/lib/tg-commands.ts";

test("CSV: formula in'ektsiyasi va tirnoqlar", () => {
  const out = toCsv([{ a: "=HYPERLINK(\"x\")", b: "oddiy, vergul", c: ["x", "y"], d: null }], ["a", "b", "c", "d"]);
  assert.ok(out.startsWith("﻿a,b,c,d\r\n"));
  assert.ok(out.includes("\"'=HYPERLINK(\"\"x\"\")\""));
  assert.ok(out.includes("\"oddiy, vergul\""));
  assert.ok(out.includes("x; y"));
  assert.ok(toCsv([{ a: "+998" }], ["a"]).includes("'+998"));
});
test("Telegram buyruqlari", () => {
  assert.deepEqual(parseCommand("/status VT-1 ABC"), { cmd: "status", args: ["VT-1", "ABC"] });
  assert.deepEqual(parseCommand("/start@vitrino_bot"), { cmd: "start", args: [] });
  assert.equal(parseCommand("salom"), null);
  assert.equal(parseCommand("/watch a b c d e f").args.length, 4);
});
test("Bot token shakli", () => {
  assert.ok(BOT_TOKEN.test("123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw9"));
  assert.ok(!BOT_TOKEN.test("abc"));
  assert.ok(!BOT_TOKEN.test("123456789:short"));
});
