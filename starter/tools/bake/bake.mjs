// bake.mjs - works out how light falls in the scene and stores it in one picture. No Blender, no graphics card needed.
//
//   npm run bake                 final quality
//   npm run bake -- --quick      a draft in seconds, while you are still moving things around
//   npm run bake -- --spp 256    more samples per point (less noise, more time)
//
// It writes public/light/stage.webp (three lights in the red, green and blue channels) and public/light/stage.json.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Worker } from 'node:worker_threads';
import sharp from 'sharp';
import { buildStage, SURFACES, SKIES, MODELS, MAP_SIZE } from '../../src/scene/stage.js';
import { materialOf } from '../../src/engine/kit.js';
import { openScene } from './scene.mjs';
import { partsOf } from '../lib/glb.mjs';

const here = path.dirname(fileURLToPath(import.meta.url)),
  out = path.join(here, '../../public/light');
const arg = (n, d) => {
  const i = process.argv.indexOf('--' + n);
  return i < 0 ? d : process.argv[i + 1] && !process.argv[i + 1].startsWith('--') ? process.argv[i + 1] : true;
};
const quick = arg('quick', false),
  S = +arg('size', quick ? 1024 : MAP_SIZE),
  spp = +arg('spp', quick ? 16 : 96),
  bounces = +arg('bounces', 5),
  threads = +arg('threads', Math.max(1, os.cpus().length)),
  t0 = performance.now();
const secs = () => ((performance.now() - t0) / 1000).toFixed(1) + 's',
  say = (...a) => console.log(...a);

// ---- 1. the same geometry the page builds
const { kit, lamps, stamp } = buildStage();
for (const [name, b] of kit.parts)
  if (b.P.some((v) => !Number.isFinite(v))) {
    console.error(
      `A shape made of "${name}" contains an impossible number (NaN). Look for a division by zero or a missing value in the code that builds it.`,
    );
    process.exit(1);
  }
kit.pack(S, 2);
if (!kit.rects) {
  console.error(
    `The scene has ${kit.charts.length} separate surfaces and they do not fit a ${S} px map. Use a bigger map or lower the detail: k.use('name', .5)`,
  );
  process.exit(1);
}
const stats = kit.stats(),
  names = Object.keys(SURFACES),
  unknown = [...kit.parts.keys()].filter((m) => m !== 'default' && !SURFACES[materialOf(m)]);
if (unknown.length) {
  console.error('These materials are used in the scene but missing from SURFACES in src/scene/stage.js: ' + unknown.join(', '));
  process.exit(1);
}
say(
  `scene: ${stats.tris.toLocaleString('en')} triangles, ${stats.charts.toLocaleString('en')} surfaces, ${lamps.length} lamps. Map ${S} px, ${stats.texelsPerMetre} dots per metre at full detail`,
);

// ---- 2. which point of the scene does every dot of the map belong to?
const parts = kit.build(S),
  slot = new Int32Array(S * S).fill(-1),
  chart = new Int32Array(S * S),
  miss = new Float32Array(S * S).fill(9);
for (const [i, [x, y, w, h]] of kit.rects.entries()) for (let b = y; b < y + h; b++) chart.fill(i + 1, b * S + x, b * S + x + w);
let cap = 1 << 20,
  tex = new Float32Array(cap * 12),
  n = 0;
const pos = [],
  idx = [],
  mat = [];
let base = 0,
  pixel = [];
