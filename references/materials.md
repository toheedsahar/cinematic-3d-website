# Step 4b. Materials

All materials are in `src/scene/materials.js`. Each key is the name you use in `k.use('name')`.

## Values to start from

Colours are what you would pick in a paint program (sRGB). Nothing in the real world is pure black or pure white: stay between 20 and 235.

| Material | Colour | Roughness | Metal | Extra |
| --- | --- | --- | --- | --- |
| polished concrete | 124 117 110 | .12 to .30, uneven | 0 | thin joints drawn in the shader |
| oiled oak | picture | .56 | 0 | grain along the length of the part |
| varnished wood | picture | .34 | 0 | clearcoat .85 |
| stone wall | picture and normal map | .92 | 0 | normal strength .9 |
| plaster | 214 206 194 | .85 | 0 | 5 percent slow unevenness |
| black steel | 34 32 31 | .42 | .6 | |
| brass | 226 176 98 | .28 | 1 | |
| polished silver | 236 230 220 | .14 | 1 | |
| velvet | client's colour | .90 | 0 | brighter at the edges, see `velvet` |
| linen | 226 217 202 | .95 | 0 | weave as normal map |
| car paint | client's colour | .42 | .35 | clearcoat 1, clearcoat roughness .03 |
| glass | 10 12 12 | .02 | 0 | see through in front, mirror at the edge |

Metal has no colour of its own light: it only shows reflections. If brass looks black, there is nothing bright around it to reflect.

## Four habits

1. **Uneven roughness.** One line of noise in the roughness does more than a bigger picture. A floor that is glossy in some places and dull in others looks used and real.
2. **Two scales.** A fine pattern (weave, grain) and a slow one (stains, tone from plank to plank).
3. **Pictures count in metres.** `tile(tex.oak, 1.3, .65)` means: the picture covers 1.3 by .65 m. Measure a real board before you guess.
4. **No text or logos in textures** unless the client gave them to you.

## Adding shader detail

`baked(params, o)` accepts short pieces of shader code that run right after three.js has set the value. `vWorld` is the point in metres, `vWorldN` the direction of the surface, `noise(vec2)` and `fbm(vec2)` give soft randomness.

```js
add('floor', { color: rgb(124, 117, 110), roughness: .3 }, {
  color: 'float n = fbm(vWorld.xz * 1.1); diffuseColor.rgb *= .7 + .5 * n;',
  rough: 'roughnessFactor = mix(.12, .30, n);',
});
```

Thin lines need care: use `fwidth` as in the floor joints, otherwise they break into dashes far away.

## Reflections

At load time the page photographs its own surroundings, once inside the room and once in the garden, at dusk and at night (`photograph` in `light.js`). Surfaces inside the room bend their reflections so that they meet the real walls (`uBoxMin`, `uBoxMax`). Set that box to the inside of your room in `src/scene/pavilion.js` (`ROOM`), it is used everywhere.

The pool is a real mirror: the scene is drawn a second time from below the water. That costs time, so there is only one, half as large as the screen, and it is skipped when nobody sees it.

## The film at the end

`src/engine/lens.js` adds a soft glow around lamps, a film-like tone curve, darker corners and a little grain. Settings: `lens.film.uniforms.exposure`, `bloom`, `corners`, `grain`. Set the exposure per hour in `setNight` in `world.js`. If a picture only works with much bloom, the light itself is wrong.
