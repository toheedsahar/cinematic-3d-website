# Models from outside (GLB files)

Use a finished model when the site shows a **real** product: the client's car, shoe, watch, sofa. Nobody should guess a real product in code, the customer will compare it with the thing in the shop.

## Where a good model comes from

| Source | Good for | Watch out |
| --- | --- | --- |
| The maker's CAD file (STEP, 3DM, FBX) | cars, furniture, machines | far too heavy: open it in Blender, reduce it, export GLB |
| A 3D artist | anything that must be exact | agree on the list below before work starts, and on who owns the file |
| A 3D scan with a phone | shoes, bags, food | shiny and transparent things scan badly |
| A marketplace | generic objects | read the licence: "editorial use" is not allowed on a sales page. Real car brands are often restricted |
| Image-to-3D generators | background objects, first drafts | wrong proportions and melted details up close. Show the client before you use it for the product itself |

Write the source and the licence of every file into `NOTICE.md`.

## What to ask an artist for

- GLB, metres, y up, front towards +z, standing on y = 0
- under 300,000 triangles (a phone copes with 100,000 easily), normals included
- one material per thing that can change colour, with a clear name: `paint`, `leather`, `rim`, `glass`
- glass as its own material with transparency
- pictures 2048 px at most

## Put it in

```bash
npm run model -- heavy.glb          # what is in it, and what is wrong with it
npx @gltf-transform/cli@4.5.1 optimize heavy.glb public/models/car.glb --compress meshopt --texture-compress webp --texture-size 2048 --join false --flatten false --instance false --palette false
npm run model -- public/models/car.glb
```

The four `false` options keep the parts, their names and their materials. The colour picker, the light baker and everything that moves need them.

Then list it in `src/scene/stage.js` and bake:

```js
export const MODELS = [
  { name: 'car', file: 'models/car.glb', at: [1.1, 0.57, -0.5], turn: -0.5, scale: 1, back: 0.25 },
];
```

```bash
npm run bake -- --quick && npm run look
```

The baker lets the model throw soft shadows on the floor and walls, and works out how light falls on each of its corner points. So the model sits **in** the room instead of floating in front of it, and it follows the dusk and night switch like everything else.

## Change its colour

```js
import { parts } from '../engine/model.js';
const car = parts(world.models.car);       // all materials by name
car.paint.color.set('#1f406d');
```

In the starter, `world.setColour` changes the material `velvet`. Point it at the model's material instead.

## Car paint, leather, glass

Models often arrive with flat materials. After loading, set the values that matter:

```js
Object.assign(car.paint, { metalness: 0.35, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.03 }); // needs MeshPhysicalMaterial
Object.assign(car.glass, { roughness: 0.02, opacity: 0.25, transparent: true, depthWrite: false });
```

A car lives from its reflections. Give the room long, thin lamps above the car (`kind: 'panel'`): their reflections draw the lines of the body.

## Models that move

Light is stored for one position. Small movements (a door, a wheel) look right. A model that travels, or one with bones, gets the same light everywhere instead: `live: [0.1, 0.85, 0.45]` in `MODELS`. Doors, wheels, driving in and movements stored in the file: recipes in `motion.md`.
