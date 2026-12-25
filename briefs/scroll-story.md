# Brief: scroll story

For launching a product or showing how something is made. The visitor only scrolls. The camera moves, the product opens, comes apart and goes together again.

## Message

```
Use the cinematic-3d-website skill.

What:       A 3D page that tells the story of [product] while the visitor scrolls.
Who for:    [name of the brand]. People who come from a link or an advert, most of them on a phone.
Reference:  The attached reel or page. I want its pace and its calm. The design must be our own.
What happens: Scrolling moves the camera. 1. the whole product in the dark, 2. it turns into the light, 3. it comes apart
            and we see what is inside, 4. it goes together again, 5. price and one button: [Order on WhatsApp].
Movement:   WALK = 'scroll'. It must also run backwards when someone scrolls up.
Limits:     Six stops at most. No text longer than two lines. It must run well on a mid-range phone.
Proof:      First one picture of stop 1, wide and on a phone. After my yes build the rest.
            Then the walk as a strip of pictures (npm run ride). At the end run npm run check and tell me what you could not test.

Facts:      Name, price, what is inside, what each part does: [here]. Do not invent missing ones, ask me.
Files:      3D model with separate parts: [attached]. Logo: [attached].
```

## What you need before you start

- **A model made of separate parts**, each with a name. One solid lump cannot come apart. Read `../references/models.md`.
- The order of the story in five or six short sentences. Write it before the first picture. If it is boring as text, 3D will not save it.

## Suggested stops

whole, turn, apart, one detail, together with price and button.

## Where the work is

- `WALK = 'scroll'` in `src/content.js`. The recipes for coming apart, also tied to the scroll bar, are in `../references/motion.md`.
- Parts that fly apart show their inside faces. Bake the model apart, and let `moving.js` push it together, then no inside is black.
- Give each stop time to be read: `#film i { height: 170vh }`. Longer stops for longer texts.
- Try it with a finger on a real phone early. Scrolling is what people feel first.
