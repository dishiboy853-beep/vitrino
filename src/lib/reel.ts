import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { tg } from "@/lib/telegram";

// Kinodan 60 soniyalik vertikal reel: o'rtasidan kesadi, 9:16, ustiga KOD va bot nomi.
// Telegram Bot API botga faqat 20 MB gacha faylni o'qishga ruxsat beradi.
export const REEL_MAX_BYTES = 20 * 1024 * 1024;
const REEL_SEC = 60;

export function ffmpegPath(): string {
  const c = [process.env.FFMPEG_PATH, path.join(process.cwd(), "node_modules", "ffmpeg-static", "ffmpeg")].filter(Boolean) as string[];
  return c.find((p) => existsSync(p)) ?? "ffmpeg";
}
const FONT = () => path.join(process.cwd(), "assets", "reel-font.ttf");

function run(bin: string, args: string[], timeoutMs: number): Promise<{ code: number; err: string }> {
  return new Promise((resolve) => {
    let err = "";
    let p;
    try { p = spawn(bin, args, { stdio: ["ignore", "ignore", "pipe"] }); } catch { return resolve({ code: -1, err: "spawn" }); }
    const to = setTimeout(() => p.kill("SIGKILL"), timeoutMs);
    p.stderr.on("data", (d: Buffer) => { err = (err + d.toString()).slice(-4000); });
    p.on("error", () => { clearTimeout(to); resolve({ code: -1, err: "ffmpeg topilmadi" }); });
    p.on("close", (c) => { clearTimeout(to); resolve({ code: c ?? -1, err }); });
  });
}

export const parseDuration = (stderr: string): number | null => {
  const m = stderr.match(/Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/);
  return m ? Number(m[1]) * 3600 + Number(m[2]) * 60 + Number(m[3]) : null;
};
// Videoning o'rtasidan 60 soniya (qisqa bo'lsa — butun video)
export function pickWindow(dur: number): { start: number; len: number } {
  if (dur <= REEL_SEC + 1) return { start: 0, len: Math.max(1, Math.floor(dur)) };
  const start = Math.min(Math.max(0, dur / 2 - REEL_SEC / 2), dur - REEL_SEC);
  return { start: Math.round(start * 100) / 100, len: REEL_SEC };
}

export type ReelResult = { ok: true; file: Uint8Array; withText: boolean } | { ok: false; reason: string };

export async function buildReel(input: Uint8Array, code: string, botUsername: string, tmpId: string): Promise<ReelResult> {
  const dir = path.join("/tmp", `reel_${tmpId.replace(/[^\w-]/g, "")}`);
  const src = path.join(dir, "src.bin"), out = path.join(dir, "reel.mp4");
  const bin = ffmpegPath();
  try {
    await mkdir(dir, { recursive: true });
    await writeFile(src, input);
    const probe = await run(bin, ["-hide_banner", "-i", src], 20_000);
    if (probe.err === "ffmpeg topilmadi") return { ok: false, reason: "ffmpeg server tomonida o‘rnatilmagan" };
    const dur = parseDuration(probe.err);
    if (!dur) return { ok: false, reason: "video o‘qib bo‘lmadi" };
    const { start, len } = pickWindow(dur);
    const safe = (s: string) => s.replace(/[^\w@. -]/g, "");
    await writeFile(path.join(dir, "a.txt"), `KOD: ${safe(code)}`);
    await writeFile(path.join(dir, "b.txt"), `@${safe(botUsername)}`);
    const esc = (p: string) => p.replace(/\\/g, "/").replace(/:/g, "\\:").replace(/'/g, "\\'");
    const base = "[0:v]split=2[a][b];[b]scale=720:1280:force_original_aspect_ratio=increase,crop=720:1280,boxblur=20:3[bg];[a]scale=720:1280:force_original_aspect_ratio=decrease[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2,setsar=1";
    const font = existsSync(FONT()) ? `:fontfile='${esc(FONT())}'` : "";
    const box = ":box=1:boxcolor=black@0.55:boxborderw=16";
    const withTextFc = `${base}[v0];[v0]drawtext=textfile='${esc(path.join(dir, "a.txt"))}'${font}:fontsize=64:fontcolor=white:x=(w-text_w)/2:y=h-300${box},drawtext=textfile='${esc(path.join(dir, "b.txt"))}'${font}:fontsize=42:fontcolor=#ffd166:x=(w-text_w)/2:y=h-190${box}[v]`;
    const args = (fc: string) => ["-y", "-v", "error", "-ss", String(start), "-i", src, "-t", String(len), "-filter_complex", fc, "-map", "[v]", "-map", "0:a?", "-c:v", "libx264", "-preset", "ultrafast", "-crf", "28", "-maxrate", "2200k", "-bufsize", "4400k", "-pix_fmt", "yuv420p", "-c:a", "aac", "-b:a", "96k", "-movflags", "+faststart", out];
    let r = await run(bin, args(withTextFc), 50_000);
    let withText = true;
    if (r.code !== 0) { // yozuv filtri bo'lmasa — yozuvsiz (kod izohda bo'ladi)
      withText = false;
      r = await run(bin, args(`${base}[v]`), 50_000);
    }
    if (r.code !== 0) return { ok: false, reason: "video tayyorlab bo‘lmadi" };
    return { ok: true, file: await readFile(out), withText };
  } catch {
    return { ok: false, reason: "video tayyorlab bo‘lmadi" };
  } finally {
    await rm(dir, { recursive: true, force: true }).catch(() => null);
  }
}

// Telegram'dagi file_id dan videoni olib, reel yasaydi (20 MB gacha)
export async function reelFromFileId(token: string, fileId: string, code: string, botUsername: string, tmpId: string): Promise<ReelResult> {
  const gf = await tg(token, "getFile", { file_id: fileId });
  const fp = (gf as { result?: { file_path?: string; file_size?: number } }).result;
  if (!gf.ok || !fp?.file_path) return { ok: false, reason: "big" };
  if ((fp.file_size ?? 0) > REEL_MAX_BYTES) return { ok: false, reason: "big" };
  try {
    const res = await fetch(`https://api.telegram.org/file/bot${token}/${fp.file_path}`, { signal: AbortSignal.timeout(25_000) });
    if (!res.ok) return { ok: false, reason: "yuklab bo‘lmadi" };
    return buildReel(new Uint8Array(await res.arrayBuffer()), code, botUsername, tmpId);
  } catch { return { ok: false, reason: "yuklab bo‘lmadi" }; }
}
