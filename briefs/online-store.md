# Brief: 3D product page for an online store

## Message

```
Use the cinematic-3d-website skill.

What:       A 3D product page. The product stands on a small stage and the visitor turns it with a finger.
Who for:    [name of the brand]. Product: [shoe, bag, watch, furniture]. Customers come from Instagram, on their phone.
Reference:  Six photos are attached: front, back, both sides, top, bottom. The product must look exactly like this.
What happens: Turn it, come closer to three details, change the colour, press Add to cart.
Limits:     Do not change shape, logo or colours of the product. The page must work inside our Shopify store.
Proof:      First one picture of the product from the same angle as photo 1, side by side with the photo.
            After my yes build the rest. At the end run npm run check and tell me what you could not test.

Facts:      Name, price, sizes, colours with codes, link of the product in the store: [here].
Files:      Photos: [attached]. 3D model, if there is one: [attached].
```

## What you need before you start

- **A 3D model of the real product**, best from a scan or from the maker. Read `../references/models.md`. With photos only, say honestly what is possible: an artist or a scan is the right way for a product people will compare with the real thing.
- The colours as codes, or a photo of each colour in daylight.
- A test shop for the cart button.

## Suggested stops

whole product, detail 1, detail 2, detail 3 (for example sole, seam, clasp), then price and cart.

## Where the work is

- Drop the garden, the pool and the house. Keep the plinth, the ring of light and one curved wall behind it. That makes the page light: aim for 2 MB.
- Compare with the photos: same lens, same angle, same light, both pictures side by side. Correct the colour of the material until the two match in daylight, not under the orange lamps.
- Stops with `orbit: true`. For details move `look` onto the detail and come closer, with a longer lens (fov 25 to 30).
- The cart: see "Inside Shopify" in `../references/page.md`.
