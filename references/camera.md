# Step 5a. Camera path

The camera is the visitor's body. It has eye height, it uses doors, and it looks where it goes.

## Stops

A stop is a place where the camera rests. Four to seven are enough. Each needs one subject and one button.

```js
room: {
  at: [0.05, 1.99, 2.75],  look: [-0.42, 1.39, -1.9],  fov: 62,
  shift: [0.06, 0.05],                      // moves the whole picture right and up, to make room for the words
  tall: { at: ..., look: ..., fov: 74, shift: [0, 0.10] },      // the same stop on a phone held upright
  turn: [3.2, 0.5],                         // how far the visitor may turn, left-right and up-down, in radians
},
chair: { ..., orbit: true, low: 0.03, high: 0.75 },   // dragging walks around the thing instead of turning the head
```

Add `spin: 0.12` to an orbit and it turns slowly by itself until the visitor takes over.

**Find a stop by hand:** run `npm run dev`, drag to a good view, press **P**, copy the line from the console.

**Always set `tall`.** A wide picture cut to a phone loses its subject. Step back, use a wider lens (fov 56 to 74) and move the picture up, because the words cover the lower part.

## Paths

```js
['house', 'room', [[-4.2, 1.75, 10.2], [-1.4, 1.72, 6.6], [-0.87, 1.95, 4.3], [-0.9, 1.97, 3.2]]],
```

- A path works in both directions. Between stops without a direct path the camera takes the shortest chain of paths, so it never flies through a wall.
- Put one point **in the middle of every door** and one point a metre before and after it.
- Keep 40 cm away from walls and furniture.
- Eye height: 1.5 to 1.7 m above the floor you stand on. Going up steps, let it rise slowly.

The camera looks 2.4 m ahead along the path and turns to the next view near the end. Walks take between 1.8 and 9 seconds, depending on length and on how much the head has to turn.

## Walk by scrolling

Set `WALK = 'scroll'` in `src/content.js` and the scroll bar winds the camera along the same stops and paths, forwards and backwards. More in `motion.md`.

## Check every walk

```bash
npm run ride                                  # all walks as a strip of pictures, every half second
npm run ride -- --from house --to room --every 0.25
```

Look at **every** small picture. Is there one with only a wall in it? One where the camera is inside a chair? A sudden jump in direction? Move or add a point and take the strip again.

## People who get dizzy

Visitors who switched on "reduce motion" get a cut instead of a flight. It is built in (`director.still`). Do not add shaking, rolling or fast zooms for the others either.