const put = (o, m, A, B, C, NA, NB, NC, u, v, w, X, Y) => {
  for (let k = 0; k < 3; k++) {
    tex[o + k] = A[k] * u + B[k] * v + C[k] * w;
    tex[o + 3 + k] = NA[k] * u + NB[k] * v + NC[k] * w;
    tex[o + 6 + k] = X[k];
    tex[o + 9 + k] = Y[k];
  }
  const l = Math.hypot(tex[o + 3], tex[o + 4], tex[o + 5]) || 1;
  tex[o + 3] /= l;
  tex[o + 4] /= l;
  tex[o + 5] /= l;
};
for (const pass of [0, 1])
  for (const [name, p] of Object.entries(parts)) {
    if (name === 'default' || SURFACES[materialOf(name)].skip) continue;
    const id = names.indexOf(materialOf(name)),
      T = p.idx.length / 3;
    if (!pass) {
      for (const q of p.pos) pos.push(q);
      for (const q of p.idx) idx.push(q + base);
      for (let t = 0; t < T; t++) mat.push(id);
      base += p.pos.length / 3;
    }
    const at = (a, i, s) => [a[i * s], a[i * s + 1], a[i * s + 2]];
    for (let t = 0; t < T; t++) {
      const i = p.idx[t * 3],
        j = p.idx[t * 3 + 1],
        k = p.idx[t * 3 + 2],
        ax = p.uv2[i * 2] * S,
        ay = p.uv2[i * 2 + 1] * S,
        bx = p.uv2[j * 2] * S,
        by = p.uv2[j * 2 + 1] * S,
        cx = p.uv2[k * 2] * S,
        cy = p.uv2[k * 2 + 1] * S,
        det = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay);
      if (Math.abs(det) < 1e-9) continue;
      const A = at(p.pos, i, 3),
        B = at(p.pos, j, 3),
        C = at(p.pos, k, 3),
        NA = at(p.nrm, i, 3),
        NB = at(p.nrm, j, 3),
        NC = at(p.nrm, k, 3),
        X = [0, 1, 2].map((q) => ((B[q] - A[q]) * (cy - ay) - (C[q] - A[q]) * (by - ay)) / det),
        Y = [0, 1, 2].map((q) => ((C[q] - A[q]) * (bx - ax) - (B[q] - A[q]) * (cx - ax)) / det);
      const g = pass ? 1 : 0,
        x0 = Math.max(0, Math.floor(Math.min(ax, bx, cx)) - g),
        x1 = Math.min(S - 1, Math.ceil(Math.max(ax, bx, cx)) + g),
        y0 = Math.max(0, Math.floor(Math.min(ay, by, cy)) - g),
        y1 = Math.min(S - 1, Math.ceil(Math.max(ay, by, cy)) + g),
        own = chart[Math.min(S - 1, Math.floor((ay + by + cy) / 3)) * S + Math.min(S - 1, Math.floor((ax + bx + cx) / 3))];
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const q = y * S + x;
          if (chart[q] !== own) continue;
          const px = x + 0.5,
            py = y + 0.5;
          let v = ((px - ax) * (cy - ay) - (cx - ax) * (py - ay)) / det,
            w = ((bx - ax) * (py - ay) - (px - ax) * (by - ay)) / det,
            u = 1 - v - w;
          if (u >= -1e-6 && v >= -1e-6 && w >= -1e-6) {
            if (!pass && slot[q] < 0) {
              if (n === cap) {
                cap *= 2;
                const b = new Float32Array(cap * 12);
                b.set(tex);
                tex = b;
              }
              put(n * 12, 0, A, B, C, NA, NB, NC, u, v, w, X, Y);
              slot[q] = n++;
              miss[q] = 0;
            }
            continue;
          }
          if (!pass || miss[q] === 0) continue; // the thin edge: dots whose centre just misses every triangle
          u = Math.max(0, u);
          v = Math.max(0, v);
          w = Math.max(0, w);
          const s = u + v + w;
          u /= s;
          v /= s;
          w /= s;
          const d = Math.hypot(ax * u + bx * v + cx * w - px, ay * u + by * v + cy * w - py);
          if (d > 1.1 || d >= miss[q]) continue;
          miss[q] = d;
          if (slot[q] < 0) {
            if (n === cap) {
              cap *= 2;
              const b = new Float32Array(cap * 12);
              b.set(tex);
              tex = b;
            }
            slot[q] = n++;
          }
          put(slot[q] * 12, 0, A, B, C, NA, NB, NC, u, v, w, [0, 0, 0], [0, 0, 0]);
        }
    }
  }
// models from outside: they throw shadows, and every corner point of theirs gets its own light
const guests = [];
for (const m of MODELS.filter((m) => !m.live)) {
  const { parts: P } = await partsOf(path.join(here, '../../public', m.file), m),
    id = names.length + guests.length;
  for (const p of P)
    if (!p.clear) {
      for (const q of p.pos) pos.push(q);
      for (const q of p.idx) idx.push(q + base);
      for (let t = 0; t < p.idx.length / 3; t++) mat.push(id);
      base += p.pos.length / 3;
    }
  const count = P.reduce((a, p) => a + p.pos.length / 3, 0),
    T = new Float32Array(count * 12),
    near = [];
  let o = 0;
  for (const p of P) {
    for (let i = 0; i < p.pos.length / 3; i++)
      for (let k = 0; k < 3; k++) {
        T[(o + i) * 12 + k] = p.pos[i * 3 + k];
        T[(o + i) * 12 + 3 + k] = p.nrm[i * 3 + k];
      }
    for (let i = 0; i < p.idx.length; i += 3)
      for (let k = 0; k < 3; k++) near.push(o + p.idx[i + k], o + p.idx[i + ((k + 1) % 3)]);
    o += p.pos.length / 3;
  }
  guests.push({ ...m, count, T, near });
  say(
    `model ${m.name}: ${(P.reduce((a, p) => a + p.idx.length, 0) / 3).toLocaleString('en')} triangles, ${count.toLocaleString('en')} corner points`,
  );
}
say(`${secs()}  ${n.toLocaleString('en')} points to light, ${((n / S / S) * 100).toFixed(0)}% of the map in use`);

