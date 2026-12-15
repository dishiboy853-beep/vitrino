import * as THREE from "three";
import { BEVEL, DEPTH, V_OUTLINE, centroid, extrude, smallCrystalGeometry, vPieces } from "./geometry";
import { additive, glassMaterial, glowLine, makeEnvironment, radialTexture } from "./materials";
import { createParticles } from "./particles";
import { SETTINGS, type Quality, type QualitySettings } from "./quality";
import { DURATION, phase } from "./timeline";

export type Input = { px: number; py: number; dragX: number; dragY: number; zoom: number; lift: number; scroll: number; pointerNdc: THREE.Vector2 | null; pointerPower: number };

type Fragment = { mesh: THREE.Mesh; edges: THREE.LineSegments; dir: THREE.Vector3; axis: THREE.Vector3; spin: number; home: THREE.Vector3 };

export class CrystalScene {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(32, 1, 0.1, 60);
  private s: QualitySettings;
  private env: THREE.Texture;
  private glass: THREE.Material;
  private v = new THREE.Group();            // butun V (+ qirralar)
  private frag = new THREE.Group();          // parchalar
  private fragments: Fragment[] = [];
  private rig = new THREE.Group();           // V + parchalar harakati
  private vEdges!: THREE.LineSegments;
  private edgeMat = glowLine();
  private anchors: THREE.Object3D[] = [];
  private _v = new THREE.Vector3();
  /** Orbitadagi 4 ta nuqtaning ekrandagi o'rni: x,y (-1..1), z chuqurlik (kichik = yaqin) */
  labelPoints(): { x: number; y: number; z: number }[] {
    this.scene.updateMatrixWorld(true);
    return this.anchors.map((a) => { a.getWorldPosition(this._v); const d = this._v.z; this._v.project(this.camera); return { x: this._v.x, y: this._v.y, z: d }; });
  }
  private rings: { pivot: THREE.Group; mesh: THREE.Mesh; bead: THREE.Mesh; speed: number }[] = [];
  private smalls: { mesh: THREE.Mesh; edges: THREE.LineSegments; seed: number }[] = [];
  private halo: THREE.Sprite;
  private platform = new THREE.Group();
  private pulses: THREE.Mesh[] = [];
  private ripple: THREE.Mesh;
  private wave: THREE.Mesh;
  private rays: THREE.LineSegments;
  private lights: THREE.PointLight[] = [];
  private particles: ReturnType<typeof createParticles>;
  private disposables: { dispose(): void }[] = [];
  private activeParticles: number;

  private t = 0;
  private rippleT = 99;
  private pulseEnergy = 0;
  private tf = -1;           // transformatsiya vaqti (soniya), -1 = faol emas
  private superMode = false;
  private activations = 0;
  private dragX = 0; private dragY = 0;
  private raycast = new THREE.Raycaster();
  private plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  private hit = new THREE.Vector3();
  quality: Quality;

