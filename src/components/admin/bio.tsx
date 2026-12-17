"use client";
import { browserSupportsWebAuthn, startAuthentication } from "@simplewebauthn/browser";
import { useEffect, useRef, useState } from "react";

/* ---------- face-api (o'zimizning serverdan: /face/*) ---------- */
type P = { x: number; y: number };
type FA = {
  nets: Record<string, { loadFromUri(u: string): Promise<void> }>;
  TinyFaceDetectorOptions: new (o: { inputSize: number; scoreThreshold: number }) => unknown;
  detectSingleFace(v: HTMLVideoElement, o: unknown): { withFaceLandmarks(t: boolean): { withFaceDescriptor(): Promise<{ landmarks: { positions: P[] }; descriptor: Float32Array } | undefined> } };
};
let faPromise: Promise<FA> | null = null;
function loadFA(): Promise<FA> {
  faPromise ??= new Promise<FA>((res, rej) => {
    const s = document.createElement("script"); s.src = "/face/face-api.js"; s.async = true;
    s.onload = async () => {
      try {
        const fa = (window as unknown as { faceapi: FA }).faceapi;
        await Promise.all([fa.nets.tinyFaceDetector.loadFromUri("/face"), fa.nets.faceLandmark68TinyNet.loadFromUri("/face"), fa.nets.faceRecognitionNet.loadFromUri("/face")]);
        res(fa);
      } catch (e) { rej(e); }
    };
    s.onerror = () => rej(new Error("Yuz modeli yuklanmadi."));
    document.head.appendChild(s);
  });
  faPromise.catch(() => { faPromise = null; });
  return faPromise;
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const yawOf = (p: P[]) => (p[30].x - (p[0].x + p[16].x) / 2) / (p[16].x - p[0].x);

/** Yuzni topadi; jonlilik: avval to'g'ri qarash, so'ng boshni burish (foto bilan aldab bo'lmaydi). */
async function faceScan(video: HTMLVideoElement, say: (m: string) => void, liveness: boolean): Promise<number[]> {
  const fa = await loadFA(); const opt = new fa.TinyFaceDetectorOptions({ inputSize: 320, scoreThreshold: 0.5 });
  let desc: number[] | null = null; const end = Date.now() + 25_000;
  say("Kameraga to‘g‘ri qarang…");
  while (Date.now() < end) {
    const r = await fa.detectSingleFace(video, opt).withFaceLandmarks(true).withFaceDescriptor();
    if (r) {
      const y = yawOf(r.landmarks.positions);
      if (!desc && Math.abs(y) < 0.09) { desc = Array.from(r.descriptor); if (!liveness) return desc; say("Endi boshingizni sekin yon tomonga buring…"); }
      else if (desc && Math.abs(y) > 0.16) return desc;
    }
    await sleep(120);
  }
  throw new Error(desc ? "Jonlilik tasdiqlanmadi (bosh burilmadi)." : "Yuz aniqlanmadi.");
}

/* ---------- Ovoz izi: 32 ta chastota polosasi, 10 soniya ---------- */
const EDGES = Array.from({ length: 33 }, (_, i) => 100 * Math.pow(60, i / 32)); // 100 Hz … 6 kHz
async function voiceScan(say: (m: string) => void): Promise<number[]> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
  const ctx = new AudioContext(); const an = ctx.createAnalyser(); an.fftSize = 2048; an.smoothingTimeConstant = 0;
  ctx.createMediaStreamSource(stream).connect(an);
  const F = new Float32Array(an.frequencyBinCount), T = new Float32Array(an.fftSize), hz = ctx.sampleRate / an.fftSize;
  const sum = new Array(32).fill(0); let n = 0; const t0 = Date.now();
  try {
    while (Date.now() - t0 < 10_000) {
      say(`🎙 Gapiring… ${Math.ceil((10_000 - (Date.now() - t0)) / 1000)} s`);
      an.getFloatTimeDomainData(T); const rms = Math.sqrt(T.reduce((s, v) => s + v * v, 0) / T.length);
      if (rms > 0.012) {
        an.getFloatFrequencyData(F);
        for (let b = 0; b < 32; b++) { let s = 0, c = 0; for (let k = Math.floor(EDGES[b] / hz); k < Math.max(Math.floor(EDGES[b + 1] / hz), Math.floor(EDGES[b] / hz) + 1); k++) { if (Number.isFinite(F[k])) { s += F[k]; c++; } } sum[b] += c ? s / c : -100; }
        n++;
      }
      await sleep(50);
    }
  } finally { stream.getTracks().forEach((t) => t.stop()); await ctx.close(); }
  if (n < 60) throw new Error("Ovoz juda kam eshitildi. Balandroq va uzluksiz gapiring.");
  const m = sum.map((v) => v / n), mean = m.reduce((a, b) => a + b, 0) / 32;
  return m.map((v) => Math.round((v - mean) * 1000) / 1000);
}
const cos = (a: number[], b: number[]) => { let d = 0, x = 0, y = 0; for (let i = 0; i < a.length; i++) { d += a[i] * b[i]; x += a[i] ** 2; y += b[i] ** 2; } return d / (Math.sqrt(x * y) || 1); };
export const VOICE_TEXT = "«Men VITRINO egasiman, bu mening ovozim va men tizimga kiryapman.»";

