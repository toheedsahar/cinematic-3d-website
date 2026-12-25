// scene.mjs - puts triangles, materials, lamps and skies into the tracer's memory.
export async function openScene(wasm, s) {
  const x = (await WebAssembly.instantiate(wasm, {})).exports;
  const f32 = () => new Float32Array(x.memory.buffer),
    u32 = () => new Uint32Array(x.memory.buffer);
  const alloc = (bytes) => {
    const p = x.alloc(bytes) >>> 0;
    if (!p) throw new Error('The light baker ran out of memory. Try a smaller map: npm run bake -- --size 1024');
    return p;
  };
  const put = (arr) => {
    const p = alloc(arr.length * 4);
    (arr instanceof Float32Array ? f32() : u32()).set(arr, p >> 2);
    return p;
  };
  if (s) {
    x.scene(put(s.pos), put(s.idx), put(s.mat), s.mat.length, put(s.back), put(s.soak), put(s.both));
    x.lights(put(s.lamps), s.lamps.length / 16, put(s.skies));
  }
  return { x, f32, u32, alloc, put };
}