// ---- 3. trace, on every core
const KIND = { ball: 0, panel: 1, spot: 2 },
  lampData = new Float32Array(Math.max(1, lamps.length) * 16),
  skies = new Float32Array(24);
lamps.forEach((l, i) => {
  const a = l.u || l.aim || [0, 0, 0],
    b = l.v || [0, 0, 0];
  lampData.set([KIND[l.kind], l.set, ...l.at, l.r || 0, ...a, ...b, l.power, l.inner ?? 1, l.outer ?? 0, 0], i * 16);
});
SKIES.forEach((s, i) => {
  if (!s) return;
  const d = s.to || [0, 1, 0],
    l = Math.hypot(...d);
  skies.set([s.up, s.side, s.down, s.glow || 0, d[0] / l, d[1] / l, d[2] / l, s.tight || 0], i * 8);
});
const scene = {
  pos: new Float32Array(pos),
  idx: new Uint32Array(idx),
  mat: new Uint32Array(mat),
  back: new Float32Array([...names.map((m) => SURFACES[m].back || 0), ...guests.map((m) => m.back ?? 0.3)]),
  soak: new Float32Array([...names.map((m) => SURFACES[m].soak || 0), ...guests.map(() => 0)]),
  both: new Uint32Array([...names.map((m) => (SURFACES[m].both ? 1 : 0)), ...guests.map(() => 1)]),
  lamps: lampData,
  skies,
};
const wasm = await WebAssembly.compile(fs.readFileSync(path.join(here, 'tracer.wasm')));
let rays = 0;
async function trace(points, count, samples) {
  const texels = new SharedArrayBuffer(count * 48),
    result = new SharedArrayBuffer(count * 28),
    next = new SharedArrayBuffer(4);
  new Float32Array(texels).set(points.subarray(0, count * 12));
  let done = 0,
    shown = 0;
  await Promise.all(
    Array.from(
      { length: threads },
      () =>
        new Promise((ok, no) => {
          const w = new Worker(new URL('./worker.mjs', import.meta.url), {
            workerData: { wasm, scene, texels, out: result, next, count, chunk: 2048, spp: samples, bounces, seed: 1 },
          });
          w.on('message', (m) => {
            if (m.rays) {
              rays += m.rays;
              return;
            }
            done += m;
            const p = Math.floor((done / count) * 10);
            if (p > shown) {
              shown = p;
              say(`${secs()}  ${p * 10}%`);
            }
          });
          w.on('error', no);
          w.on('exit', ok);
        }),
    ),
  );
  return new Float32Array(result);
}
const R = await trace(tex, n, spp);
for (const g of guests) {
  say(`${secs()}  light for the model ${g.name}`);
  g.R = await trace(g.T, g.count, spp * 4);
}
say(`${secs()}  ${(rays / 1e6).toFixed(0)} million rays on ${threads} threads`);

// ---- 4. clean up: fill dots that sit inside another object, take out the noise, spread colour over the edges
const t = await openScene(wasm),
  N = S * S,
  val = t.alloc(N * 12),
  vr = t.alloc(N * 12),
  geo = t.alloc(N * 24),
  idp = t.alloc(N * 4),
  ta = t.alloc(N * 12),
  tb = t.alloc(N * 12),
  F = t.f32(),
  D = t.u32().subarray(idp >> 2, (idp >> 2) + N),
  V = F.subarray(val >> 2, (val >> 2) + N * 3);
