# Brief: property walk-through

## Message

```
Use the cinematic-3d-website skill.

What:       A 3D website where a buyer can walk through a house that is for sale or still being built.
Who for:    [name of the agency], [city]. Buyers who cannot come to see it, many of them abroad, on phone and laptop.
Reference:  Floor plan and 3 to 5 photos or drawings are attached. The mood is a calm evening.
What happens: The camera comes in through the gate, stops in the lounge, the kitchen and each bedroom.
            Every room shows its name, its size and one button: Book a visit.
Limits:     All measurements exactly as in the floor plan. If something is not in the plan, ask me, do not guess.
            If furniture is only decoration, say so on the page.
Proof:      First one picture of the lounge, wide and on a phone. After my yes build the rest.
            At the end run npm run check, show me the result and tell me what you could not test.

Facts:      Price, address, area, plot, date of completion, phone number: [here].
Files:      Floor plan with measurements: [attached]. Photos: [attached].
```

## What you need before you start

- A floor plan with numbers. A photo of a plan is fine if every number can be read.
- Ceiling height, window heights and door heights. They are missing on most plans: ask.
- Direction of north. The light depends on it.

## Suggested stops

gate, lounge, kitchen, one stop per bedroom, terrace. More than eight stops: add a small plan as a menu.

## Where the work is

- **Write the plan down as numbers first** (`src/scene/plan.js`: every wall as `[x0, z0, x1, z1]`, every door and window with width and height) and build walls from that list. Print the area of each room and compare it with the plan. That is your proof that the sizes are right.
- One light map holds a house of about 150 m² at good detail. For a bigger one lower the detail of walls and ceilings (`k.use('plaster', .5)`), and hide rooms that cannot be seen from the present one.
- Paths: one point in the middle of every door. Run `npm run ride` after every change of the plan.
- Honesty: a picture of a house that does not exist yet needs the words "computer picture, details may change" on the page.
