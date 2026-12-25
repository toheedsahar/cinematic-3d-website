# Lessons already paid for

Sorted by what you see. All of them happened while the train or the starter was built.

## The picture

| You see | Reason | Fix |
| --- | --- | --- |
| a surface is black after baking | it faces the wrong way | `flip: true` in that `grid`. The seat of the starter's chair was black for this reason |
| things float | no contact shadow, or a gap of a few millimetres | bake again, or sink the object 2 mm |
| a bed, sofa or table cloth looks like cardboard | flat sheet with a straight end | let the cloth reach lower and fold, swell the edges |
| the inside of a chest or a car is black when it opens | it was closed while the light was baked | build it open, close it in `moving.js` |
| flicker where two surfaces meet | both lie in the same plane | 2 mm distance, or `polygonOffset` for thin stickers |
| thin lines turn into dashes far away | the line is thinner than a pixel | fade it with `fwidth`, see the floor joints |
| an LED strip shows single dots on the floor | too few lamps along it | three times as many with a third of the power |
| still water looks like melted glass | ripples too large and too strong | small, fast, weak ripples. Pull the mirror picture more up and down than sideways |
| brass is black | nothing bright around it, or it is in a dark corner of the light map | a lamp nearby, roughness .25 to .35 |
| everything is orange | lamp colour too strong, and the film curve adds to it | lamps at (1, .69, .43), not (1, .5, .2) |
| the scene is grey in the evening | sky light too strong compared with the lamps | lower `uSky`, raise `uLamps` |
| glass is invisible | no reflection at its edges | the `glass` material picks the inside or the outside photograph by where the camera stands |
| leaves or grass sparkle | smaller than a pixel | fewer and larger ones far away, more haze |

## The camera

| You see | Reason | Fix |
| --- | --- | --- |
| it flies through a wall | the smooth curve cuts the corner | a point in the middle of the door, one before, one after |
| the view swings wildly at the start of a walk | it looks along the path at once | the kit eases out of the old view first. Do not shorten the walk below 1.8 s |
| on a phone the product is behind the words | same framing as on the large screen | an own `tall` view with `shift: [0, .3]` |
| dragging feels wrong | same direction inside and outside | inside the head turns, around an object the camera walks: opposite signs, already in `drag()` |

## The browser

| You see | Reason | Fix |
| --- | --- | --- |
| the light map is shifted or upside down | `flipY`, mipmaps or the wrong UV channel | `flipY = false`, no mipmaps, `channel = 1`, geometry attribute `uv1` |
| the light sits on the wrong objects | the shape changed after baking | `npm run bake`. The page compares fingerprints and warns you |
| the first walk stutters | shaders and textures are prepared at the moment they are first seen | draw everything once behind the loading bar, `compileAsync` |
| reflections show the inside of a wall | the photograph was taken inside an object | move `uBoxEye` to a free place in the room |
| it is fast on your laptop and slow on phones | too many pixels, not too many triangles | `dpr` 1.5 on phones, let `Pace` do the rest |
| error in `light.js` after an update of three.js | its shader text changed | stay on the version in `package.json`, or adapt the text that `swap()` looks for |

## The work

| What happened | What to do |
| --- | --- |
| hours went into details nobody saw | step 2: finish one picture first |
| "it should work" but it did not | open the picture. Every time |
| one big change broke three things | one change, one picture, then the next |
| the check passed and the page was still ugly | the check finds faults, not beauty. Use the questions in `SKILL.md` |
