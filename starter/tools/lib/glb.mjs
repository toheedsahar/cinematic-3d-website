// glb.mjs - reads GLB models in Node, in the same order in which the page will meet their parts.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';

export async function io() {
  await MeshoptDecoder.ready;
  await MeshoptEncoder.ready;
  return new NodeIO()
    .registerExtensions(ALL_EXTENSIONS)
    .registerDependencies({ 'meshopt.decoder': MeshoptDecoder, 'meshopt.encoder': MeshoptEncoder });
}
const mul = (a, b) => {
  const r = new Array(16).fill(0);
  for (let c = 0; c < 4; c++) for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) r[c * 4 + i] += a[k * 4 + i] * b[c * 4 + k];
  return r;
}; // column by column, like glTF

// every part of the model as plain arrays, placed in the scene by m = { at, turn, scale }
export async function partsOf(file, m = {}) {
  const doc = await (await io()).read(file),
    out = [],
    [x, y, z] = m.at || [0, 0, 0],
    a = m.turn || 0,
    s = m.scale || 1,
    c = Math.cos(a) * s,
    d = Math.sin(a) * s;
  const visit = (node, parent) => {
    const M = mul(parent, node.getMatrix()),
      mesh = node.getMesh();
    if (node.getExtension('EXT_mesh_gpu_instancing'))
      throw new Error(
        `${file}: "${node.getName()}" holds many copies in one part, and each copy needs its own light. Make the file again with --instance false`,
      );
    for (const p of mesh ? mesh.listPrimitives() : []) {
      if (p.getMode() < 4) continue; // loose points and lines
      const P = p.getAttribute('POSITION'),
        N = p.getAttribute('NORMAL'),
        I = p.getIndices(),
        n = P.getCount(),
        mat = p.getMaterial();
      if (!N) throw new Error(`${file}: the part "${mesh.getName()}" has no normals. Export it again with normals switched on.`);
      const pos = new Float32Array(n * 3),
        nrm = new Float32Array(n * 3),
        v = [0, 0, 0];
      for (let i = 0; i < n; i++) {
        P.getElement(i, v);
        for (let k = 0; k < 3; k++) pos[i * 3 + k] = M[k] * v[0] + M[4 + k] * v[1] + M[8 + k] * v[2] + M[12 + k];
        N.getElement(i, v);
        const q = [0, 1, 2].map((k) => M[k] * v[0] + M[4 + k] * v[1] + M[8 + k] * v[2]),
          l = Math.hypot(...q) || 1;
        for (let k = 0; k < 3; k++) nrm[i * 3 + k] = q[k] / l;
      }
      out.push({
        name: mesh.getName(),
        material: mat?.getName() || '',
        clear: mat?.getAlphaMode() === 'BLEND',
        pos,
        nrm,
        idx: I ? new Uint32Array(I.getArray()) : Uint32Array.from({ length: n }, (_, i) => i),
      });
    }
    for (const k of node.listChildren()) visit(k, M);
  };
  const scene = doc.getRoot().getDefaultScene() || doc.getRoot().listScenes()[0];
  for (const n of scene.listChildren()) visit(n, [c, 0, -d, 0, 0, s, 0, 0, d, 0, c, 0, x, y, z, 1]);
  return { doc, parts: out };
}
