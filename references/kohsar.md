# How the KOHSAR train was made

`examples/kohsar/` is the complete site. Run it with `node examples/kohsar/serve.mjs` and open http://localhost:5180 (it loads three.js and fonts from the internet).

It is larger than the starter and older. The starter took over its ideas and made them simpler. Come here when your scene needs something the starter does not have. Simple doors, steam and snow are in `motion.md`.

## Where to find what

All files are in `examples/kohsar/site/js/`.

| You need | File, and what to look for |
| --- | --- |
| a long building or vehicle with many rooms | `rooms.js`: `dining()`, `sleeper()`, `lounge()`. Each returns a kit with its own light map |
| wall panels, mouldings, coffered ceiling, carved screen | `rooms.js`: `panel`, `sideWall`, `ceiling`, `jaali` |
| furniture | `rooms.js`: `armchair`, `bench`, `bedding`, `pillow`, `tableLamp`, `teaTable`, `shelves`, `setTable` |
| a steam engine, wheels with moving rods | `train.js`: `engine`, `wheel`, `rods`. The movement is in `consist.js`, `Train.set(distance)` |
| real sunlight with a moving shadow | `gfx.js`: `SunShadow` (one shadow picture that follows the camera) and `trainShadow` in the shader |
| light shafts from the sun, haze that grows with distance | `gfx.js`: `Lens.rays`, `air()` |
| steam, smoke | `steam.js`: puffs that were rendered as real volumes from six sides and are lit again every frame |
| mountains, forest with thousands of trees, a river, falling snow | `valley.js` |
| frost and snow on upward faces | `materials.js`: `FROST` |
| several rooms with own reflections, a corridor beside them | `main.js`: `K.reflect`, `K.spots`; `inside.js`: `Room.spot` |
| doors that open when you come near | `main.js`: search for "doors notice you coming" |
| roofs that slide away so that you can look in from above | `main.js`: `r.lift` |
| the walk through a whole train, door by door | `director.js`: `route()` builds the way, `gaze()` turns the head |
| a guided tour that visits every stop by itself | `app.js`: `startTour`, `REST` |
| labels that stick to 3D objects | `app.js`: `pins()` |
| less detail on slow machines | `app.js`: `pace`; `main.js`: `K.lower` |

## Numbers

Measured with `renderer.info`, every pass of one frame counted together:

| View | Large screen (1600 x 900) | Phone (390 x 844) |
| --- | --- | --- |
| engine, the first picture | 1.67 million triangles, 298 draw calls | 0.68 million, 125 |
| bridge | 1.50 million, 290 | 0.77 million, 150 |
| choosing a carriage from above | 1.57 million, 205 | 1.61 million, 232 |
| dining carriage | 1.23 million, 147 | 1.16 million, 141 |
| cabin | 1.02 million, 223 | 0.99 million, 175 |
| lounge | 0.95 million, 87 | 0.89 million, 80 |
| the train leaves | 1.71 million, 313 | 1.55 million, 205 |

The site weighs 9.6 MB, almost all of it pictures. three.js and the fonts come on top.

On a large screen every view is above the limits of this kit (900,000 triangles or 150 draw calls), and the site is above 6 MB. That is fine for a show piece. For a client's site stay below them.

## How its pictures were made

Nothing was downloaded, no photo was used. The tools are in `examples/kohsar/tools/`, run them from that folder. They need Python with `numpy scipy pillow cairocffi pyoidn bpy` (bpy is Blender as a Python package) and a C compiler.

```bash
cd examples/kohsar && npm install && cd tools
mkdir -p ../build/src
gcc -O3 -march=native -ffast-math -fopenmp -o ../build/terrain terrain.c -lm && ../build/terrain     # the same for maps.c and cloth.c
```

| Order | Tool | Makes |
| --- | --- | --- |
| 1 | `terrain.c`, then `maps.c` | mountains with erosion, river, tree positions, and how the sun falls on them |
| 2 | `pack_world.py` | the same as small pictures for the page |
| 3 | `textures.py`, `shrink.py` | wood, stone, carpet, brass inlay, lettering, from formulas |
| 4 | `branch.py`, `puff.py` with `pack_puff.py`, `cloth.c` | spruce branches with snow, steam puffs, cloth that fell over a table and a bed |
| 5 | `export.mjs` (first `npm install` in `examples/kohsar`) | writes the exact geometry of the page for Blender |
| 6 | `bake.py dining 2048 48,24,24`, then `lmfinish.py dining` | three lights for one carriage, cleaned and packed into one picture |
| 7 | `export_out.mjs`, `bake_out.py engine tender ...` | soft sky shadow for the outside |

Baking the three carriages took about 45 minutes on a computer with two processor cores.

## What made the difference

1. **The first picture came first.** Engine, viaduct, evening sky. Only when that still was good did the carriages follow.
2. **The same kit runs in the browser and in Node.** So the baked light always fits the shape.
3. **Every patch of the light map is planned by the kit itself.** No unwrapping by hand.
4. **Lamps, left windows and right windows are baked apart.** The train turns on its curve, the sun moves around it, and the rooms follow.
5. **One bed cost a whole evening of the room's credibility.** Its sheet was flat and ended in the air. A simulated cloth that hangs almost to the floor fixed it.
