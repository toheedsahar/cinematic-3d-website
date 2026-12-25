# Step 5c. Movement

The biggest movement on the page is the visitor's own walk. Everything else is small and supports it: a door that opens because you came, steam over a cup, grass in the wind.

## Which method for what

| You want | Use | Where |
| --- | --- | --- |
| buttons, keys and mouse wheel walk from stop to stop | built in | `camera.md` |
| **scrolling** moves the camera, like a film you wind by hand | `WALK = 'scroll'` | `src/content.js` |
| the product turns by itself | `spin: 0.12` on its stop | `src/scene/stops.js` |
| a door, lid, drawer or roof opens | a part and a `Glide` | `src/scene/moving.js` |
| the product comes apart | several parts and one `Glide` | `src/scene/moving.js` |
| something travels: car, train, boat | `Track` | `src/scene/moving.js` |
| a movement that is stored in the GLB file | `AnimationMixer` | `src/scene/moving.js` |
| steam, snow, dust, fireflies | `steam()`, `drift()` | `src/engine/effects.js` |
| water, grass, leaves, flags | shader with `uTime` | `src/scene/garden.js` |
| another colour, dusk to night | `world.setColour()`, `world.setNight()`, both fade by themselves | `src/content.js` |
| a film on a screen in the room | `VideoTexture` | recipe below |
| words that appear | CSS, class `moving` on the body | `src/style.css` |

The starter shows three of them: the glass door slides open when you walk up to it, the tea steams, and fireflies come out at night. All three are in `src/scene/moving.js`, about forty lines.

## Scroll or buttons?

| | Buttons and wheel (`'steps'`) | Scroll (`'scroll'`) |
| --- | --- | --- |
| feels like | a guided visit | a film you control |
| good for | showrooms, property, shops | telling a story, launching a product |
| watch out | say what the button does | four to six stops, more is tiring |

Change one word in `src/content.js`. Buttons, tabs and arrow keys keep working in both. When someone scrolls wildly the camera still walks at its own pace, nobody gets dizzy. How far one has to scroll per stop: `#film i { height: 170vh }` in `src/style.css`.

## How a part gets its freedom

The kit joins everything of one material into one shape, that is why it is fast. A part that moves needs its own name, written after an `@`:

```js
k.use('oak@lid');          // material oak, part lid
k.bx(-0.3, 0.3, 0.80, 0.82, -0.2, 0.2, { b: 0.004 });
k.use('brass@lid');        // a second material on the same part
k.sphere(0, 0.84, 0.17, 0.012);
```

`world.part('lid')` is then a group you can move, turn or hide.

**Build the part where it stands most of the time.** The light is baked for that position, and its shadow stays there. The starter's door is built open, because visitors spend their time inside, and it is pushed shut while they are out by the pool.

**The inside of a closed box is black,** because no light got in while it was baked. If people will look into a chest, a car or an oven, build it open and close it in `moving.js`.

## The clock

`moving(world)` in `src/scene/moving.js` runs once after loading and returns a function that is called before every picture with `dt`, the seconds since the last one.

Use only `dt` and `LIGHT.uTime`. Never `setTimeout`, `Date.now()` or a second `requestAnimationFrame`. Then a slow phone sees the same movement as a fast computer, the movement stops with the page, and the picture tools can wind the clock by hand.

## Recipes

All of them go inside `moving(world)`. The part before `return` runs once, the lines in the returned function run for every picture. Several together: one returned function that does the work of all, as in the starter.

```js
import { Glide, Track, hinge, follow } from '../engine/motion.js';
import { steam, drift } from '../engine/effects.js';
```

**A door that notices you**

```js
const door = world.part('door'), open = new Glide(1.3);
return (dt) => {
  const p = world.director.shown.p;                       // where the camera is
  open.to(Math.hypot(p.x + 0.9, p.z - 3) < 6.5 ? 1 : 0);
  door.position.x = (1 - open.step(dt)) * 1.73;
};
```

**A lid that opens at one stop**, turning round its hinge at the back edge

```js
const lid = hinge(world.part('lid'), [0, 0.80, -0.2]), open = new Glide(0.9);
return (dt) => {
  open.to(world.director.at === 'chair' ? 1 : 0);
  lid.rotation.x = -1.3 * open.step(dt);
};
```

**The product comes apart**, each piece in its own direction, and together again

```js
const apart = new Glide(1.8), pieces = { back: [0, 0.25, -0.3], seat: [0, 0.3, 0], feet: [0, 0, 0.35] };
world.comeApart = (on) => apart.to(on ? 1 : 0);           // call it from a button:  world.comeApart(true)
return (dt) => {
  const s = apart.step(dt);
  for (const [name, way] of Object.entries(pieces)) world.part(name).position.fromArray(way).multiplyScalar(s);
};
```

