// the page's ground() function, for Node
import fs from 'fs';
import zlib from 'zlib';
export function groundFn() {
  const w = JSON.parse(fs.readFileSync('../site/tex/world.json')),
    b = fs.readFileSync('../site/tex/heights.png');
  let p = 8,
    W = 0,
    H = 0;
  const parts = [];
  while (p < b.length) {
    const n = b.readUInt32BE(p),
      t = b.toString('latin1', p + 4, p + 8);
    if (t === 'IHDR') {
      W = b.readUInt32BE(p + 8);
      H = b.readUInt32BE(p + 12);
    }
    if (t === 'IDAT') parts.push(b.subarray(p + 8, p + 8 + n));
    p += 12 + n;
  }
  const raw = zlib.inflateSync(Buffer.concat(parts)),
    out = new Uint8Array(W * H);
  for (let y = 0; y < H; y++) {
    const f = raw[y * (W + 1)],
      s = y * (W + 1) + 1,
      o = y * W;
    for (let x = 0; x < W; x++) {
      const a = x ? out[o + x - 1] : 0,
        u = y ? out[o + x - W] : 0,
        c = x && y ? out[o + x - W - 1] : 0;
      let v = raw[s + x];
      if (f === 1) v += a;
      else if (f === 2) v += u;
      else if (f === 3) v += (a + u) >> 1;
      else if (f === 4) {
        const q = a + u - c,
          pa = Math.abs(q - a),
          pb = Math.abs(q - u),
          pc = Math.abs(q - c);
        v += pa <= pb && pa <= pc ? a : pb <= pc ? u : c;
      }
      out[o + x] = v;
    }
  }
  const NR = H / 2,
    NA = W,
    q = new Float32Array(NA * NR);
  for (let j = 0; j < NR; j++) {
    let v = 0;
    for (let i = 0; i < NA; i++) {
      v = (v + ((out[j * W + i] << 8) | out[(j + NR) * W + i])) & 65535;
      q[j * NA + i] = w.lo + (v / 65535) * (w.hi - w.lo);
    }
  }
  const g = w.rings,
    T = Math.PI * 2,
    L = (a, b, t) => a + (b - a) * t;
  return (a, r) => {
    let i = 0,
      j = NR - 1;
    while (j - i > 1) {
      const m = (i + j) >> 1;
      g[m] <= r ? (i = m) : (j = m);
    }
    const t = Math.min(1, Math.max(0, (r - g[i]) / (g[j] - g[i]))),
      u = ((((a / T) % 1) + 1) % 1) * NA,
      k = Math.floor(u),
      f = u - k,
      A = k % NA,
      B = (k + 1) % NA;
    return L(L(q[i * NA + A], q[i * NA + B], f), L(q[j * NA + A], q[j * NA + B], f), t);
  };
}
