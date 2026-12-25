// writes the exact geometry of the page to disk for Blender
import fs from 'fs';
import * as RM from '../site/js/rooms.js';
import * as TR from '../site/js/train.js';
RM.setCloth(JSON.parse(fs.readFileSync('../site/data/cloth.json')));
function dump(name, kit, extra = {}) {
  const parts = kit.build(kit.S || 2048),
    h = { parts: {}, ...extra };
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
    h.parts[m] = { pos: add(b.pos), nrm: add(b.nrm), uv: add(b.uv), uv2: b.uv2 ? add(b.uv2) : null, idx: add(new Uint32Array(b.idx)) };
  }
  fs.writeFileSync(`../build/geo_${name}.bin`, Buffer.concat(bufs));
  fs.writeFileSync(`../build/geo_${name}.json`, JSON.stringify(h));
  console.log(name, JSON.stringify(kit.stats()));
}
for (const n of ['dining', 'sleeper', 'lounge']) {
  const k = RM.ROOMS[n]();
  k.pack(2048);
  dump(n, k, { lights: k.lights, rects: k.rects });
  const s = TR.shell({ windows: RM.windows[n], rear: n === 'lounge', number: 8000, seed: 5 });
  dump(n + '_shell', s);
  dump(n + '_roof', TR.roof({ rear: n === 'lounge' }));
}
