# Step 1. Reference and brief

The brief decides half of the result. "Make a website" gives you a white page with a logo. Five facts give you a direction.

## The five facts

| | Question | Good answer |
| --- | --- | --- |
| What | What is being shown? | A car showroom with one car on a turntable |
| Who for | Who will open it, and on what? | Buyers in Lahore, mostly on their phone |
| Reference | What should it feel like? | This reel, for its evening light and the slow walk in |
| Limits | What must not happen? | No other maker's logo. Must run on a mid-range phone |
| Proof | How will the client know it is right? | One picture first, then the whole site, then phone screenshots |

If something is missing, ask once, in plain words, four questions at most, and carry on with everything that does not depend on the answer.

## Reading a reference

Watch a reel frame by frame. In Claude Code you can cut it into one sheet and look at it:

```bash
ffmpeg -i reel.mp4 -vf "fps=1,scale=320:-1,tile=6x5" -frames:v 1 reel-sheet.jpg
```

Write down four things, one line each:

1. **Light.** Where does it come from, what colour is it, how dark are the shadows?
2. **Camera.** Eye height or drone? Fast or slow? Where does it stop?
3. **Depth.** What is near, in the middle, far away?
4. **The moment.** Which second made the client send this reel?

Then write one sentence that names the idea without naming the reference. For the train this was: "a warm lit object crossing a cold, huge landscape at dusk". That sentence is what you build. It is yours, the reel is not.

**Do not take over** the design of the object, its colours as a set, its name, logo, characters, exact camera framing or text. If the client asks for a copy of a protected design, say so and offer the same feeling with an own design.

## Choose the building method

| The subject | Method | File |
| --- | --- | --- |
| building, room, furniture, vehicle of your own design | in code with the kit | `modelling.md` |
| the client's real product or car | a finished GLB model | `models.md` |
| landscape, sky, water | code and shaders | `src/scene/garden.js`, `kohsar.md` |
| one product, nothing else | GLB on a small baked stage: keep the plinth and the room of the starter, drop the garden |

## Plan before code

Write this plan into `PLAN.md` in the site folder and show it together with the first picture:

```
Idea:     one sentence
Subject:  what the eye goes to at each stop
Stops:    name, what you see, the one button (4 to 7 stops)
Models:   built in code: ...   from files: ... (source, licence)
Ask:      facts that are still missing
```