let buried = 0;
D.fill(0);
for (let q = 0; q < N; q++) {
  const s = slot[q];
  if (s < 0) continue;
  const o = s * 7;
  if (R[o + 6] > 0.3) {
    buried++;
    continue;
  }
  D[q] = chart[q];
  for (let c = 0; c < 3; c++) {
    V[q * 3 + c] = R[o + c];
    F[(vr >> 2) + q * 3 + c] = Math.max(0, R[o + 3 + c] - R[o + c] ** 2) / spp;
  }
  for (let c = 0; c < 6; c++) F[(geo >> 2) + q * 6 + c] = tex[s * 12 + c];
}
if (!arg('raw', false)) t.x.denoise(val, vr, geo, idp, ta, tb, S, S, 5, 2.2);
const have = new Uint8Array(N);
for (let q = 0; q < N; q++) have[q] = D[q] ? 1 : 0;
const seep = (same, turns) => {
  for (let k = 0; k < turns; k++) {
    const add = [];
    for (let y = 0; y < S; y++)
      for (let x = 0; x < S; x++) {
        const q = y * S + x;
        if (have[q] || (same && !chart[q])) continue;
        let a = 0,
          b = 0,
          c = 0,
          m = 0;
        for (let j = -1; j <= 1; j++)
          for (let i = -1; i <= 1; i++) {
            const X = x + i,
              Y = y + j;
            if (X < 0 || Y < 0 || X >= S || Y >= S) continue;
            const p = Y * S + X;
            if (!have[p] || (same && chart[p] !== chart[q])) continue;
            a += V[p * 3];
            b += V[p * 3 + 1];
            c += V[p * 3 + 2];
            m++;
          }
        if (m) add.push(q, a / m, b / m, c / m);
      }
    if (!add.length) break;
    for (let i = 0; i < add.length; i += 4) {
      const q = add[i];
      V[q * 3] = add[i + 1];
      V[q * 3 + 1] = add[i + 2];
      V[q * 3 + 2] = add[i + 3];
      have[q] = 1;
    }
  }
};
seep(true, 48);
seep(false, 3);

// ---- 5. store: square root of the light, so that dark corners keep their detail in eight bits
const max = [0, 1, 2].map((c) => {
    const a = [];
    for (let q = 0; q < N; q += 3) if (D[q]) a.push(V[q * 3 + c]);
    a.sort((x, y) => x - y);
    return Math.max(1e-3, a[Math.floor(a.length * 0.9992)] * Math.PI);
  }),
  img = Buffer.alloc(N * 3);
for (let q = 0; q < N * 3; q++) img[q] = Math.min(255, Math.sqrt((Math.max(0, V[q]) * Math.PI) / max[q % 3]) * 255 + 0.5);
fs.mkdirSync(out, { recursive: true });
for (const g of guests) {
  // even out the last noise between neighbours, then store like the map: square root, eight bits
  let v = new Float32Array(g.count * 3);
  for (let i = 0; i < g.count; i++) for (let c = 0; c < 3; c++) v[i * 3 + c] = g.R[i * 7 + c];
  {
    const s = v.slice(),
      w = new Float32Array(g.count).fill(1);
    for (let e = 0; e < g.near.length; e += 2) {
      const a = g.near[e],
        b = g.near[e + 1];
      if (g.T[a * 12 + 3] * g.T[b * 12 + 3] + g.T[a * 12 + 4] * g.T[b * 12 + 4] + g.T[a * 12 + 5] * g.T[b * 12 + 5] < 0.8)
        continue;
      for (let c = 0; c < 3; c++) {
        s[a * 3 + c] += v[b * 3 + c];
        s[b * 3 + c] += v[a * 3 + c];
      }
      w[a]++;
      w[b]++;
    }
    for (let i = 0; i < s.length; i++) s[i] /= w[Math.floor(i / 3)];
    v = s;
  }
  fs.writeFileSync(
    path.join(out, g.name + '.bin'),
    Buffer.from(v.map((x, i) => Math.min(255, Math.sqrt((Math.max(0, x) * Math.PI) / max[i % 3]) * 255 + 0.5))),
  );
}
const file = path.join(out, 'stage.webp');
await sharp(img, { raw: { width: S, height: S, channels: 3 } })
  .webp({ quality: 90, smartSubsample: true, effort: 5 })
  .toFile(file);
// version: changes with every new light and every new model file, so that no browser mixes an old file with a new one
const sum = createHash('sha1').update(fs.readFileSync(file));
for (const g of guests) sum.update(fs.readFileSync(path.join(out, g.name + '.bin')));
for (const m of MODELS) sum.update(fs.readFileSync(path.join(here, '../../public', m.file)));
fs.writeFileSync(
  path.join(out, 'stage.json'),
  JSON.stringify({
    size: S,
    max: max.map((v) => +v.toFixed(4)),
    hash: stamp,
    version: sum.digest('hex').slice(0, 10),
    spp,
    layout: kit.rects.flat().map(Number),
  }),
);
if (arg('png', false))
  await sharp(img, { raw: { width: S, height: S, channels: 3 } })
    .png()
    .toFile(path.join(out, 'stage.png'));
say(
  `${secs()}  done: public/light/stage.webp, ${(fs.statSync(file).size / 1024).toFixed(0)} KB. Brightest lamps ${max[0].toFixed(2)}, sky ${max[1].toFixed(2)}, glow ${max[2].toFixed(2)}. ${buried ? buried.toLocaleString('en') + ' hidden dots filled.' : ''}`,
);
