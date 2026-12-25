# Step 3. Shape: building things in code

`src/engine/kit.js` is a small modelling kit. It runs in the browser and in Node, so the page and the light baker always see the same thing. A whole pavilion with furniture is about 45,000 triangles and needs no download at all.

## The basics

```js
import { Kit, T, RX, RY, RZ, chain, lerp, TAU } from '../engine/kit.js';

const k = new Kit(7);                  // 7 is the seed: random details come out the same every time
k.use('oak');                          // material for what follows. The name must exist in materials.js and in SURFACES
k.use('oak', 0.5);                     // the same with half the detail in the light map (big, dull or hidden parts)
```

| Call | Makes | Typical use |
| --- | --- | --- |
| `k.bx(x0, x1, y0, y1, z0, z1, { b: .006, skip: 'yY', grain: 'z' })` | box from corner to corner. `b` rounds the edges, `skip` leaves out faces nobody sees (`x` left, `X` right, `y` bottom, `Y` top, `z` back, `Z` front), `grain` turns the wood | walls, planks, tables, books |
| `k.lathe([[r, y], ...], { seg: 32 })` | a turned shape: a list of radius and height, from bottom to top. The outside must be on the right when you go up | lamps, cups, wheels, columns, bottles |
| `k.cyl(x, y, z, radius, height, { r1, b, axis: 'x' })` | cylinder or cone | legs, pipes |
| `k.sphere(x, y, z, r)` | ball | knobs |
| `k.tube([[x, y, z], ...], r, { seg: 8, closed })` | round bar along points. `r` may be a function of 0..1 | rails, cables, chair legs, branches |
| `k.sweep(profile, path, { up, closed })` | a moulding: a 2D profile pushed along a path, corners mitred | skirting, picture frames, gutters |
| `k.shape(outline, holes, { flip })` | flat plate with holes in the xy plane, facing +z | walls with windows, panes, signs |
| `k.slab(outline, holes, z0, z1)` | the same with thickness | cut-out panels, brackets |
| `k.cushion(x, y, z, w, h, d)` | soft pillow | seats, pillows |
| `k.grid(nu, nv, (u, v) => [x, y, z], { flip, closeU, two })` | any curved sheet from a formula. Everything soft is made with this | cloth, car bodies, curtains, padded seats |
| `k.at(matrix, (k) => { ... })` | does something in a moved or turned frame | placing parts |
| `k.add(otherKit, matrix)` | puts a finished object into the scene | four chairs from one |

Matrices: `T(x, y, z)` moves, `RX RY RZ` turn (radians), `chain(a, b, c)` combines them, left one applied last.

## Rules that save hours

1. **Which side is the front?** `grid` faces the side that "u direction x v direction" points to (right-hand rule). If a surface is black after baking, it faces the wrong way: add `flip: true`. This is the most common mistake.
2. **Thin cloth seen from both sides:** `{ two: true }` makes a front and a back, each with its own light. Its material must then show the front side only (the default), otherwise the two copies flicker through each other. Set `both: true` for it in `SURFACES`.
3. **Nothing in exactly the same plane.** Two surfaces at the same height flicker. Keep 2 mm between them, or push one into the other.
4. **Leave out what nobody sees** with `skip`. It saves triangles and, more important, room in the light map.
5. **Curves:** 24 to 32 segments for a cup, 64 to 72 for a round plinth two metres wide. Look at the outline, not at the surface.
6. **Repeat with small differences.** Use `k.rand()` for a slight turn of a book or a different tone of a plank. `box` already shifts its texture at random.
7. **Name each object as a function** that returns a `Kit` or takes one: `chair()`, `tableLamp(k, x, y, z)`. Keep the numbers at the top.

## Soft things

Hard boxes with a cloth texture look like cardboard. What makes cloth believable is its outline:

- **Padding:** a sheet plus `Math.pow(edge, 0.4)` for the swollen border plus a wave for the seams. See `chair.js`, function `pad`.
- **Hanging cloth:** a sine wave whose depth changes along the way, deeper at the bottom. See `curtain` in `pavilion.js`.
- **A blanket over an edge:** a path that goes flat, over the edge and down, with a small sag. See `throwOver`.
- **A bed:** let the sheet reach almost to the floor and give it folds. The first bed in the train had a flat sheet that ended in the air, and that alone made the whole room look fake.

## Check the shape

```bash
npm run look -- --stop chair --mesh 60 --bare
```

Left is the bare mesh. Look for long thin triangles across round shapes, for missing faces, and for detail where nobody looks.

Need the object in Blender, for a 3D print or for a viewer? `npm run glb -- src/scene/chair.js chair chair.glb`
