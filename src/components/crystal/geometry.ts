import * as THREE from "three";

// V shakli (rasmdagi kristall V ning proporsiyasi): ikki qiya yelka va pastki uchi.
const OUT_L: [number, number] = [-1.15, 1.05], OUT_B: [number, number] = [-0.24, -1.05];
const IN_L: [number, number] = [-0.7, 1.05], IN_APEX: [number, number] = [0, -0.5];
const mirror = (p: [number, number]): [number, number] => [-p[0], p[1]];
const lerp = (a: [number, number], b: [number, number], t: number): [number, number] => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];

export const V_OUTLINE: [number, number][] = [OUT_L, IN_L, IN_APEX, mirror(IN_L), mirror(OUT_L), mirror(OUT_B), OUT_B];

export const DEPTH = 0.42;
export const BEVEL = 0.07;

export function extrude(points: [number, number][], depth = DEPTH, bevel = BEVEL) {
  const shape = new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.85, bevelSegments: 2, steps: 1 });
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

// Butun V ni 7 ta parchaga bo'lish (transformatsiya uchun): 3 + 3 yelka bo'lagi va pastki uchburchak.
export function vPieces(): [number, number][][] {
  const pieces: [number, number][][] = [];
  for (const side of [1, -1]) {
    const m = (p: [number, number]): [number, number] => (side === 1 ? p : mirror(p));
    for (let i = 0; i < 3; i++) {
      const a = i / 3, b = (i + 1) / 3;
      pieces.push([m(lerp(OUT_L, OUT_B, a)), m(lerp(IN_L, IN_APEX, a)), m(lerp(IN_L, IN_APEX, b)), m(lerp(OUT_L, OUT_B, b))]);
    }
  }
  pieces.push([OUT_B, mirror(OUT_B), IN_APEX]);
  return pieces;
}

export const centroid = (pts: [number, number][]): [number, number] => [pts.reduce((s, p) => s + p[0], 0) / pts.length, pts.reduce((s, p) => s + p[1], 0) / pts.length];

export function smallCrystalGeometry() {
  const g = new THREE.OctahedronGeometry(0.2, 0);
  g.scale(0.8, 1.25, 0.8);
  return g;
}