On a page that scrolls, tie it to the scroll bar itself. Then it comes apart and together again under the visitor's finger:

```js
const pieces = { back: [0, 0.25, -0.3], seat: [0, 0.3, 0], feet: [0, 0, 0.35] };
return () => {
  const n = world.director.reel?.now ?? 0;                // 0 = first stop, 1 = second, 1.5 = half way to the third
  const s = smooth(1.2, 1.8, n) - smooth(2.2, 2.8, n);    // apart on the way to the third stop, together on the way to the fourth
  for (const [name, way] of Object.entries(pieces)) world.part(name).position.fromArray(way).multiplyScalar(s);
};
```

(`import { smooth } from '../engine/kit.js';`)

**A car that drives in**, wheels turning with the road

```js
const car = world.models.car, road = new Track([[-14, 0.45, 4], [-7, 0.45, 4], [-2, 0.45, 3.9]]), drive = new Glide(5);
const wheels = ['wheel_fl', 'wheel_fr', 'wheel_rl', 'wheel_rr'].map((n) => car.getObjectByName(n));
return (dt) => {
  drive.to(world.director.at === 'house' ? 0 : 1);
  const metres = road.place(car, drive.step(dt) * road.length);
  for (const w of wheels) w.rotation.x = metres / 0.34;   // 0.34 = radius of the wheel
};
```

A model that travels cannot keep light that was baked in one place. Give it the same light everywhere with `live` in `MODELS`: `{ name: 'car', file: 'models/car.glb', at: [0, 0, 0], live: [0.1, 0.85, 0.45] }`. The three numbers are lamps, sky and last glow. These are right for outside, `[0.3, 0.3, 0.15]` is right for the room.

**A movement stored in the GLB file** (a watch, a robot arm, a character)

```js
const robot = world.models.robot, mixer = new AnimationMixer(robot);
mixer.clipAction(robot.clips[0]).play();
return (dt) => mixer.update(dt);
```

`import { AnimationMixer } from 'three';`. `npm run model -- file.glb` lists the movements in a file. Models with bones need `live` too.

**Snow** outside, not in the room

```js
for (const z of [-12, 14]) world.scene.add(drift({ count: 900, box: [30, 9, 15], at: [0, 4.5, z], size: 0.03, fall: 0.8, sway: 0.5, opacity: 0.8 }));
return () => {};
```

**A film on a screen.** The plate, built round its middle, 1.2 by 0.7 m:

```js
k.use('screen');                                          // in SURFACES: { skip: true }, in materials.js: new THREE.MeshBasicMaterial()
k.at(T(-1.2, 1.4, -2.9), () => k.shape([[-0.6, -0.35], [0.6, -0.35], [0.6, 0.35], [-0.6, 0.35]]));
```

and in `moving.js`:

```js
const film = Object.assign(document.createElement('video'), { src: 'film.mp4', muted: true, loop: true, playsInline: true });
const picture = new VideoTexture(film);
picture.colorSpace = SRGBColorSpace;
picture.repeat.set(1 / 1.2, 1 / 0.7);                     // one picture for the whole plate
picture.offset.set(0.5, 0.5);
world.materials.screen.map = picture;
return () => { if (world.director.near === 'room') film.play(); else film.pause(); };
```

Import `VideoTexture` and `SRGBColorSpace` from `three`. Keep the film short, muted and under 2 MB. It only plays while someone looks at it.

## The product turns by itself

```js
chair: { ..., orbit: true, turn: [100, 0.45], spin: 0.12 },     // radians per second: one round takes 52 seconds
```

The **camera** goes round the product, not the product round itself. It looks the same to the visitor, and the baked light stays right. It waits 1.5 seconds after arriving, stops when the visitor drags, and goes on a moment after they let go.

## What makes movement look good

- **Slow start, slow end.** Nothing heavy starts at full speed. `Glide` does this.
- **Times that feel right:** drawer 0.6 s, lid 0.9 s, door 1.3 s, coming apart 1.8 s, colour 0.6 s, walk 2 to 9 s.
- **A reason.** Things move because the visitor came, pressed or chose. Things that move for nothing look like advertising.
- **One at a time.** While someone reads a price only air may move: steam, water, grass.
- **No visible seam in a loop.** Build loops from `sin` and `uTime`, not from a value that jumps back to zero.
- **Weak is better.** Grass bends by 5 cm, not by 30.

## People who get dizzy

For visitors who switched on "reduce motion" the kit cuts between the stops, puts doors straight into their end position and stops water, grass and steam. Keep it that way: use `Glide` and `uTime`, then it works by itself.

## Check it

```bash
npm run ride -- --from house --to room --every 0.25
```

Look at every small picture. Is the door open before the camera reaches it? Does a part pass through another one? Does anything jump?
