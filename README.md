# Cinematic 3D Website Kit

Build a website that is one live 3D place. The visitor arrives outside, walks in, looks around, picks a colour and orders.

![One scene, two views: bare triangles on the left, the finished picture on the right](docs/images/hero.jpg)

This folder is two things at once:

- **a skill for Claude.** `SKILL.md` and `references/` teach the AI the whole way from the brief to the public link.
- **a working starter site.** Copy it, install, run. Every new site begins this way.

It comes from building [KOHSAR](examples/kohsar), a night train in the mountains that you can walk through. The full source of the train is included.

Made with Claude Opus 5.6. MIT licence, use it for your own work.

## Samples

| A house on the water | A night train in the mountains |
| --- | --- |
| ![The walk: outside, through the door, to the chair, another colour, night](docs/images/walk.webp) | ![The train on the viaduct, the dining car, a cabin and the lounge](docs/images/kohsar-ride.webp) |
| [`starter/`](starter): walk in, look at the chair, change its colour, turn on night | [`examples/kohsar/`](examples/kohsar): lift the roofs and walk through the carriages |

## See it run

You need [Node.js](https://nodejs.org) 22.12 or newer. The version marked LTS is right.

```bash
node scripts/new-site.mjs ../my-site
cd ../my-site
npm install
npm run dev
```

Open the address it prints. Drag to look, press the buttons, try **Night** and **3D mesh**. The glass door opens when you walk up to it.

<sub>The house is the starter itself: 45,000 triangles of building and furniture, no photo, no downloaded model.</sub>

![The four stops of the starter](docs/images/stops.jpg)

## Work with Claude Code and an API key

1. **Install** Claude Code. Windows PowerShell: `irm https://claude.ai/install.ps1 | iex`. macOS, Linux, WSL: `curl -fsSL https://claude.ai/install.sh | bash`. Other ways: [setup page](https://code.claude.com/docs/en/setup).
2. **Put the skill in place.** Copy this whole folder to `.claude/skills/cinematic-3d-website/` inside your site folder, or to `~/.claude/skills/cinematic-3d-website/` to have it in every project. `SKILL.md` must sit directly in that folder.
3. **Set the key** in the terminal, never in a file of the project, and start in the site folder:

   ```bash
   export ANTHROPIC_API_KEY="..."           # Windows PowerShell:  $env:ANTHROPIC_API_KEY = "..."
   cd my-site
   claude --model opus
   ```

4. **Send the brief.** Take one from [`briefs/`](briefs), fill in the brackets, attach the files, and put this in front:

   ```
   /cinematic-3d-website
   ```

Claude then asks what is missing, makes the first picture and stops for your yes.

**Another AI tool?** Give it this folder and write: "Read SKILL.md and follow it. Open a file from references/ when its step begins."

**No AI at all?** The guides are written for people too. Start with [`SKILL.md`](SKILL.md).

## The seven steps

| | Step | You get | Stop and ask the client? |
| --- | --- | --- | --- |
| 1 | [Reference and brief](references/brief.md) | five facts and one sentence for the idea | if a fact is missing |
| 2 | [First picture](references/first-picture.md) | one still, wide and on a phone | **yes** |
| 3 | Shape: [in code](references/modelling.md) or [from files](references/models.md) | everything built, in real sizes | |
| 4 | [Light](references/light.md) and [materials](references/materials.md) | soft shadows, dusk and night | |
| 5 | [Camera path](references/camera.md), [movement](references/motion.md) and [page](references/page.md) | the walk, doors that open, words, buttons, order link | |
| 6 | [Check](references/check.md) | a tested site, on a real phone too | **yes** |
| 7 | [Link](references/ship.md) | preview first, then the client's domain | **yes** |

## Commands in a site folder

| Command | What it does |
| --- | --- |
| `npm run dev` | work on it in the browser |
| `npm run look` | pictures of every stop, large screen and phone, in `shots/` |
| `npm run ride` | the walk as a strip of pictures |
| `npm run bake -- --quick` | draft of the light, for while you move things |
| `npm run bake` | the final light |
| `npm run model -- file.glb` | what is inside a 3D model and what is wrong with it |
| `npm run poster` | new pictures for behind the 3D |
| `npm run check` | uses the site like a visitor, lists what fails |
| `npm run build` | the finished site in `dist/`, for any host |

## How it can run on a phone

Good light is too much work for a phone. So `npm run bake` follows about 1.5 billion light rays on your computer and stores the result in one picture of 200 KB. That picture keeps three lights apart, and the page mixes them live:

![Lamps only, sky only, last glow only, and all three together](docs/images/three-lights.jpg)

<sub>Top: lamps only, sky only. Bottom: the last glow only, all together. Sky and glow are drawn three times brighter here, so that you can see them.</sub>

That is why dusk can turn into night with one click and nothing has to be worked out again. No Blender is needed, the baker is part of the kit.

## What is in the folder

```
SKILL.md              the way of working, for Claude and for you
AGENTS.md, CLAUDE.md  the same in three lines, for AI tools that open this folder directly
references/           one guide per topic, with values, examples and fixes
briefs/               ready first messages: car showroom, property, online store, scroll story, blank
scripts/new-site.mjs  copies the starter into a new folder
starter/
  src/content.js      every word, price and colour of the page
  src/scene/          building, furniture, lamps, garden, camera stops, moving things
  src/engine/         modelling kit, baked light, camera, movement, steam and snow, GLB models
  tools/              baker, pictures, checks
  AGENTS.md           short rules that travel with every new site
examples/kohsar/      the night train, full source
```

## Keep the API bill small

- Look at one sheet (`npm run look`) instead of eight single pictures.
- Bake with `--quick` until nothing moves any more.
- Finish the first picture before anything else. Changing a finished site is what costs money.
- Type `/usage` to see what the session has cost, and `/clear` before you start something unrelated.
- The owner of the key can set a [spend limit](https://platform.claude.com/docs/en/build-with-claude/workspaces#workspace-limits) in the Claude Console.

## When something does not work

| You see | Do this |
| --- | --- |
| `No browser found` when taking pictures | `npx playwright install chromium`. Chrome or Edge on your computer is used too, if there is one |
| options after `--` are ignored in Windows PowerShell | some npm versions lose the two dashes there. Call the tool itself: `node tools/look.mjs --stop chair`, `node tools/bake/bake.mjs --quick` |
| "The scene changed after the light was baked" | `npm run bake` |
| a surface is black | it faces the wrong way, see [lessons](references/lessons.md) |
| the client sees a Vercel login | use a shareable link, see [link](references/ship.md) |
| it is slow on a phone | the order of what to take away is in [check](references/check.md) |

## Tested, and not tested

Tested on 24 December 2026 on Linux with Node 22.24, in a hidden Chromium that draws without a graphics card. The new site, its build and its 26 checks were run again on 25 December.


- this folder unpacked in an empty place, a new site made from it, pictures, draft light, build and check: 26 of 26 points passed, with buttons and with scrolling
- the finished site used on its own clock: click, wheel, keys, colours, night, a finger that scrolls
- a GLB model brought in with the commands from `models.md`
- every recipe in `motion.md`, copied word for word
- KOHSAR from this folder: every view, large screen and phone size. All its tools ran too, the light bake with a small test picture

Not tested, please do it and write down what you find:

- Windows and macOS. Nothing here is written for one system only, but it has not been tried there
- real phones and real graphics cards: speed, touch, heat. `npm run check -- --gpu` counts pictures per second on your computer
- Safari and Firefox
- the skill inside Claude Code with an API key, the upload to Vercel and the frame inside Shopify. These parts follow the official documentation

## Licence

[MIT](LICENSE), by Py'otr (Toheed Sahar). Parts that others made keep their own licences, they are listed in [NOTICE.md](NOTICE.md).
