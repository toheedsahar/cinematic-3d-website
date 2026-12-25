# KOHSAR, the mountain night train

An imagined luxury train crosses a stone viaduct at sunset. You can lift the roofs off three carriages, walk through them from end to end, sit down at a table, and leave through the last door. All of it is drawn live in the browser.

![Engine, dining carriage, cabin and lounge](../../docs/images/kohsar.jpg)

```bash
node serve.mjs          # then open http://localhost:5180
```

It needs internet for three.js and the fonts, and a browser with WebGL 2.

- What is in which file, and how it was made: [`references/kohsar.md`](../../references/kohsar.md)
- `site/` is the whole site. It has no build step: change a file, reload the page.
- `tools/` made the pictures, the landscape and the light. You need them only if you want to change those.
