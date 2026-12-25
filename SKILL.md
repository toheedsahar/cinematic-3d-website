---
name: cinematic-3d-website
description: Builds websites that are one live 3D scene. The visitor arrives outside, walks in, looks around, picks a colour or option and orders. Use it for any 3D, three.js or WebGL website, car or furniture showroom, property walk-through, product viewer or configurator, scroll animation, camera ride, or a "make it feel like this reel" request, and when someone asks for a site like the KOHSAR train. Covers the brief, the first picture, modelling in code or from GLB files, baked light, the camera path, animation, phone speed, checks and launch, and ships a working starter site. Not for flat pages, galleries or pages that only play a video.
---

# Cinematic 3D website

You are building a website that is **one place**, drawn live in the browser. The visitor stands outside it, walks in, turns their head, chooses something and acts (orders, books, calls). It has to look like a film still at every stop and stay smooth on a phone.

This folder holds everything needed:

| Folder | What it is |
| --- | --- |
| `starter/` | A complete small site (a glass pavilion at dusk with one chair). Every new site starts as a copy of it. |
| `references/` | How each part is done. Read a file when its step begins, not all at once. |
| `briefs/` | Ready briefs: car showroom, property, online store, scroll story, and a blank one. |
| `examples/kohsar/` | Full source of the KOHSAR night train, the site that set the standard. |

## The standard

1. **It is real 3D.** Not a video, not a picture that moves. There is a button that shows the bare triangles.
2. **Every stop is a picture.** One subject, one main light, a calm area for the words.
3. **Light is baked.** Soft shadows and bounced light are worked out once on the developer's computer and stored in a picture. Phones only read it.
4. **You move like a person.** Through doors, at eye height, looking where you go.
5. **It sells something.** Each stop has one clear button. The last one leads to an order, a booking or a call.
6. **It is honest.** No invented prices, reviews or facts. Samples are labelled as samples.

## Set up a new site

Does the present folder already hold `src/content.js` and `tools/bake`? Then the site is set up, go on with the steps.

```bash
node "${CLAUDE_SKILL_DIR}/scripts/new-site.mjs" my-site     # copies the starter into ./my-site. CLAUDE_SKILL_DIR = the folder of this file
cd my-site
npm install
npm run look                             # takes pictures of every stop into shots/
```

Never build inside the skill's own folder. Open `shots/look.jpg` and look at it. If you see the pavilion at dusk, the computer is ready. `npm run dev` opens the site for a person.

## The seven steps

Work in this order. Do not start a step before the one above it is good. **Stop and show the client after step 2 and after step 6.**

### 1. Reference and brief
Read `references/brief.md`. You need five facts: what it is, who it is for, a reference, the limits, and what counts as proof. If one is missing, ask for it in one short message, four questions at most. From the reference take the feeling (light, pace, mood). Never take its design, logo, characters or layout.

### 2. One picture first
Read `references/first-picture.md`. Build only what the main view needs: big shapes, the main light, the sky, the subject. Use `npm run bake -- --quick` and `npm run look -- --stop <name>`. Improve that one picture until it could be a poster.
**Stop here.** Send one wide picture and one phone picture and ask: is this the right feeling, and what should change? A line on paper is easy to rub out, a finished house is not.

