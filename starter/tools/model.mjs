// model.mjs - looks at a GLB file before it goes into the site.
//   npm run model -- public/models/car.glb
// To make a heavy file light first (this keeps the original):
//   npx @gltf-transform/cli@4.5.1 optimize heavy.glb public/models/car.glb --compress meshopt --texture-compress webp --texture-size 2048 --join false --flatten false --instance false --palette false
import fs from 'node:fs';
import { partsOf } from './lib/glb.mjs';

const file = process.argv[2];
if (!file) {
  console.error('Which file? npm run model -- public/models/car.glb');
  process.exit(1);
}
const { doc, parts } = await partsOf(file),
  lo = [1e9, 1e9, 1e9],
  hi = [-1e9, -1e9, -1e9];
let tris = 0,
  points = 0;
for (const p of parts) {
  tris += p.idx.length / 3;
  points += p.pos.length / 3;
  for (let i = 0; i < p.pos.length; i++) {
    lo[i % 3] = Math.min(lo[i % 3], p.pos[i]);
    hi[i % 3] = Math.max(hi[i % 3], p.pos[i]);
  }
}
const size = hi.map((v, i) => v - lo[i]),
  mb = fs.statSync(file).size / 1048576,
  notes = [];
console.log(
  `${file}: ${mb.toFixed(1)} MB, ${Math.round(tris).toLocaleString('en')} triangles, ${points.toLocaleString('en')} corner points, ${parts.length} parts (draw calls)`,
);
console.log(
  `size in metres: ${size.map((v) => v.toFixed(2)).join(' x ')} (width, height, depth), lowest point at y = ${lo[1].toFixed(3)}`,
);
console.log(
  'materials: ' +
    (doc
      .getRoot()
      .listMaterials()
      .map((m) => m.getName() || '(no name)')
      .join(', ') || 'none'),
);
const clips = doc.getRoot().listAnimations();
if (clips.length) console.log('movements: ' + clips.map((c, i) => c.getName() || `number ${i}`).join(', '));
for (const t of doc.getRoot().listTextures()) {
  const s = t.getSize();
  console.log(
    `  picture ${t.getName() || t.getURI() || ''} ${s ? s.join(' x ') : ''} ${t.getMimeType()} ${(t.getImage().byteLength / 1024).toFixed(0)} KB`,
  );
  if (s && Math.max(...s) > 2048) notes.push(`a picture is ${s.join(' x ')}: 2048 is enough`);
}
if (tris > 300000) notes.push('more than 300,000 triangles: too many for a phone, simplify it');
if (mb > 6) notes.push('more than 6 MB: compress it');
if (parts.length > 60) notes.push(`${parts.length} separate parts: join the ones that share a material`);
if (Math.max(...size) > 30 || Math.max(...size) < 0.02) notes.push('the size looks wrong: glTF counts in metres');
if (
  doc
    .getRoot()
    .listMaterials()
    .some((m) => !m.getName())
)
  notes.push('a material has no name: name it, so that the page can recolour it');
console.log(notes.length ? 'to fix:\n  ' + notes.join('\n  ') : 'ready to use');
