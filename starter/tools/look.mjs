// look.mjs - takes pictures of the site without opening a browser window. These are your eyes: look at them after every change.
//
//   npm run look                              every stop, large screen and phone, on one sheet      -> shots/look.jpg
//   npm run look -- --stop chair              one stop, full size                                   -> shots/chair.png
//        --night  --mesh 50  --colour Zaitoon  --turn "0.8,0.1"  --phone  --size 1920x1080  --bare (no words)  --out name.png
//   npm run ride                              the walk through all stops, frame by frame            -> shots/ride.jpg
//   npm run ride -- --from house --to room    one walk only
//   npm run poster                            the pictures behind the 3D, from the first stop       -> public/poster.jpg, poster-tall.jpg
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { ROOT, arg, launch, serve, open, pose, bare, listen } from './lib/browser.mjs';

const shots = path.join(ROOT, 'shots');
fs.mkdirSync(shots, { recursive: true });
const site = await serve(),
  browser = await launch();
const label = (t, w) =>
  Buffer.from(
    `<svg width="${w}" height="26"><rect width="${t.length * 8 + 16}" height="24" fill="#000a"/><text x="8" y="17" font-family="Verdana,sans-serif" font-size="13" fill="#fff">${t.replace(/[<&>]/g, '')}</text></svg>`,
  );
async function sheet(items, columns, file) {
  // items: { png, name }, all of one size
  const { width: w, height: h } = await sharp(items[0].png).metadata(),
    rows = Math.ceil(items.length / columns),
    layers = [];
  items.forEach((it, i) => {
    const left = (i % columns) * w,
      top = Math.floor(i / columns) * h;
    layers.push({ input: it.png, left, top }, { input: label(it.name, w), left, top });
  });
  await sharp({ create: { width: w * Math.min(columns, items.length), height: h * rows, channels: 3, background: '#111' } })
    .composite(layers)
    .jpeg({ quality: 88 })
    .toFile(file);
  console.log(path.relative(process.cwd(), file), `${w * Math.min(columns, items.length)} x ${h * rows}`);
}
const snap = async (page, width) =>
  sharp(await page.screenshot({ type: 'png' }))
    .resize({ width })
    .toBuffer();
const stop = (r) => {
  if (r.failed) {
    console.error('The page did not start:\n' + r.failed);
    process.exit(1);
  }
  return r;
};

if (arg('ride')) {
  const r = stop(await open(browser, site.url, { width: 800, height: 450 })),
    order = await r.page.evaluate('app.order'),
    from = arg('from', order[0]),
    legs = arg('to') ? [[from, arg('to')]] : order.slice(1).map((n, i) => [order[i], n]),
    out = [],
    every = +arg('every', 0.5);
  await bare(r.page);
  for (const [a, b] of legs) {
    await pose(r.page, { stop: a, night: !!arg('night') });
    await r.page.evaluate((b) => app.go(b), b);
    await listen(r.page);
    for (let secs = 0, there = false; !there && secs < 30;) {
      const [t, p, done] = await r.page.evaluate((every) => {
        const w = app.world,
          d = w.director;
        let t = 0;
        for (; t < every - 1e-6 && (!t || !d.resting); t += 0.05) app.step(0.05);
        w.draw();
        w.renderer.getContext().finish();
        const p = w.camera.position.toArray().map((v) => v.toFixed(1));
        return [t, p.join(' '), d.resting];
      }, every);
      secs += t;
      there = done;
      out.push({ png: await snap(r.page, 400), name: `${a} > ${b}  ${secs.toFixed(1)} s  at ${p}` });
      if (there) console.log(`${a} > ${b}: ${secs.toFixed(1)} s`);
    }
  }
  await sheet(out, 5, path.join(shots, 'ride.jpg'));
} else if (arg('poster')) {
  for (const [w, h, phone, name] of [
    [1600, 900, false, 'poster.jpg'],
    [900, 1600, true, 'poster-tall.jpg'],
  ]) {
    const r = stop(await open(browser, site.url, { width: w, height: h, phone }));
    await bare(r.page);
    await pose(r.page, { stop: arg('stop', await r.page.evaluate('app.order[0]')), night: !!arg('night') });
    const file = path.join(ROOT, 'public', name);
    await sharp(await r.page.screenshot({ type: 'png' }))
      .jpeg({ quality: 82, mozjpeg: true })
      .toFile(file);
    console.log(path.relative(process.cwd(), file), `${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
    await r.context.close();
  }
} else if (arg('stop')) {
  const [w, h] = String(arg('size', arg('phone') ? '390x844' : '1600x900'))
      .split('x')
      .map(Number),
    r = stop(await open(browser, site.url, { width: w, height: h, phone: !!arg('phone') }));
  if (arg('bare')) await bare(r.page);
  const info = await pose(r.page, {
    stop: arg('stop'),
    night: !!arg('night'),
    mesh: arg('mesh') === true ? true : +arg('mesh', 0),
    colour: arg('colour', ''),
    turn: arg('turn') ? String(arg('turn')).split(',').map(Number) : null,
  });
  const file = path.join(shots, arg('out', arg('stop') + '.png'));
  await r.page.screenshot({ path: file });
  console.log(path.relative(process.cwd(), file), `${info.triangles.toLocaleString('en')} triangles, ${info.calls} draw calls`);
  if (r.errors.length) console.log('errors:', r.errors);
} else {
  const big = stop(await open(browser, site.url)),
    order = await big.page.evaluate('app.order'),
    a = [];
  for (const s of order) {
    const i = await pose(big.page, { stop: s, night: !!arg('night') });
    a.push({ png: await snap(big.page, 800), name: `${s}  ${Math.round(i.triangles / 1000)}k triangles, ${i.calls} calls` });
  }
  await sheet(a, 2, path.join(shots, 'look.jpg'));
  await big.context.close();
  const small = stop(await open(browser, site.url, { width: 390, height: 844, phone: true })),
    b = [];
  for (const s of order) {
    await pose(small.page, { stop: s, night: !!arg('night') });
    b.push({ png: await snap(small.page, 390), name: s });
  }
  await sheet(b, order.length, path.join(shots, 'look-phone.jpg'));
  if (big.errors.length || small.errors.length) console.log('errors:', [...big.errors, ...small.errors]);
}
await browser.close();
await site.close();
process.exit(0);
