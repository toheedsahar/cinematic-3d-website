# Step 4a. Light

Good light is most of the picture, and it is too much work for a phone. So the work is done once, on your computer, and stored in a picture: the **light map**. The phone only looks it up. That is called baking, like bread from an oven: it was hot once, now you only carry it.

## Three lights in one picture

`npm run bake` follows about 1.5 billion light rays through the scene (`tools/bake/tracer.c`, a small path tracer) and writes `public/light/stage.webp`. The picture has three channels and each one holds the **brightness of one set of lights**, without colour:

| Channel | Set | In the starter |
| --- | --- | --- |
| red | 0 | all lamps |
| green | 1 | the sky, from everywhere |
| blue | 2 | the last glow in the west |

The page gives each set its colour and strength while it runs (`LIGHT.uLamps`, `uSky`, `uGlow` in `src/engine/light.js`). So dusk can fade into night, or the lamps can be dimmed, and every surface follows, with nothing worked out again. Use the three sets for whatever your scene needs: daylight, ceiling lights and shop window lights, for example.

## Lamps

Lamps are listed next to the object they belong to, in `src/scene/pavilion.js`:

```js
ball(x, y, z, power, radius)                         // shines in all directions: bulbs, lanterns, rings (use many small ones)
spot(x, y, z, power, { aim: [0, -1, 0], inner: .93, outer: .72 })   // a cone. inner, outer: cosine of the angle where it starts and ends
{ kind: 'panel', set: 0, at, u, v, power }           // a flat rectangle, shines on the side of u x v: windows, LED strips, light boxes
```

Good first values for `power`:

| Lamp | Power |
| --- | --- |
| table lamp with a shade | 2 |
| ring lamp of 2 m, 2.5 m above the floor | 12 balls of 0.95 |
| downlight in a 3 m ceiling | 9 to 11 |
| small uplight in a plant pot | 3.5 |
| LED strip in a ceiling slot, per 10 m | panel 0.06 m wide, 22 |

The glowing thing you **see** is separate: a material that shines (`led`, `shade`, `cove` in `materials.js`), marked `skip: true` in `SURFACES` so that it does not block its own light.

## How surfaces answer

Every material has a line in `SURFACES` (`src/scene/stage.js`). `back` is the share of light it returns: white plaster .62, pale wood or concrete .35, dark metal .05. `soak` lets light through (curtains .24, leaves .12). `both` counts both sides, for thin cloth.

## Detail

The baker prints "dots per metre". At full detail the starter gets about 115. Spend them where people look:

```js
k.use('velvet', 3);     // the product, seen from one metre
k.use('oak', .5);       // a wall of battens
k.use('deck', .12);     // the rim of the pool, far away
```

If the scene no longer fits, the baker says so. Lower the detail of large dull surfaces first.

## The rhythm of work

```bash
npm run bake -- --quick       # draft while you move things: half the size, few rays
npm run look
npm run bake                  # the real one, when nothing moves any more
```

Measured on two processor cores with the starter: 15 seconds for the draft, 7 minutes for the real one. The baker uses every core your computer has.

If you change the shape and forget to bake, the page shows a note in development and prints it in the console.

## When something is wrong

| What you see | Why | What to do |
| --- | --- | --- |
| a surface is black | it faces the wrong way, or it lies inside another object | `flip: true`, or pull it out |
| dark smear where two things meet | normal, that is contact shadow | if it is too wide, more detail (`k.use('name', 2)`) |
| light shines through a wall | the wall is a single sheet, or there is a gap | give it thickness, let parts overlap by 1 cm |
| separate dots of light along an LED strip | too few balls | more balls with less power each |
| specks and blotches | too few rays | `npm run bake -- --spp 256` |
| everything grey and even | the sky set is too strong | lower `uSky` for this hour, or make windows smaller |
| lamps burn out to white | power too high, or the lamp is too close to the wall | lower power, move it 20 cm away |
| hard edge between two parts of one wall | they are separate surfaces | make it one surface, or hide the seam behind something |

## Things that move

Light is stored for one position. Keep big things still. For small ones (a door, a drawer) nobody notices. For models see `models.md`.

## When to use Blender instead

The baker in this kit is made for rooms, houses and products up to a few hundred thousand triangles, and it works in grey. Blender (Cycles) is better when you need coloured light bouncing from coloured walls, light bent by glass, or millions of triangles. The train was baked with Blender: `examples/kohsar/tools/` holds the scripts that send the geometry from Node to Blender, bake three lights, clean them and pack them into the same kind of picture.
