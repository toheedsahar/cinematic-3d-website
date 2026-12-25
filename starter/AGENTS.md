# This site

A website that is one live 3D scene, made with the `cinematic-3d-website` kit (three.js and Vite). If the skill of that name is available, follow it: it has a guide for every step.

## Where things are

- `src/content.js`: words, buttons, price, colours, WhatsApp number, scroll or buttons
- `src/scene/`: building, product, lamps, materials, garden, camera stops, moving things
- `src/engine/`: shared machinery. Leave it alone unless the scene really needs something new
- `public/light/`: written by the light baker, never by hand

## How to work

1. Changed a shape, a lamp or a model? `npm run bake -- --quick`, later once `npm run bake`.
2. After every change: `npm run look`, then open `shots/look.jpg` and `shots/look-phone.jpg` and look at them.
3. Changed a path or something that moves? `npm run ride`, then open `shots/ride.jpg`.
4. The scene looks different now? `npm run poster`.
5. Before you call anything finished: `npm run build && npm run check`. Fix every FAIL and say what was not tested.

## Rules

- Do not invent prices, sizes, names or reviews. Ask, or mark them as samples on the page.
- No other company's logo, character or design.
- Files somebody else made go into `NOTICE.md` with their licence.
- Movement uses `dt` or `LIGHT.uTime`, never timers.
- No keys or passwords in the code.
