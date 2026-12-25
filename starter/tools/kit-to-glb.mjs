// kit-to-glb.mjs - saves something that was built in code as a GLB file, for Blender, a 3D printer or an AR viewer.
//   npm run glb -- src/scene/chair.js chair chair.glb        (file, name of the function that returns the kit, output)
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { Document } from '@gltf-transform/core';
import { io } from './lib/glb.mjs';

const [, , source, name, out] = process.argv,
  kit = (await import(pathToFileURL(path.resolve(source)).href))[name](),
  doc = new Document(),
  buffer = doc.createBuffer(),
  mesh = doc.createMesh(name);
const looks = {
  oak: [[0.4, 0.23, 0.11, 1], 0, 0.55],
  brass: [[0.76, 0.43, 0.12, 1], 1, 0.28],
  velvet: [[0.36, 0.07, 0.02, 1], 0, 0.9],
  dark: [[0.02, 0.02, 0.02, 1], 0.6, 0.42],
  linen: [[0.75, 0.68, 0.58, 1], 0, 0.95],
};
for (const [m, b] of Object.entries(kit.build(1024))) {
  if (m === 'default' || !b.idx.length) continue;
  const [c, metal, rough] = looks[m] || [[0.6, 0.6, 0.6, 1], 0, 0.7],
    acc = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  mesh.addPrimitive(
    doc
      .createPrimitive()
      .setAttribute('POSITION', acc('VEC3', b.pos))
      .setAttribute('NORMAL', acc('VEC3', b.nrm))
      .setAttribute('TEXCOORD_0', acc('VEC2', b.uv))
      .setIndices(acc('SCALAR', b.idx))
      .setMaterial(doc.createMaterial(m).setBaseColorFactor(c).setMetallicFactor(metal).setRoughnessFactor(rough)),
  );
}
doc.createScene().addChild(doc.createNode(name).setMesh(mesh));
await (await io()).write(out, doc);
console.log('saved ' + out);
