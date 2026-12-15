// "Signature transformation" vaqt chizig'i. Toza funksiyalar (t: 0..1) — testlash oson.
export const DURATION = 6.4; // soniya
const clamp = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
export const outCubic = (t: number) => 1 - Math.pow(1 - clamp(t), 3);
export const inOutCubic = (t: number) => { t = clamp(t); return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };

export type Phase = {
  glow: number;        // qirralar yorug'ligi (energiya yig'ilishi)
  scatter: number;     // parchalar markazdan uzoqligi 0..1
  fragments: boolean;  // parchalar ko'rinadimi (butun V yashirinadi)
  orbitSync: number;   // kichik kristallar sinxron orbitaga o'tishi 0..1
  wave: number;        // energiya to'lqini progressi 0..1 (0 = yo'q)
  burst: number;       // oxirgi yorug'lik portlashi
  charge: number;      // zarralar markazga tortilishi
};

export function phase(t: number): Phase {
  return {
    glow: smooth(0, 0.2, t) * (1 - smooth(0.86, 1, t)),
    scatter: outCubic((t - 0.2) / 0.16) - inOutCubic((t - 0.62) / 0.26),
    fragments: t > 0.2 && t < 0.88,
    orbitSync: smooth(0.3, 0.5, t) * (1 - smooth(0.72, 0.9, t)),
    wave: t > 0.5 && t < 0.82 ? (t - 0.5) / 0.32 : 0,
    burst: Math.exp(-Math.pow((t - 0.9) / 0.035, 2)),
    charge: smooth(0, 0.18, t) * (1 - smooth(0.2, 0.3, t)),
  };
}
