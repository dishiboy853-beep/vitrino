import * as THREE from "three";
import type { QualitySettings } from "./quality";

// Muhit xaritasi: binafsha/ko'k/pushti yorug' panellar — shisha uchun aks va sinish ta'siri.
export function makeEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x07031a);
  const panel = (color: number, w: number, h: number, pos: [number, number, number], intensity = 1) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(0, 0, 0); env.add(m);
  };
  panel(0x7c4dff, 14, 5, [-9, 5, 6], 3);
  panel(0x2f7bff, 10, 4, [10, 2, 4], 3.2);
  panel(0xd16bff, 8, 6, [0, 8, -8], 2.5);
  panel(0xffffff, 3, 8, [6, 1, 9], 4);
  panel(0x5a2cff, 20, 3, [0, -7, 3], 2);
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(env, 0.03).texture;
  pm.dispose();
  env.traverse((o) => { const m = o as THREE.Mesh; m.geometry?.dispose?.(); (m.material as THREE.Material | undefined)?.dispose?.(); });
  return tex;
}

export function glassMaterial(s: QualitySettings, envMap: THREE.Texture, tint = 0x6a4cff): THREE.Material {
  if (s.transmission) {
    return new THREE.MeshPhysicalMaterial({
      color: 0xcdbbff, metalness: 0, roughness: 0.05, transmission: 1, thickness: 1.1, ior: 1.45,
      attenuationColor: new THREE.Color(0x8f6cff), attenuationDistance: 3.2,
      iridescence: 0.55, iridescenceIOR: 1.3, clearcoat: 1, clearcoatRoughness: 0.05,
      envMap, envMapIntensity: 1.7,
    });
  }
  return new THREE.MeshStandardMaterial({ color: tint, metalness: 0.5, roughness: 0.08, transparent: true, opacity: 0.58, envMap, envMapIntensity: 2 });
}

export const glowLine = (color = 0xb48cff, opacity = 0.9) =>
  new THREE.LineBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false });

export const additive = (color: number, opacity: number) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });

// Yumshoq nur (volumetric-glow) uchun radial gradient tekstura
export function radialTexture(inner = "rgba(170,120,255,0.9)", outer = "rgba(170,120,255,0)") {
  const c = document.createElement("canvas"); c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, inner); grad.addColorStop(1, outer);
  g.fillStyle = grad; g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
