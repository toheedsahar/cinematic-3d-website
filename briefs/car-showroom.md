# Brief: car showroom

## Message

```
Use the cinematic-3d-website skill.

What:       A 3D website for a car showroom. One car on a turntable in our own hall, evening light, big windows.
Who for:    [name of the showroom], [city]. Most buyers open it on their phone.
Reference:  The attached reel. I want its light and its calm. The hall and the page must be our own design.
What happens: The visitor sees the hall from outside, walks in, walks around the car with a finger,
            picks one of 4 colours, opens the door, sits inside and looks around,
            and books a test drive on WhatsApp with the chosen colour in the message.
Limits:     No logo or design of a car maker that we have no permission for. It must run well on a mid-range phone.
Proof:      First one picture of the hall with the car, wide and on a phone. After my yes build the rest.
            At the end run npm run check, show me the result and tell me what you could not test.

Facts:      Prices, engine data, address and WhatsApp number: [here]. Do not invent missing ones, ask me.
Files:      The 3D model of the car as GLB: [attached]. Logo of the showroom: [attached].
```

## What you need before you start

- **The car as a 3D model.** A car cannot be guessed in code. Read `../references/models.md` for sources and for the list to send to a 3D artist. For the inside view the model needs an interior, ask for it by name.
- Permission to show the brand, or a neutral model without badges.

## Suggested stops

| Stop | What you see | Button |
| --- | --- | --- |
| hall | the glass front at dusk, the car glowing inside | Come in |
| car | walking around the car, colour picker | Sit inside |
| seat | from the driver's place, head turns freely | Back to the car |
| detail | wheel or light from close up | Book a test drive |

## Where the work is

- Paint: clearcoat, and long thin ceiling lamps whose reflections run along the body. That is what makes a car look real.
- Door: a separate part in the model with its hinge as the origin. The recipe is in `../references/motion.md` (a lid that opens at one stop). The car must stand in the bake with its doors open, otherwise the inside stays black.
- Inside: put `at` where the head of a driver is (about 1.15 m above the floor, 35 cm left or right of the middle), `fov` 70, and add a path through the open door.
- Weight: cars from CAD have millions of triangles. Stay under 300,000 for the whole car.
