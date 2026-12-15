import * as THREE from "three";
import { CrystalScene, type Input } from "./scene";
import { SETTINGS, detectQuality, downgrade } from "./quality";

export type Mounted = { destroy(): void };

// Renderer, kiritish (sichqoncha / sensor / giroskop), scroll, pauza va FPS nazorati.
export function mountCrystal(host: HTMLElement, onFail: () => void): Mounted | null {
  let quality = detectQuality();
  const canvas = document.createElement("canvas");
  canvas.className = "gl-canvas";
  host.appendChild(canvas);

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: SETTINGS[quality].antialias, alpha: true, powerPreference: "high-performance" });
  } catch { canvas.remove(); return null; }
  renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  let dpr = Math.min(devicePixelRatio || 1, SETTINGS[quality].dpr);
  let cs: CrystalScene;
  try { cs = new CrystalScene(renderer, quality); } catch { renderer.dispose(); canvas.remove(); return null; }

  const input: Input = { px: 0, py: 0, dragX: 0, dragY: 0, zoom: 1, lift: 0, scroll: 0, pointerNdc: null, pointerPower: 2.2 };
  const resize = () => {
    const w = Math.max(1, host.clientWidth), h = Math.max(1, host.clientHeight);
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); cs.resize(w, h);
  };
  resize();
  const ro = new ResizeObserver(resize); ro.observe(host);

  // ---------- Kiritish
  const ptrs = new Map<number, { x: number; y: number }>();
  let down: { x: number; y: number; t: number; moved: boolean } | null = null;
  let lastTap = 0, pinchD = 0, midY = 0, gyroAsked = false;
  const toNdc = (e: PointerEvent) => { const r = host.getBoundingClientRect(); return new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, -(((e.clientY - r.top) / r.height) * 2 - 1)); };

  const askGyro = async () => {
    if (gyroAsked || !matchMedia("(pointer: coarse)").matches) return; gyroAsked = true;
    const D = DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> };
    try { if (typeof D.requestPermission === "function") { if ((await D.requestPermission()) !== "granted") return; } } catch { return; }
    addEventListener("deviceorientation", onTilt, { passive: true });
  };
  const onTilt = (e: DeviceOrientationEvent) => {
    if (e.gamma == null || e.beta == null) return;
    input.px = Math.max(-1, Math.min(1, e.gamma / 28)); input.py = Math.max(-1, Math.min(1, (e.beta - 55) / 28));
  };
  // Android/boshqa: ruxsat so'ralmasa — darhol ulanadi; sensor bo'lmasa hech narsa o'zgarmaydi
  if (matchMedia("(pointer: coarse)").matches && typeof (DeviceOrientationEvent as unknown as { requestPermission?: unknown }).requestPermission !== "function") {
    addEventListener("deviceorientation", onTilt, { passive: true });
  }

  const dist = () => { const [a, b] = [...ptrs.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
  const onDown = (e: PointerEvent) => {
    host.setPointerCapture?.(e.pointerId); ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) down = { x: e.clientX, y: e.clientY, t: performance.now(), moved: false };
    else if (ptrs.size === 2) { pinchD = dist(); midY = [...ptrs.values()].reduce((s, p) => s + p.y, 0) / 2; down = null; }
    host.classList.add("grabbing"); void askGyro();
  };
  const onMove = (e: PointerEvent) => {
    input.pointerNdc = toNdc(e);
    const p = ptrs.get(e.pointerId); if (!p) return;
    const dx = e.clientX - p.x, dy = e.clientY - p.y; p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size === 1 && down) {
      if (Math.hypot(e.clientX - down.x, e.clientY - down.y) > 6) down.moved = true;
      if (down.moved) { input.dragX += dx * 0.012; input.dragY += dy * 0.006; }
    } else if (ptrs.size === 2) { // ikki barmoq: masofa (zoom) va balandlik (perspektiva)
      const d = dist(); input.zoom = Math.max(0.7, Math.min(1.35, input.zoom - (d - pinchD) * 0.004)); pinchD = d;
      const my = [...ptrs.values()].reduce((s, q) => s + q.y, 0) / 2; input.lift = Math.max(-0.8, Math.min(0.8, input.lift + (my - midY) * 0.004)); midY = my;
    }
  };
  const onUp = (e: PointerEvent) => {
    const had = ptrs.size; ptrs.delete(e.pointerId); host.classList.toggle("grabbing", ptrs.size > 0);
    if (had === 1 && down && !down.moved && performance.now() - down.t < 380) {
      const now = performance.now();
      cs.pulse();
      if (now - lastTap < 360) { cs.transform(); lastTap = 0; } else lastTap = now; // ikki marta bosish/tegish → transformatsiya
    }
    if (!ptrs.size) down = null;
  };
  const onLeave = () => { input.pointerNdc = null; };
  const onWinMove = (e: PointerEvent) => { // sichqoncha parallaksi (sahifa bo'ylab)
    if (e.pointerType !== "mouse") return;
    const r = host.getBoundingClientRect();
    input.px = Math.max(-1, Math.min(1, ((e.clientX - (r.left + r.width / 2)) / innerWidth) * 2.2));
    input.py = Math.max(-1, Math.min(1, ((e.clientY - (r.top + r.height / 2)) / innerHeight) * 2.2));
  };
  host.addEventListener("pointerdown", onDown); host.addEventListener("pointermove", onMove);
  host.addEventListener("pointerup", onUp); host.addEventListener("pointercancel", onUp); host.addEventListener("pointerleave", onLeave);
  addEventListener("pointermove", onWinMove, { passive: true });

  // ---------- Scroll + ko'rinish + tab
  let visible = true, raf = 0, last = performance.now(), destroyed = false;
  const onScroll = () => {
    const h = Math.max(1, host.getBoundingClientRect().height + host.offsetTop);
    const p = Math.max(0, Math.min(1, scrollY / (h * 1.1))); input.scroll = p;
    host.style.setProperty("--gl-fade", String(1 - p * 0.85));
  };
  addEventListener("scroll", onScroll, { passive: true }); onScroll();
  const io = new IntersectionObserver(([en]) => { visible = !!en?.isIntersecting; if (visible) kick(); }, { threshold: 0.01 }); io.observe(host);
  const onVis = () => { if (!document.hidden) kick(); };
  document.addEventListener("visibilitychange", onVis);

  // FPS nazorati: sekin bo'lsa sifat avtomatik pasayadi
  let frames = 0, acc = 0;
  const watch = (dt: number) => {
    if (frames > 180) return; frames++; if (frames < 30) return; acc += dt;
    if (frames === 150) {
      const avg = acc / 120;
      if (avg > 0.028 && quality !== "low") {
        quality = downgrade(quality); dpr = Math.min(dpr, SETTINGS[quality].dpr); cs.setQuality(quality, renderer); cs.setActiveParticles(SETTINGS[quality].particles); resize();
        frames = 0; acc = 0;
      }
    }
  };

  // Web / Mobil / Bot / AI yozuvlari orbitaga bog'langan: orbita bilan birga aylanadi
  const labels = Array.from(host.parentElement?.querySelectorAll<HTMLElement>(".orbit-label") ?? []);
  const placeLabels = () => {
    if (!labels.length) return;
    const pr = host.parentElement!.getBoundingClientRect(), hr = host.getBoundingClientRect();
    const pts = cs.labelPoints();
    labels.forEach((el, i) => {
      const p = pts[i]; if (!p) return;
      const x0 = hr.left - pr.left + (p.x * 0.5 + 0.5) * hr.width, y = hr.top - pr.top + (0.5 - p.y * 0.5) * hr.height;
      const x = Math.max(34, Math.min(pr.width - 36, x0));
      const front = Math.max(0, Math.min(1, (p.z + 2.8) / 5.6)); // 1 = old tomonda
      el.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%) scale(${(0.8 + front * 0.3).toFixed(3)})`;
      el.style.opacity = String((0.45 + front * 0.55).toFixed(2));
      el.style.zIndex = front > 0.5 ? "4" : "0";
    });
  };
  const loop = (now: number) => {
    raf = 0; if (destroyed || !visible || document.hidden) return;
    const dt = (now - last) / 1000; last = now;
    watch(dt); cs.update(dt, input); renderer.render(cs.scene, cs.camera); placeLabels();
    raf = requestAnimationFrame(loop);
  };
  function kick() { if (!raf && !destroyed) { last = performance.now(); raf = requestAnimationFrame(loop); } }
  kick();

  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); onFail(); });

  return {
    destroy() {
      destroyed = true; cancelAnimationFrame(raf); ro.disconnect(); io.disconnect();
      removeEventListener("scroll", onScroll); removeEventListener("pointermove", onWinMove); removeEventListener("deviceorientation", onTilt);
      document.removeEventListener("visibilitychange", onVis);
      host.removeEventListener("pointerdown", onDown); host.removeEventListener("pointermove", onMove);
      host.removeEventListener("pointerup", onUp); host.removeEventListener("pointercancel", onUp); host.removeEventListener("pointerleave", onLeave);
      cs.dispose(); renderer.dispose(); renderer.forceContextLoss(); canvas.remove();
    },
  };
}
