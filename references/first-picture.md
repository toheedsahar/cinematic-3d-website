# Step 2. The first picture

One still of the main view, good enough for a poster. Nothing else yet: no buttons, no second room, no animation. Changing one picture takes minutes. Changing a finished site takes days.

## Order of work

1. **Boxes first.** Block out the scene with `k.bx(...)` in real sizes. A door is 2.1 m high, a chair seat 0.42 m, a car 4.4 m long, a person's eye 1.6 m.
2. **Place the camera** before any detail. Low and further away with a long lens (fov 30 to 40) makes things look valuable. High with a wide lens makes them look like toys. In a room you need fov 55 to 65.
3. **One main light.** Decide where it comes from. Everything else is weaker.
4. **Sky or background.** It is half of the picture and sets the mood of the rest.
5. **Three depths.** Something near (water, grass, a door frame), the subject, something far (hills, city, a second room).
6. **Warm against cool.** Warm lamps against a blue evening, or a cool subject in warm light. One of the two leads.
7. Then detail, only where the eye goes.

```bash
npm run bake -- --quick                              # after each change of shape or lamps
npm run look -- --stop house --bare                  # the picture without words
npm run look -- --stop house --phone                 # the same place on a phone
```

## What makes a picture look expensive

- **Quiet.** One subject. Big calm areas around it. Take things away until it hurts, then put one back.
- **Light that falls off.** A lamp makes a pool of light, not an even room.
- **Contact.** Dark thin lines where things touch the floor.
- **Edges.** Nothing real has a perfectly sharp edge. Bevels of 2 to 10 mm catch light.
- **Reflections.** Still water, a polished floor, dark glass. One reflecting surface doubles the effect of every lamp.
- **Air.** Far things are paler and closer to the colour of the sky.
- **Small disorder.** A blanket over the bed, books that are not parallel, one branch that sticks out.

## Leave room for words

On a wide screen the words stand bottom left, on a phone in the lower 40 percent. Do not move the subject in the scene for that, shift the picture: `shift: [0.3, 0.02]` in `src/scene/stops.js` moves it to the right, `tall.shift: [0, 0.36]` moves it up on phones.

## The question to the client

Send one wide and one phone picture and write, in the client's language:

> This is the main view. Is this the right feeling? What should change: the light, the colours, the place, or the object itself? When you say yes I build the rest.

Wait for the answer.
