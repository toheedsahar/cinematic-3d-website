# Step 5b. The page around the scene

The scene is the page. Words and buttons only help.

## Words

All in `src/content.js`. For each stop: a title of two to six words, one short line, one main button, at most one second button.

- Say what is there and what to do: "The evening room", "See the chair". Not "Experience luxury redefined".
- Numbers and names come from the client. Anything you made up is marked as a sample on the page (`BRAND.note`).
- The two small hints on the page ("Drag to look around", "Scroll to walk on") are in `HINTS`.
- The client's language comes first. For Urdu or Arabic set `lang` and `dir="rtl"` on the element and load a font that has the letters.

## The button that earns money

Every site ends in one action. The starter opens WhatsApp with the chosen colour already written in the message: put the number into `PRODUCT.whatsapp.number` (digits only, with country code). Other endings: a booking form, a phone link, Add to cart.

Test the link yourself with a real number before you hand over.

**Inside Shopify:** build the site, host `dist/` (for example on Vercel), and show it in the product page with an `iframe`. For the cart button send the variant id to the page around it:

```js
parent.postMessage({ type: 'add-to-cart', variant: 1234567890 }, 'https://the-shop.com');
```

and let a small script in the theme listen, check `event.origin`, and call Shopify's `/cart/add.js`. Ask the client for a test shop, never try it in the live one first.

## Look

The first block of `src/style.css` holds colours and the font. Take the accent colour from the scene (a lamp, the product), not from a palette website. One typeface is enough. Swap it with `npm install @fontsource-variable/<name>` and change the import in `main.js`, so no outside font server is needed.

## Things that must stay

| | Why |
| --- | --- |
| the poster picture behind the 3D | shows at once, and stays if 3D cannot start. Replace it with a picture of **your** scene: see below |
| the sentence for browsers without WebGL | otherwise those visitors see nothing |
| buttons of 44 px or more | fingers |
| real `<button>` and `<a>` elements, visible focus, arrow keys | people without a mouse |
| `aria-live` on the words | screen readers hear where they are |
| "Drag to look around" at the second stop | most people do not know they can |

## New poster

After the last change of the scene:

```bash
npm run poster        # writes public/poster.jpg and public/poster-tall.jpg from the first stop
```

`poster.jpg` is also the picture that appears when somebody shares the link.

## Words for search engines

A 3D scene has no text that Google can read. Fill in `<title>`, `description` and the `og:` lines in `index.html`, and if the client depends on search, add a normal text section or a second page with the facts.
