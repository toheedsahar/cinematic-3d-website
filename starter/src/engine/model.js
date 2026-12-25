// model.js - brings in a finished 3D model (a GLB file): a car, a shoe, a watch, a sofa from the maker's own CAD.
//
// Models are listed in MODELS in src/scene/stage.js. `npm run bake` lets them throw shadows on the set and works out how
// light falls on each of their corner points. That light is stored beside the light map and mixed live, like everything else.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { relight } from './light.js';

// base: where public/ is served. m: one entry of MODELS. version: from stage.json, so that a new bake is never mixed with an old file
export async function loadModel(base, m, version = '') {
  const stored = async () => {
    const r = await fetch(`${base}light/${m.name}.bin?${version}`);
    if (!r.ok) throw new Error(`No light for the model "${m.name}". Run: npm run bake`);
    return new Uint8Array(await r.arrayBuffer());
  };
  const [gltf, data] = await Promise.all([
    new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(`${base}${m.file}?${version}`),
    m.live ? null : stored(),
  ]);
  const changed = new Error(`The model "${m.name}" changed after the light was baked. Run: npm run bake`);
  const root = new THREE.Group();
  root.name = m.name;
  root.position.fromArray(m.at);
  root.rotation.y = m.turn || 0;
  root.scale.setScalar(m.scale || 1);
  root.add(gltf.scene);
  root.clips = gltf.animations; // movements that are stored in the file, see references/motion.md
  root.updateMatrixWorld(true);
  let o = 0;
  gltf.scene.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const n = mesh.geometry.attributes.position.count;
    if (data && (o + n) * 3 > data.length) throw changed;
    const light = data ? data.subarray(o * 3, (o + n) * 3) : evenly(mesh, m.live);
    o += n;
    mesh.geometry = own(mesh.geometry).setAttribute('aLight', new THREE.BufferAttribute(light, 3, true));
    for (const mat of [mesh.material].flat()) relight(mat, { corners: true, glass: mat.transparent && mat.opacity < 0.6 });
  });
  if (data && o * 3 !== data.length) throw changed;
  return root;
}

// Four equal wheels share one shape in the file, but each needs its own light: same points, new list
function own(shape) {
  const g = new THREE.BufferGeometry();
  g.setIndex(shape.index);
  for (const [name, a] of Object.entries(shape.attributes)) g.setAttribute(name, a);
  for (const q of shape.groups) g.addGroup(q.start, q.count, q.materialIndex);
  return Object.assign(g, { morphAttributes: shape.morphAttributes, morphTargetsRelative: shape.morphTargetsRelative });
}

// a model without baked light: the same light everywhere, a little weaker on faces that look down
function evenly(mesh, [lamps, sky, glow]) {
  const N = mesh.geometry.attributes.normal,
    turn = new THREE.Matrix3().getNormalMatrix(mesh.matrixWorld),
    n = new THREE.Vector3(0, 1, 0),
    out = new Uint8Array(mesh.geometry.attributes.position.count * 3);
  for (let i = 0; i < out.length / 3; i++) {
    if (N) n.fromBufferAttribute(N, i).applyMatrix3(turn).normalize();
    [lamps, sky, glow].forEach((v, k) => (out[i * 3 + k] = Math.round(255 * Math.min(1, v * (0.78 + 0.22 * n.y)))));
  }
  return out;
}

// all materials of a model by name, for a colour picker: parts(car).paint.color.set('#1f406d')
export const parts = (root) => {
  const r = {};
  root.traverse((o) => {
    if (o.isMesh) for (const m of [o.material].flat()) r[m.name] = m;
  });
  return r;
};
