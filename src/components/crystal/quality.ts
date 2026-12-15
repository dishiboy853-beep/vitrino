// Qurilma kuchiga qarab avtomatik sifat darajasi: HIGH / MEDIUM / LOW
export type Quality = "high" | "medium" | "low";

export type QualitySettings = { dpr: number; particles: number; transmission: boolean; antialias: boolean; ringSegments: number };

export const SETTINGS: Record<Quality, QualitySettings> = {
  high: { dpr: 1.75, particles: 520, transmission: true, antialias: true, ringSegments: 160 },
  medium: { dpr: 1.4, particles: 260, transmission: false, antialias: true, ringSegments: 96 },
  low: { dpr: 1, particles: 110, transmission: false, antialias: false, ringSegments: 56 },
};

export function detectQuality(): Quality {
  const o = new URLSearchParams(location.search).get("gl"); // sinash uchun: ?gl=high | medium | low
  if (o === "high" || o === "medium" || o === "low") return o;
  const nav = navigator as Navigator & { deviceMemory?: number };
  const cores = nav.hardwareConcurrency ?? 4;
  const mem = nav.deviceMemory ?? 4;
  const coarse = matchMedia("(pointer: coarse)").matches;
  if (coarse || innerWidth < 720) return cores >= 6 && mem >= 4 ? "medium" : "low";
  return cores >= 8 && mem >= 8 ? "high" : "medium";
}

export const downgrade = (q: Quality): Quality => (q === "high" ? "medium" : "low");
