// check.mjs - uses the site like a visitor and reports what is wrong. Run it before you show the site to anyone.
//
//   npm run check             the site as it is in this folder
//   npm run check -- --gpu    also measures pictures per second on this computer's graphics card (a window opens)
//
// Every line says what was measured. The limits are at the top: change them only if the client agrees to a heavier page.
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, arg, launch, serve, open, pose, listen, arrive } from './lib/browser.mjs';

const LIMITS = { megabytes: 6, triangles: 900000, calls: 150, tap: 44, fps: 50 };
const site = await serve(),
  browser = await launch(),
  results = [],
  todo = []; // not wrong, but nobody should publish it like this
const say = (ok, what, detail = '') => {
  results.push({ ok, what, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${what}${detail ? '  (' + detail + ')' : ''}`);
};
const list = (a) => a.slice(0, 4).join(' | ');

for (const [name, o] of [
  ['large screen', { width: 1440, height: 900 }],
  ['phone', { width: 390, height: 844, phone: true }],
]) {
  console.log(`\n${name}, ${o.width} x ${o.height}`);
  const { page, context, errors, files, failed } = await open(browser, site.url, o);
  if (failed) {
    say(false, 'the 3D view starts', failed.split('\n')[0]);
    await context.close();
    continue;
  }
  say(true, 'the 3D view starts');
  const order = await page.evaluate('app.order');
  let worst = { triangles: 0, calls: 0 };
  for (const stop of order)
    for (const night of [false, true]) {
      const i = await pose(page, { stop, night });
      worst = { triangles: Math.max(worst.triangles, i.triangles), calls: Math.max(worst.calls, i.calls) };
    }
  say(
    worst.triangles <= LIMITS.triangles,
    'triangles in the heaviest view',
    `${worst.triangles.toLocaleString('en')}, limit ${LIMITS.triangles.toLocaleString('en')}`,
  );
  say(worst.calls <= LIMITS.calls, 'draw calls in the heaviest view', `${worst.calls}, limit ${LIMITS.calls}`);
  // is anything drawn at all? A black or flat picture counts as a failure
  const flat = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 32;
    const g = c.getContext('2d');
    app.world.draw();
    g.drawImage(app.world.renderer.domElement, 0, 0, 32, 32);
    const d = g.getImageData(0, 0, 32, 32).data,
      v = [];
    for (let i = 0; i < d.length; i += 4) v.push(d[i] * 0.3 + d[i + 1] * 0.6 + d[i + 2] * 0.1);
    const m = v.reduce((a, b) => a + b) / v.length;
    return [m, Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length)];
  });
  say(flat[0] > 8 && flat[1] > 6, 'the picture is not empty', `brightness ${flat[0].toFixed(0)}, contrast ${flat[1].toFixed(0)}`);

  // press every button at every stop and see that it leads somewhere
  const dead = [],
    small = [],
    out = [];
  for (const stop of order) {
    await pose(page, { stop });
    const facts = await page.evaluate((tap) => {
      const r = [],
        bad = [],
        lost = [];
      for (const b of document.querySelectorAll('button, #dock a')) {
        const q = b.getBoundingClientRect();
        if (!q.width || getComputedStyle(b).visibility === 'hidden') continue;
        const n = (b.textContent || b.getAttribute('aria-label') || b.id).trim();
        r.push(n);
        if (Math.min(q.width, q.height) < tap - 0.5) bad.push(`${n} ${q.width.toFixed(0)}x${q.height.toFixed(0)}`);
        if (q.left < -0.5 || q.top < -0.5 || q.right > innerWidth + 0.5 || q.bottom > innerHeight + 0.5) lost.push(n);
        if (!n) lost.push('a button without a name');
      }
      return { bad, lost };
    }, LIMITS.tap);
    small.push(...facts.bad.map((n) => `${stop}: ${n}`));
    out.push(...facts.lost.map((n) => `${stop}: ${n}`));
    for (let i = 0, n = await page.locator('#dock button').count(); i < n; i++) {
      await pose(page, { stop });
      const b = page.locator('#dock button').nth(i),
        label = await b.textContent();
      await (o.phone ? b.tap() : b.click());
      await arrive(page);
      const [at, to] = await page.evaluate(
        ([stop, i]) => [app.world.director.at, app.PAGES[stop].buttons.filter((b) => b.to !== 'order')[i].to],
        [stop, i],
      );
      if (at !== to) dead.push(`${stop}: ${label}`);
    }
  }
  for (const stop of order) {
    await page.evaluate((s) => document.querySelector(`#tabs button[data-stop="${s}"]`).click(), stop);
    await arrive(page);
    if ((await page.evaluate('app.world.director.at')) !== stop) dead.push('tab: ' + stop);
  }
  say(!dead.length, 'every button leads to its place', list(dead));
  say(!small.length, `buttons are at least ${LIMITS.tap} px`, list(small));
  say(!out.length, 'no button is cut off or without a name', list(out));
  say((await page.evaluate('document.documentElement.scrollWidth - innerWidth')) <= 0, 'no sideways scrolling');
  const drag = await page.evaluate(() => {
    const d = app.world.director,
      a = d.shown.q.clone();
    d.drag(120, 0);
    d.update(0.05);
    return a.angleTo(d.shown.q);
  });
  say(drag > 0.05, 'dragging turns the view', `${((drag * 180) / Math.PI).toFixed(0)} degrees for 120 px`);
  say(!errors.length, 'no errors in the console', list(errors));
  if (!o.phone) {
    const lost = files.filter((f) => f.status >= 400);
    say(!lost.length, 'every file is found', list(lost.map((f) => f.url)));
    const { number, brand } = await page.evaluate(() => ({
      number: app.PRODUCT.whatsapp.number,
      brand: document.getElementById('brand').textContent,
    }));
    if (!number) todo.push('the WhatsApp number is empty: PRODUCT.whatsapp.number in src/content.js');
    if (brand === 'Shaam') todo.push('name, words and prices are still those of the sample: src/content.js and index.html');
  }
  await context.close();
}

console.log('\nspecial visitors');
{
  // someone who asked their system for less motion: no camera flights
  const { page, context } = await open(browser, site.url, { calm: true, width: 1000, height: 700 });
  await page.click('#dock button');
  await listen(page);
  await page.evaluate('app.step(0.05)');
  say(
    await page.evaluate('!app.world.director.move && app.world.director.at !== app.order[0]'),
    'less motion: the camera cuts instead of flying',
  );
  await context.close();
}
{
  // a browser without WebGL: a picture and a sentence, not an empty page
  const { page, context, failed } = await open(browser, site.url, {
    width: 1000,
    height: 700,
    block: () => {
      const g = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (t, ...a) {
        return /webgl/.test(t) ? null : g.call(this, t, ...a);
      };
    },
  });
  const s = await page.evaluate(() => {
    const p = document.querySelector('#poster img'),
      m = document.getElementById('sorry');
    return [!!p && p.naturalWidth > 600, !m.hidden];
  });
  say(
    !!failed && s[0] && s[1],
    'without WebGL the poster and a message stay',
    `poster ${s[0] ? 'shown' : 'missing or too small'}, message ${s[1] ? 'shown' : 'missing'}`,
  );
  await context.close();
}
console.log('\nthe finished site in dist/');
const dist = path.join(ROOT, 'dist');
if (fs.existsSync(dist)) {
  const built = await serve({ built: true }),
    { page, context, files, errors, failed } = await open(browser, built.url, { width: 1000, height: 700 });
  const lost = files.filter((f) => f.status >= 400);
  say(
    !failed && !errors.length && !lost.length,
    'it starts, with every file in place',
    list([failed, ...errors, ...lost.map((f) => f.url)].filter(Boolean)),
  );
  const newest = (d) =>
    Math.max(
      ...fs
        .readdirSync(d, { withFileTypes: true })
        .map((e) => (e.isDirectory() ? newest(path.join(d, e.name)) : fs.statSync(path.join(d, e.name)).mtimeMs)),
    );
  say(
    newest(dist) >= Math.max(newest(path.join(ROOT, 'src')), newest(path.join(ROOT, 'public'))),
    'it holds the latest changes',
    'if not: npm run build',
  );
  await context.close();
  await built.close();
  let sum = 0; // only what the visitor can download
  const weigh = (d) =>
    fs
      .readdirSync(d, { withFileTypes: true })
      .forEach((e) => (e.isDirectory() ? weigh(path.join(d, e.name)) : (sum += fs.statSync(path.join(d, e.name)).size)));
  weigh(dist);
  say(sum / 1048576 <= LIMITS.megabytes, 'weight', `${(sum / 1048576).toFixed(1)} MB, limit ${LIMITS.megabytes} MB`);
} else console.log('----  not checked: run npm run build first');

if (arg('gpu')) {
  // real speed, on this computer
  const { page, context } = await open(browser, site.url, { width: 1440, height: 900, hold: false });
  const fps = await page.evaluate(
    () =>
      new Promise((ok) => {
        let n = 0,
          t0 = performance.now();
        const f = (t) => {
          n++;
          t - t0 > 4000 ? ok((n * 1000) / (t - t0)) : requestAnimationFrame(f);
        };
        requestAnimationFrame(f);
      }),
  );
  say(fps >= LIMITS.fps, 'pictures per second here', `${fps.toFixed(0)}, limit ${LIMITS.fps}. A phone must be tried by hand`);
  await context.close();
} else console.log('----  speed not measured: this browser draws without a graphics card. Use -- --gpu, and try a real phone');

if (todo.length) console.log('\nstill to do before the site goes public\n  ' + todo.join('\n  '));
const bad = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - bad} passed, ${bad} failed`);
await browser.close();
await site.close();
process.exit(bad ? 1 : 0);
