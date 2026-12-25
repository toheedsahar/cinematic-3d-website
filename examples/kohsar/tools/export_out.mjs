// outside pieces for the sky-shadow bake
import fs from 'fs';
import * as RM from '../site/js/rooms.js';
import * as TR from '../site/js/train.js';
import * as OUT from '../site/js/outside.js';
import { groundFn } from './ground.mjs';
function dump(name, kit, S) {
  kit.pack(S);
  const parts = kit.build(S),
    h = { parts: {}, S, rects: kit.rects };
  const bufs = [];
  let o = 0;
  const add = (a) => {
    const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength);
    bufs.push(b);
    const r = [o, a.length];
    o += b.length;
    return r;
  };
  for (const [m, b] of Object.entries(parts)) {
    if (m === 'default') continue;
    h.parts[m] = { pos: add(b.pos), nrm: add(b.nrm), uv: add(b.uv), uv2: add(b.uv2), idx: add(new Uint32Array(b.idx)) };
  }
  fs.writeFileSync(`../build/geo_${name}.bin`, Buffer.concat(bufs));
  fs.writeFileSync(`../build/geo_${name}.json`, JSON.stringify(h));
  console.log(name, JSON.stringify(kit.stats()));
}
dump('o_engine', TR.engine(), 1024);
dump('o_tender', TR.tender(), 1024);
dump('o_plain', TR.shell({ windows: TR.plainWindows(), number: 8035 }), 1024);
[
  ['dining', 8126],
  ['sleeper', 8080],
  ['lounge', 8051],
].forEach(([n, num], i) => dump('o_' + n, TR.shell({ windows: RM.windows[n], number: num, rear: n === 'lounge', seed: 34 + i }), 1024));
dump('o_bridge', OUT.viaducts(groundFn()).kit, 1024);
