// worker.mjs - one of several helpers that trace light for their share of the map.
import { parentPort, workerData } from 'node:worker_threads';
import { openScene } from './scene.mjs';

const { wasm, scene, texels, out, next, count, chunk, spp, bounces, seed } = workerData;
const t = await openScene(wasm, scene);
const src = new Float32Array(texels),
  dst = new Float32Array(out),
  ticket = new Int32Array(next);
const a = t.alloc(chunk * 48),
  b = t.alloc(chunk * 28);
let rays = 0;
for (;;) {
  const first = Atomics.add(ticket, 0, chunk);
  if (first >= count) break;
  const n = Math.min(chunk, count - first);
  t.f32().set(src.subarray(first * 12, (first + n) * 12), a >> 2);
  rays += t.x.bake(a, b, n, first, spp, bounces, seed);
  dst.set(t.f32().subarray(b >> 2, (b >> 2) + n * 7), first * 7);
  parentPort.postMessage(n);
}
parentPort.postMessage({ rays });
