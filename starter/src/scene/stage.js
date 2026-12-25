// stage.js - the whole set as one kit, plus what the light baker has to know about it.
// The page (src/scene/world.js) and the baker (tools/bake) both call buildStage(), so they always see the same geometry.
import { Kit, T, RY, materialOf, fingerprint } from '../engine/kit.js';
import { building, plinth, furniture, PLINTH, ROOM } from './pavilion.js';
import { chair } from './chair.js';

export const MAP_SIZE = 2048; // light map, pixels on a side

// How each material behaves while light is baked.
//   back  = share of light it throws back (0 black, 1 white). Real rooms: plaster .75, oak .35, dark metal .05
//   soak  = share that passes through, for thin cloth and leaves
//   both  = both sides are real surfaces
//   skip  = light goes straight through it (glass) or it is itself a lamp
export const SURFACES = {
  deck: { back: 0.36 },
  floor: { back: 0.34 },
  oak: { back: 0.36 },
  dark: { back: 0.05 },
  stone: { back: 0.34 },
  plaster: { back: 0.62 },
  velvet: { back: 0.22 },
  linen: { back: 0.52, soak: 0.24, both: true },
  wool: { back: 0.4, both: true },
  rug: { back: 0.42 },
  brass: { back: 0.45 },
  pot: { back: 0.34 },
  bark: { back: 0.18 },
  leaf: { back: 0.16, soak: 0.12, both: true },
  paper: { back: 0.7 },
  paperDark: { back: 0.1 },
  glass: { skip: true },
  led: { skip: true },
  shade: { skip: true },
  cove: { skip: true },
};

// The three lights that the page can mix while it runs. Lamps carry set: 0. Sets 1 and 2 are skies.
//   up / side / down = brightness overhead, at the horizon, and from the ground; glow = a bright patch of sky towards `to`
export const SKIES = [
  null,
  { up: 0.85, side: 1.0, down: 0.1 }, // the blue of the evening, from everywhere
  { up: 0, side: 0, down: 0, glow: 3.0, to: [0.82, 0.1, -0.56], tight: 3 }, // the last orange light, from where the sun went down
];

// Finished 3D models (GLB files in public/models). They throw shadows and receive baked light like the rest of the set.
//   { name: 'car', file: 'models/car.glb', at: [x, y, z], turn: 0.4, scale: 1, back: 0.3 }     turn in radians, back as in SURFACES
//   live: [lamps, sky, glow] = no baked light but the same light everywhere, for models that travel or have bones.
//         Good values: [0.3, 0.3, 0.15] in the room, [0.1, 0.85, 0.45] outside
export const MODELS = [];

export function buildStage() {
  const k = new Kit(11);
  const lamps = [...building(k), ...plinth(k), ...furniture(k)];
  k.add(chair(), [...turned(PLINTH.x - 0.14, ROOM.floor + PLINTH.h, PLINTH.z - 0.1, -0.52)]);
  k.mute([...k.parts.keys()].filter((m) => SURFACES[materialOf(m)]?.skip)); // glass and lamps need no room in the light map
  // a fingerprint of everything the light depends on. The page compares it with the one stored beside the light map
  // and warns you when shapes, lamps, skies or models were changed without baking again
  const rest = [lamps, SKIES, SURFACES, MODELS.filter((m) => !m.live)];
  const stamp = `${k.hash()}-${fingerprint(JSON.stringify(rest, (_, v) => (typeof v === 'number' ? +v.toFixed(3) : v)))}`;
  return { kit: k, lamps, stamp };
}
const turned = (x, y, z, a) => {
  const m = RY(a),
    t = T(x, y, z);
  return [m[0], m[1], m[2], t[3], m[4], m[5], m[6], t[7], m[8], m[9], m[10], t[11]];
};