async function post<T = Record<string, unknown>>(step: string, body?: unknown) {
  const r = await fetch(`/api/admin/${step}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body ?? {}), credentials: "same-origin" });
  return (await r.json().catch(() => ({ ok: false, message: "Server javob bermadi." }))) as { ok: boolean; message?: string } & T;
}
const errText = (e: unknown) => (e instanceof Error ? (e.name === "NotAllowedError" ? "Ruxsat berilmadi yoki bekor qilindi." : e.message) : "Xatolik.");

async function openCamera(v: HTMLVideoElement) {
  const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: 640, height: 480 }, audio: false });
  v.srcObject = s; await v.play(); return () => s.getTracks().forEach((t) => t.stop());
}

/* ---------- Kirish: yuz → barmoq izi → ovoz ---------- */
export function SecureLogin() {
  const [ok, setOk] = useState(false), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false), [cam, setCam] = useState(false);
  const vid = useRef<HTMLVideoElement>(null);
  useEffect(() => { setOk(browserSupportsWebAuthn()); }, []);
  if (!ok) return null;
  async function run() {
    setMsg(""); setBusy(true); let stop: (() => void) | null = null;
    try {
      const st = await post<{ face?: boolean }>("bio/status");
      if (st.face) {
        setCam(true); await sleep(50);
        stop = await openCamera(vid.current!);
        setMsg("1/3 Yuz tekshiruvi…");
        const d = await faceScan(vid.current!, (m) => setMsg("1/3 " + m), true);
        stop(); stop = null; setCam(false);
        const f = await post("bio/face-check", { d }); if (!f.ok) throw new Error(f.message);
      }
      setMsg(st.face ? "2/3 Barmoq izi / Face ID…" : "Barmoq izi / Face ID…");
      const o = await post<{ options?: never }>("passkey/login-options"); if (!o.ok || !o.options) throw new Error(o.message);
      const resp = await startAuthentication({ optionsJSON: o.options });
      const v = await post<{ to?: string; next?: string }>("passkey/login-verify", { response: resp }); if (!v.ok) throw new Error(v.message);
      if (v.next === "voice") {
        setMsg("3/3 Ovoz tekshiruvi. O‘qing: " + VOICE_TEXT);
        const vec = await voiceScan((m) => setMsg("3/3 " + m + " — " + VOICE_TEXT));
        const r = await post<{ to?: string }>("bio/voice-check", { v: vec }); if (!r.ok) throw new Error(r.message);
        window.location.href = r.to ?? "/admin"; return;
      }
      window.location.href = v.to ?? "/admin";
    } catch (e) { setMsg("❌ " + errText(e)); } finally { stop?.(); setCam(false); setBusy(false); }
  }
  return (
    <div className="stack" style={{ width: "100%", gap: 8 }}>
      <button type="button" className="btn" style={{ width: "100%" }} disabled={busy} onClick={run}>🛡 Yuz → barmoq izi → ovoz bilan kirish</button>
      {cam && <video ref={vid} muted playsInline style={{ width: "100%", borderRadius: 12, transform: "scaleX(-1)", background: "#000" }} />}
      {msg && <p className="small" role="status">{msg}</p>}
    </div>
  );
}

/* ---------- Ro'yxatga olish (admin kirgach) ---------- */
export function BioEnroll() {
  const [st, setSt] = useState<{ face: boolean; voice: boolean } | null>(null), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false), [cam, setCam] = useState(false);
  const vid = useRef<HTMLVideoElement>(null);
  const load = async () => { const r = await post<{ face?: boolean; voice?: boolean }>("bio/mine"); if (r.ok) setSt({ face: !!r.face, voice: !!r.voice }); };
  useEffect(() => { void load(); }, []);
  async function face() {
    setMsg(""); setBusy(true); let stop: (() => void) | null = null;
    try {
      setCam(true); await sleep(50); stop = await openCamera(vid.current!);
      const d = await faceScan(vid.current!, setMsg, true);
      const r = await post("bio/enroll-face", { d }); if (!r.ok) throw new Error(r.message);
      setMsg("✅ Yuzingiz saqlandi."); await load();
    } catch (e) { setMsg("❌ " + errText(e)); } finally { stop?.(); setCam(false); setBusy(false); }
  }
  async function voice() {
    setMsg(""); setBusy(true);
    try {
      setMsg("1-yozuv. O‘qing: " + VOICE_TEXT);
      const a = await voiceScan((m) => setMsg("1-yozuv " + m + " " + VOICE_TEXT));
      setMsg("Yaxshi. Endi xuddi shu gapni yana o‘qing…"); await sleep(1500);
      const b = await voiceScan((m) => setMsg("2-yozuv " + m + " " + VOICE_TEXT));
      const sim = cos(a, b); if (sim < 0.8) throw new Error("Ikki yozuv bir-biriga o‘xshamadi (" + sim.toFixed(2) + "). Tinchroq joyda, bir xil masofada qayta urining.");
      const v = a.map((x, i) => Math.round(((x + b[i]) / 2) * 1000) / 1000), thr = Math.round(Math.min(0.95, Math.max(0.7, sim - 0.08)) * 100) / 100;
      const r = await post("bio/enroll-voice", { v, thr }); if (!r.ok) throw new Error(r.message);
      setMsg("✅ Ovoz izi saqlandi."); await load();
    } catch (e) { setMsg("❌ " + errText(e)); } finally { setBusy(false); }
  }
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="row small" style={{ gap: 14, flexWrap: "wrap" }}><span>Yuz: <b>{st?.face ? "✅ yoqilgan" : "—"}</b></span><span>Ovoz: <b>{st?.voice ? "✅ yoqilgan" : "—"}</b></span></div>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <button type="button" className="btn primary" disabled={busy} onClick={face}>📷 Yuzimni saqlash</button>
        <button type="button" className="btn primary" disabled={busy} onClick={voice}>🎙 Ovozimni saqlash (10 s × 2)</button>
        {(st?.face || st?.voice) && <button type="button" className="btn danger" disabled={busy} onClick={async () => { if (!confirm("Yuz va ovoz izini o‘chirasizmi?")) return; await post("bio/clear"); await load(); setMsg("O‘chirildi."); }}>🗑 O‘chirish</button>}
      </div>
      {cam && <video ref={vid} muted playsInline style={{ width: "100%", maxWidth: 360, borderRadius: 12, transform: "scaleX(-1)", background: "#000" }} />}
      {msg && <p className="small" role="status">{msg}</p>}
    </div>
  );
}
