import * as THREE from "three";
import { radialTexture } from "./materials";

// Suzuvchi changsimon zarralar. Pointer yaqinida itariladi, transformatsiyada markazga tortiladi.
export function createParticles(count: number) {
  const pos = new Float32Array(count * 3), vel = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 10; pos[i * 3 + 1] = (Math.random() - 0.5) * 6; pos[i * 3 + 2] = (Math.random() - 0.5) * 5;
    vel[i * 3] = (Math.random() - 0.5) * 0.12; vel[i * 3 + 1] = Math.random() * 0.12 + 0.02; vel[i * 3 + 2] = (Math.random() - 0.5) * 0.08;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({ size: 0.075, map: radialTexture("rgba(220,200,255,1)", "rgba(160,110,255,0)"), transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true, color: 0xc4a0ff });
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;

  const update = (dt: number, pointer: THREE.Vector3 | null, pointerPower: number, charge: number, active: number) => {
    const n = Math.min(count, active);
    geo.setDrawRange(0, n);
    for (let i = 0; i < n; i++) {
      const k = i * 3;
      let x = pos[k], y = pos[k + 1], z = pos[k + 2];
      x += vel[k] * dt; y += vel[k + 1] * dt; z += vel[k + 2] * dt;
      if (pointer) {
        const dx = x - pointer.x, dy = y - pointer.y, d2 = dx * dx + dy * dy;
        if (d2 < 1.4) { const f = (1.4 - d2) * pointerPower * dt; x += dx * f; y += dy * f; }
      }
      if (charge > 0.01) { const f = charge * 1.8 * dt; x -= x * f; y -= y * f; z -= z * f; }
      if (y > 3.2) { y = -3.2; x = (Math.random() - 0.5) * 10; }
      if (x > 5.2) x = -5.2; else if (x < -5.2) x = 5.2;
      pos[k] = x; pos[k + 1] = y; pos[k + 2] = z;
    }
    geo.attributes.position.needsUpdate = true;
  };
  return { points, update, dispose: () => { geo.dispose(); (mat.map as THREE.Texture).dispose(); mat.dispose(); } };
}
