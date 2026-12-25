// consist.js - couples engine, tender and carriages into one train on the curve, and keeps wheels and rods turning.
import * as THREE from 'three';
import * as TR from './train.js';
import { R } from './outside.js';
export const OFFSETS = { engine: 0, tender: -9.3, cars: [-24.5, -47.5, -70.5, -93.5, -116.5, -139.5] };
export const mesh = (part, mats, name, o = {}) => {
  const g = new THREE.Group();
  g.name = name;
  for (const [mat, b] of Object.entries(part)) {
    if (mat === 'default' || !b.idx.length) continue;
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.BufferAttribute(b.pos, 3));
    G.setAttribute('normal', new THREE.BufferAttribute(b.nrm, 3));
    G.setAttribute('uv', new THREE.BufferAttribute(b.uv, 2));
    if (b.uv2) G.setAttribute('uv1', new THREE.BufferAttribute(b.uv2, 2));
    G.setIndex(new THREE.BufferAttribute(b.idx, 1));
    const m = new THREE.Mesh(G, mats[mat] || mats.default);
    m.name = mat;
    if (!mats[mat]) console.warn('no material', mat);
    if (!o.noCast && !['glass', 'snow', 'letters', 'crystal', 'etched'].includes(mat)) m.layers.enable(3);
    g.add(m);
  }
  return g;
};
export function place(o, u) {
  const a = u / R,
    r = Math.sqrt(R * R - 7.35 * 7.35);
  o.position.set(r * Math.cos(a), 0, -r * Math.sin(a));
  o.rotation.y = a + Math.PI / 2;
  return o;
}
export class Train {
  constructor(kits, mats) {
    this.group = new THREE.Group();
    this.mats = mats;
    this.dist = 0;
    this.wheels = [];
    const B = (k) => k.build(k.size || 1024);
    this.cars = [];
    const F = (k) => k.pack(1024).build(1024);
    this.engine = place(mesh(F(kits.engine), kits.engineMats || mats, 'engine'), OFFSETS.engine);
    this.tender = place(mesh(F(kits.tender), kits.tenderMats || mats, 'tender'), OFFSETS.tender);
    this.group.add(this.engine, this.tender);
    const D = B(kits.drive),
      L = B(kits.lead),
      sides = [1, -1];
    this.drive = [];
    for (const s of sides)
      for (const x of TR.WHEELS.drive.x) {
        const m = mesh(D, mats, 'driver');
        m.position.set(x, TR.WHEELS.drive.r, s * 0.75);
        if (s < 0) m.rotation.y = Math.PI;
        m.userData.s = s;
        this.engine.add(m);
        this.drive.push(m);
      }
    this.rods = sides.map((s) => {
      const c = mesh(B(kits.rods.couple), mats, 'couple'),
        m = mesh(B(kits.rods.main), mats, 'main'),
        h = mesh(B(kits.rods.cross), mats, 'cross');
      this.engine.add(c, m, h);
      return { s, c, m, h };
    });
    this.L = kits.rods.L;
    // small wheels: one instanced set for the whole train
    this.small = [];
    const tmp = new THREE.Object3D();
    const wheelsOf = (veh, xs, r) => {
      for (const x of xs)
        for (const s of sides) {
          tmp.position.set(x, r, s * 0.75);
          tmp.rotation.set(0, s < 0 ? Math.PI : 0, 0);
          tmp.scale.setScalar(r / 0.47);
          tmp.updateMatrix();
          veh.updateMatrix();
          this.small.push({ m: veh.matrix.clone().multiply(tmp.matrix), s, r });
        }
    };
    wheelsOf(this.engine, TR.WHEELS.lead.x, 0.47);
    wheelsOf(this.tender, [-3.05, -1.35, 1.2, 2.9], 0.46);
    for (const u of OFFSETS.cars) {
      const o = place(new THREE.Object3D(), u);
      wheelsOf(o, [-8.55, -6.15, 6.15, 8.55], 0.46);
    }
    this.inst = Object.entries(L)
      .filter(([k, b]) => k !== 'default' && b.idx.length)
      .map(([k, b]) => {
        const G = new THREE.BufferGeometry();
        G.setAttribute('position', new THREE.BufferAttribute(b.pos, 3));
        G.setAttribute('normal', new THREE.BufferAttribute(b.nrm, 3));
        G.setAttribute('uv', new THREE.BufferAttribute(b.uv, 2));
        G.setIndex(new THREE.BufferAttribute(b.idx, 1));
        const m = new THREE.InstancedMesh(G, mats[k], this.small.length);
        m.frustumCulled = false;
        m.layers.enable(3);
        this.group.add(m);
        return m;
      });
    this.rot = new THREE.Matrix4();
    this.tmp = new THREE.Matrix4();
    this.set(0);
  }
  addCar(i, shell, roof, extra = []) {
    const g = place(new THREE.Group(), OFFSETS.cars[i]);
    g.add(shell);
    if (roof) g.add(roof);
    for (const e of extra) g.add(e);
    this.group.add(g);
    this.cars[i] = { group: g, shell, roof, extra };
    return this.cars[i];
  }
  // dist = metres travelled; also the angle of the whole train on its circle
  set(dist) {
    this.dist = dist;
    this.group.rotation.y = dist / R;
    const W = TR.WHEELS,
      a = -dist / W.drive.r,
      c = W.crank;
    for (const m of this.drive) m.rotation.z = m.userData.s > 0 ? a : -(a + Math.PI / 2) + Math.PI;
    for (const q of this.rods) {
      const f = q.s > 0 ? a : a + Math.PI / 2,
        px = W.drive.x[1] + c * Math.cos(f),
        py = W.drive.r + c * Math.sin(f),
        z = q.s;
      q.c.position.set(c * Math.cos(f), py, z * 0.985);
      q.c.rotation.x = q.s < 0 ? 0 : 0;
      q.c.scale.z = q.s;
      const y1 = 0.98,
        xh = px + Math.sqrt(this.L ** 2 - (py - y1) ** 2);
      q.m.position.set(px, py, z * 1.09);
      q.m.rotation.z = Math.atan2(y1 - py, xh - px);
      q.m.scale.z = q.s;
      q.h.position.set(xh, y1, z * 1.2);
    }
    this.small.forEach((w, i) => {
      this.rot.makeRotationZ(w.s > 0 ? -dist / w.r : dist / w.r);
      this.tmp.multiplyMatrices(w.m, this.rot);
      for (const m of this.inst) m.setMatrixAt(i, this.tmp);
    });
    for (const m of this.inst) m.instanceMatrix.needsUpdate = true;
  }
}