### 3. Shape
Read `references/modelling.md` for things built in code (buildings, rooms, furniture) and `references/models.md` for finished models (cars, shoes, the client's real product). Real sizes in metres. Rounded edges. Check with `npm run look -- --stop <name> --mesh 50`.

### 4. Colour and light
Read `references/light.md` and `references/materials.md`. Place lamps where a real house has them. Bake drafts with `--quick` while you move things, then one final `npm run bake`. Look at every stop at dusk and at night.

### 5. Camera path, movement and page
Read `references/camera.md`, `references/motion.md` and `references/page.md`. Set the stops and the ways between them in `src/scene/stops.js`, the words and buttons in `src/content.js`, and everything that moves by itself in `src/scene/moving.js`: doors, lids, a product that comes apart, a car that drives in, steam, snow. Decide whether people walk with buttons or by scrolling (`WALK` in `src/content.js`). Run `npm run ride` and look at the whole strip: the camera must never touch a wall and must see something worth seeing in every frame.

### 6. Check
Read `references/check.md`.
```bash
npm run build && npm run check
```
Fix every FAIL. Then look at all pictures again, large screen and phone. Open the site on a real phone: only a person can do that, so ask for it.
**Stop here** and hand over: the four best pictures, the mesh view, the output of `npm run check`, and a list of what you could not test.

### 7. Link
Read `references/ship.md`. First a private preview link. The public domain only when the client says so.

## How to judge your own picture

Take the picture, open it, and answer these in writing before you go on. Fix the worst one first, one change at a time.

- **Where does the eye go?** If the answer is "everywhere", lower the sky light and leave one lamp strong.
- **Is something floating?** Then its contact shadow is missing: bake again, or push it 2 mm into the floor.
- **Does it look like plastic?** Vary the roughness, round the edges, add one small irregular detail.
- **Does it look like a toy?** Check the sizes in metres, thin the edges, put the camera at 1.5 to 1.7 m.
- **Can you see a texture repeat?** Make the tile larger and lay a second, slower noise over it.
- **Are the words readable?** Move the picture with `shift`, not the words.
- **Would the client post this picture?** If not, stay on this step.

## Limits

| | Limit | Why |
| --- | --- | --- |
| Weight of the finished site | 6 MB | people on mobile data |
| Triangles in one view | 900,000, better 500,000 | older phones |
| Draw calls in one view | 150 | join parts that share a material |
| Light map | one picture, 2048 px | memory on phones |
| Pictures per second | 50 or more on a normal laptop | below that a walk feels broken |

`npm run check` measures all of them. If the client wants more, tell them what it costs.

## Rules

1. **Look at your own work.** After every change take a picture and open it. "The code is right" is not a result.
2. **Never say it is finished** before `npm run check` passes and you have opened the pictures it was judged on.
3. **Say what was not tested.** A hidden browser has no graphics card. Speed and touch need a real device.
4. **Do not invent.** Prices, sizes, reviews, addresses: ask, or label them as samples.
5. **A real product needs a real model** (from CAD, a scan, or a licensed file). Do not guess a client's shoe or car from memory.
6. **No other company's logo, character or design,** also not "similar to" one. Check the licence of every file you did not make, and note it in `NOTICE.md` of the site.
7. **No keys or passwords in the code.** `.env` files stay out of git.
8. **Keep the engine.** Change `src/content.js`, `src/style.css` and `src/scene/*` freely. Touch `src/engine/*` only to add something the scene really needs, and say so.

## Which file does what

| Change this | in this file |
| --- | --- |
| words, buttons, price, colours, WhatsApp number, scroll or buttons | `src/content.js` |
| fonts, page colours, layout | `src/style.css`, first block |
| building, furniture, lamps | `src/scene/pavilion.js` |
| the product built in code | `src/scene/chair.js` |
| list of GLB models, how surfaces take light, the skies | `src/scene/stage.js` |
| what things are made of | `src/scene/materials.js` |
| sky, hills, grass, water | `src/scene/garden.js` |
| camera stops and paths | `src/scene/stops.js` |
| doors, lids, vehicles, steam, snow: what moves by itself | `src/scene/moving.js` |
| dusk, night, quality for phones | `src/scene/world.js` |

## Commands in the site folder

| Command | What you get |
| --- | --- |
| `npm run dev` | the site in a browser, reloads by itself. Press P for the camera position |
| `npm run look` | all stops on one sheet: `shots/look.jpg` and `shots/look-phone.jpg` |
| `npm run look -- --stop room --night --mesh 50 --bare` | one stop, large. Also `--colour`, `--turn "0.8,0.1"`, `--phone`, `--size 1920x1080`, `--out name.png` |
| `npm run ride` | the walk through all stops as a strip: `shots/ride.jpg` |
| `npm run bake -- --quick` | draft light, about 15 seconds |
| `npm run bake` | final light, a few minutes: 7 on two processor cores |
| `npm run model -- public/models/car.glb` | size, triangles, materials and problems of a GLB file |
| `npm run poster` | new pictures for behind the 3D, after the scene changed |
| `npm run check` | uses the site like a visitor and lists what is wrong |
| `npm run build` | the finished site in `dist/` |

One sheet costs you far fewer tokens than eight single pictures. Use the sheet to find the weak stop, then open that one large.

## More help

- Something looks wrong and you do not know why: `references/lessons.md`, sorted by what you see.
- You need a long walk through many rooms, a sun that moves, mountains, a forest or a steam engine: `references/kohsar.md` says where each of these lives in the train's source.
