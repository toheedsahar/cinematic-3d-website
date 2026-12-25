# Step 6. Check

There are three kinds of checking. You can do the first two alone. The third needs a person.

## 1. Look

```bash
npm run look          # shots/look.jpg and shots/look-phone.jpg
npm run look -- --night
npm run ride          # shots/ride.jpg
```

Open every sheet. A green list of tests does not tell you that the chair is floating.

## 2. Use it like a visitor

```bash
npm run build && npm run check
```

It opens the site in a hidden browser, on a large screen and on a phone size, and reports in plain words:

- the 3D starts, the picture is not empty, no errors, every file is found
- triangles and draw calls in the heaviest view, at dusk and at night
- every button is pressed and leads somewhere, is big enough for a finger, is not cut off, has a name
- dragging turns the view, nothing scrolls sideways
- visitors who asked for less motion get no camera flight
- a browser without WebGL shows the poster and a sentence
- the finished site in `dist/` starts, holds your latest changes and is light enough

Fix every FAIL. If a limit is wrong for this client, change it at the top of `tools/check.mjs` and tell the client why.

**Speed** is not measured, because the hidden browser has no graphics card. On a normal computer run `npm run check -- --gpu`: a window opens for a few seconds and the pictures per second are counted.

## 3. A real phone

Only a person can do this. Send the link and these six questions:

1. How many seconds until the 3D appears, on mobile data?
2. Does the walk from outside to inside look smooth or does it jump?
3. Can you read all words and reach all buttons with your thumb?
4. Turn the phone sideways and back. Is anything cut off?
5. Does the phone get hot after two minutes?
6. Press the order button. Does the right chat open, with the right text?

Try one iPhone and one cheaper Android if you can.

## If it is slow

Measure first, then take away in this order:

1. **Pixels.** Lower `dpr` for phones in `quality` (`src/scene/world.js`). It costs nothing you can see at 1.5, a little at 1.2.
2. **The mirror.** `pool: 0` switches the second drawing of the scene off, the water then shows only the sky.
3. **Smoothing.** `samples: 0`.
4. **Triangles.** Grass and leaves first, then segments of round things.
5. **Draw calls.** One material less is one call less.

`Pace` (`src/engine/pace.js`) already does the first three by itself while the page runs: it makes the picture softer when frames take too long, and sharper again when there is room.

If only the **start** is slow, look at the weight of `dist/` and at the size of the pictures. Light map and textures are the biggest files.

## What you hand over

- the four best pictures, one of them with the mesh line in the middle
- the output of `npm run check`
- the answers from the real phone
- a list titled "Not tested", even if it is short