  constructor(renderer: THREE.WebGLRenderer, quality: Quality) {
    this.quality = quality; this.s = SETTINGS[quality];
    this.env = makeEnvironment(renderer);
    this.glass = glassMaterial(this.s, this.env);
    this.scene.add(this.rig); this.rig.add(this.v, this.frag);
    this.camera.position.set(0, 0.25, 7.2);

    // --- Asosiy V
    const vGeo = extrude(V_OUTLINE);
    const vMesh = new THREE.Mesh(vGeo, this.glass);
    this.vEdges = new THREE.LineSegments(new THREE.EdgesGeometry(vGeo, 22), this.edgeMat);
    this.v.add(vMesh, this.vEdges);
    this.disposables.push(vGeo);

    // --- Parchalar (transformatsiya)
    const pieces = vPieces();
    pieces.forEach((poly, i) => {
      const [cx, cy] = centroid(poly);
      const g = extrude(poly.map(([x, y]) => [x - cx, y - cy] as [number, number]), DEPTH, BEVEL * 0.8);
      const mesh = new THREE.Mesh(g, this.glass);
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(g, 22), this.edgeMat);
      mesh.add(edges); mesh.position.set(cx, cy, 0);
      const dir = new THREE.Vector3(cx * 1.4 + (Math.random() - 0.5) * 1.2, cy * 1.1 + (Math.random() - 0.3) * 1.4, (Math.random() - 0.5) * 2.4).normalize().multiplyScalar(1.15 + Math.random() * 0.8);
      this.fragments.push({ mesh, edges, dir, axis: new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).normalize(), spin: 1.2 + Math.random() * 2, home: mesh.position.clone() });
      this.frag.add(mesh); this.disposables.push(g);
      void i;
    });
    this.frag.visible = false;

    // --- Nur (halo)
    const haloTex = radialTexture("rgba(150,100,255,0.55)", "rgba(80,50,220,0)");
    this.disposables.push(haloTex);
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: haloTex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.8 }));
    this.halo.scale.set(6, 5, 1); this.halo.position.z = -0.8; this.rig.add(this.halo);

    // --- Orbital halqalar
    const seg = this.s.ringSegments;
    [{ r: 2.15, tilt: [1.15, 0.2, 0.35], speed: 0.32, col: 0x9a6bff }, { r: 2.6, tilt: [1.38, -0.35, -0.55], speed: -0.22, col: 0x4aa3ff }].forEach((c) => {
      const pivot = new THREE.Group(); pivot.rotation.set(c.tilt[0], c.tilt[1], c.tilt[2]);
      const g1 = new THREE.TorusGeometry(c.r, 0.014, 8, seg), g2 = new THREE.TorusGeometry(c.r, 0.07, 8, seg);
      const mesh = new THREE.Mesh(g1, additive(c.col, 0.95)); mesh.add(new THREE.Mesh(g2, additive(c.col, 0.1)));
      const bead = new THREE.Mesh(new THREE.SphereGeometry(0.06, 12, 12), additive(0xffffff, 1)); bead.position.set(c.r, 0, 0); mesh.add(bead);
      // qo'shimcha yorug' nuqtalar (orbita bo'ylab yuradi) + yozuv langarlari
      const gt = radialTexture("rgba(255,255,255,0.95)", "rgba(150,100,255,0)"); this.disposables.push(gt);
      [0, 1, 2].forEach((k) => {
        const a = (k * Math.PI * 2) / 3 + (c.r > 2.3 ? 0.9 : 0.2);
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: gt, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0.95, color: c.col }));
        sp.scale.set(0.42, 0.42, 1); sp.position.set(Math.cos(a) * c.r, Math.sin(a) * c.r, 0); mesh.add(sp);
      });
      [0.5, 0.5 + Math.PI].forEach((off) => {
        const an = new THREE.Object3D(); an.position.set(Math.cos(off + (c.r > 2.3 ? 1.1 : 0)) * c.r, Math.sin(off + (c.r > 2.3 ? 1.1 : 0)) * c.r, 0); mesh.add(an); this.anchors.push(an);
      });
      pivot.add(mesh); this.rig.add(pivot); this.rings.push({ pivot, mesh, bead, speed: c.speed });
      this.disposables.push(g1, g2);
    });

    // --- Uchta kichik kristall
    const sg = smallCrystalGeometry(); this.disposables.push(sg);
    for (let i = 0; i < 3; i++) {
      const mesh = new THREE.Mesh(sg, glassMaterial({ ...this.s, transmission: false }, this.env, [0x9a7bff, 0x6aa8ff, 0xc77bff][i]));
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(sg), this.edgeMat); mesh.add(edges);
      this.rig.add(mesh); this.smalls.push({ mesh, edges, seed: i * 2.1 });
    }

    // --- Platforma + energiya impulslari
    this.platform.position.y = -1.55;
    const base = new THREE.Mesh(new THREE.CylinderGeometry(1.55, 1.7, 0.1, 64), new THREE.MeshStandardMaterial({ color: 0x1a0f40, metalness: 0.85, roughness: 0.28, envMap: this.env, envMapIntensity: 1.4 }));
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.9, 64), additive(0x7c4dff, 0.22)); disc.rotation.x = -Math.PI / 2; disc.position.y = 0.07;
    this.platform.add(base, disc);
    [1.25, 1.5].forEach((r) => { const m = new THREE.Mesh(new THREE.RingGeometry(r, r + 0.02, 96), additive(0xb48cff, 0.8)); m.rotation.x = -Math.PI / 2; m.position.y = 0.075; this.platform.add(m); this.disposables.push(m.geometry); });
    for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 96), additive(0xc4a0ff, 0.6)); m.rotation.x = -Math.PI / 2; m.position.y = 0.08; this.platform.add(m); this.pulses.push(m); this.disposables.push(m.geometry); }
    this.scene.add(this.platform);
    this.disposables.push(base.geometry, disc.geometry);

    // --- Pulse ripple, energiya to'lqini, nurlar (easter egg)
    this.ripple = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 96), additive(0xd9c6ff, 0)); this.ripple.position.z = 0.4; this.rig.add(this.ripple);
    this.wave = new THREE.Mesh(new THREE.RingGeometry(0.97, 1, 128), additive(0x9a6bff, 0)); this.wave.position.z = 0.1; this.rig.add(this.wave);
    const rp: number[] = []; for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; rp.push(Math.cos(a) * 0.4, Math.sin(a) * 0.4, 0, Math.cos(a) * (i % 2 ? 2.4 : 3.4), Math.sin(a) * (i % 2 ? 2.4 : 3.4), 0); }
    const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.Float32BufferAttribute(rp, 3));
    this.rays = new THREE.LineSegments(rg, glowLine(0xe6d8ff, 0)); this.rays.visible = false; this.rig.add(this.rays);
    this.disposables.push(this.ripple.geometry, this.wave.geometry, rg);

    // --- Yoritish
    const L = (c: number, i: number, p: [number, number, number]) => { const l = new THREE.PointLight(c, i, 14, 1.6); l.position.set(...p); this.scene.add(l); this.lights.push(l); };
    L(0x7c4dff, 38, [-3, 2.5, 4]); L(0x2f8bff, 30, [3.5, 0.5, 3.5]); L(0xd16bff, 26, [0, -2.5, 3]); L(0xffffff, 14, [0, 3, 5]);
    this.scene.add(new THREE.AmbientLight(0x3a2a80, 0.6));

    // --- Zarralar
    this.activeParticles = this.s.particles;
    this.particles = createParticles(this.s.particles);
    this.scene.add(this.particles.points);
  }

  setActiveParticles(n: number) { this.activeParticles = n; }
  setQuality(q: Quality, renderer: THREE.WebGLRenderer) {
    if (q === this.quality) return;
    this.quality = q; this.s = SETTINGS[q];
    const old = this.glass; this.glass = glassMaterial(this.s, this.env);
    this.v.children.forEach((c) => { if ((c as THREE.Mesh).isMesh) (c as THREE.Mesh).material = this.glass; });
    this.fragments.forEach((f) => (f.mesh.material = this.glass));
    old.dispose(); this.activeParticles = Math.min(this.activeParticles, this.s.particles);
    void renderer;
  }

  resize(w: number, h: number) {
    this.camera.aspect = w / h;
    this.camera.userData.baseZ = this.camera.aspect < 1 ? 7.2 / Math.max(0.62, this.camera.aspect) * 0.9 : 7.2;
    this.camera.updateProjectionMatrix();
  }

  // Bosish: energiya to'lqini
  pulse() { this.rippleT = 0; this.pulseEnergy = 1; }
  get busy() { return this.tf >= 0; }
  transform() {
    if (this.tf >= 0) return;
    this.activations++;
    this.superMode = this.activations % 3 === 0; // 3-marta — yashirin VITRINO effekti
    this.tf = 0; this.rays.visible = this.superMode;
  }

  update(dt: number, inp: Input) {
    dt = Math.min(dt, 0.05); this.t += dt;
    const t = this.t;
    let ph = phase(0);
    if (this.tf >= 0) { this.tf += dt; const k = this.tf / (this.superMode ? DURATION * 1.25 : DURATION); ph = phase(k); if (k >= 1) { this.tf = -1; this.superMode = false; this.rays.visible = false; ph = phase(0); } }
    const boost = this.superMode ? 1.9 : 1;

    // Qo'ldan aylantirish: sekin asl holatga qaytadi
    this.dragX += inp.dragX; this.dragY += inp.dragY; inp.dragX = inp.dragY = 0;
    this.dragX *= 1 - Math.min(1, dt * 0.45); this.dragY *= 1 - Math.min(1, dt * 0.45);
    this.dragY = Math.max(-0.7, Math.min(0.7, this.dragY));

    // --- V harakati: suzish + yon tomonga yumshoq aylanish
    const sway = Math.sin(t * 0.42) * 0.38, tilt = Math.sin(t * 0.31) * 0.07;
    const scroll = inp.scroll;
    this.rig.position.set(0, 0.15 + Math.sin(t * 0.9) * 0.12 + scroll * 0.9, -scroll * 1.2);
    this.rig.rotation.set(tilt + this.dragY + inp.py * 0.1 + scroll * 0.35, sway + this.dragX + inp.px * 0.28, 0);
    if (this.tf >= 0 && ph.glow > 0.02 && ph.scatter < 0.05) { this.rig.position.x = Math.sin(t * 60) * 0.012 * ph.glow; }

    // --- Qirralar yorug'ligi
    const idleGlow = 0.55 + Math.sin(t * 1.4) * 0.12 + this.pulseEnergy * 0.5;
    const glow = Math.min(1.6, idleGlow + ph.glow * 0.9 * boost + ph.burst * 1.2);
    this.edgeMat.opacity = Math.min(1, glow);
    this.edgeMat.color.setHSL(0.74 + Math.sin(t * 0.6) * 0.03, 0.85, 0.62 + Math.min(0.3, ph.glow * 0.25 + ph.burst * 0.3));
    (this.halo.material as THREE.SpriteMaterial).opacity = 0.55 + glow * 0.45 + ph.burst * 0.5;
    this.halo.scale.set(5.6 + glow * 0.9, 4.6 + glow * 0.8, 1);

    // --- Parchalar / butun V
    const showFrag = ph.fragments;
    this.frag.visible = showFrag; this.v.visible = !showFrag;
    if (showFrag) {
      this.fragments.forEach((f, i) => {
        const w = Math.sin(t * 1.1 + i) * 0.12 * ph.scatter;
        f.mesh.position.copy(f.home).addScaledVector(f.dir, ph.scatter).add(new THREE.Vector3(0, w, 0));
        f.mesh.quaternion.setFromAxisAngle(f.axis, f.spin * ph.scatter * 2.4 + t * 0.6 * ph.scatter);
      });
    }

    // --- Halqalar
    this.rings.forEach((r, i) => {
      r.mesh.rotation.z += dt * r.speed * (1 + ph.orbitSync * 1.8 + this.pulseEnergy * 1.2);
      r.pivot.rotation.x += (Math.sin(t * 0.2 + i) * 0.0006) + inp.py * 0.0008 + scroll * 0.002 * (i ? -1 : 1);
      (r.mesh.material as THREE.MeshBasicMaterial).opacity = 0.7 + glow * 0.3;
    });

    // --- Kichik kristallar: mustaqil suzish yoki sinxron orbita
    this.smalls.forEach((c, i) => {
      const free = new THREE.Vector3(Math.cos(t * 0.35 + c.seed) * (2.5 + i * 0.25), Math.sin(t * 0.55 + c.seed * 1.3) * 1.1 + (i - 1) * 0.5, Math.sin(t * 0.35 + c.seed) * 1.2);
      const a = t * 1.1 * (this.superMode ? 1.8 : 1) + (i * Math.PI * 2) / 3;
      const sync = new THREE.Vector3(Math.cos(a) * 2.7, Math.sin(a * 0.5) * 0.35, Math.sin(a) * 2.7);
      c.mesh.position.copy(free).lerp(sync, ph.orbitSync);
      c.mesh.rotation.set(t * 0.8 + c.seed, t * 0.6, t * 0.4);
    });

    // --- Platforma impulslari
    this.pulses.forEach((p, i) => {
      const k = (t * 0.32 + i * 0.5) % 1;
      p.scale.setScalar(0.7 + k * 1.2); (p.material as THREE.MeshBasicMaterial).opacity = (1 - k) * (0.5 + ph.glow * 0.5);
    });

    // --- Ripple (bosish) + to'lqin (transformatsiya) + nurlar
    this.rippleT += dt;
    const rk = this.rippleT / 1.1;
    this.ripple.visible = rk < 1; this.ripple.scale.setScalar(0.4 + rk * 3.4); (this.ripple.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - rk) * 0.9);
    this.wave.visible = ph.wave > 0; this.wave.scale.setScalar(0.5 + ph.wave * 7); (this.wave.material as THREE.MeshBasicMaterial).opacity = Math.max(0, (1 - ph.wave) * 0.9);
    if (this.rays.visible) { this.rays.rotation.z += dt * 0.9; this.rays.scale.setScalar(0.4 + ph.glow * 1.1 + ph.burst * 1.4); (this.rays.material as THREE.LineBasicMaterial).opacity = Math.min(1, ph.glow * 0.7 + ph.burst); }
    this.pulseEnergy = Math.max(0, this.pulseEnergy - dt * 1.6);

    // --- Yorug'lik: facet bo'ylab harakatlanuvchi nur
    this.lights[1].position.set(Math.cos(t * 0.7) * 4, Math.sin(t * 0.5) * 1.8, 3.2 + Math.sin(t * 0.4));
    this.lights[0].position.x = -3 + Math.sin(t * 0.3) * 1.2;
    this.lights.forEach((l, i) => { l.intensity = [38, 30, 26, 14][i] * (1 + ph.glow * 0.8 * boost + this.pulseEnergy * 0.6 + ph.burst * 2.2); });

    // --- Kamera: parallax, zoom, scroll
    const baseZ = (this.camera.userData.baseZ as number | undefined) ?? 7.2;
    const tz = baseZ * inp.zoom + scroll * 1.8, tx = inp.px * 0.7, ty = 0.25 + inp.lift + inp.py * -0.35 - scroll * 0.4;
    this.camera.position.x += (tx - this.camera.position.x) * Math.min(1, dt * 3);
    this.camera.position.y += (ty - this.camera.position.y) * Math.min(1, dt * 3);
    this.camera.position.z += (tz - this.camera.position.z) * Math.min(1, dt * 3);
    this.camera.lookAt(0, 0, 0);

    // --- Zarralar
    let pointer: THREE.Vector3 | null = null;
    if (inp.pointerNdc) { this.raycast.setFromCamera(inp.pointerNdc, this.camera); if (this.raycast.ray.intersectPlane(this.plane, this.hit)) pointer = this.hit; }
    this.particles.update(dt, pointer, inp.pointerPower, ph.charge, this.activeParticles);
  }

  dispose() {
    this.disposables.forEach((d) => d.dispose());
    this.glass.dispose(); this.env.dispose(); this.edgeMat.dispose(); this.particles.dispose();
    this.scene.traverse((o) => { const m = o as THREE.Mesh; (m.material as THREE.Material | undefined)?.dispose?.(); });
  }
}
