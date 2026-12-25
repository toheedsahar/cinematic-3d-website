// browser.mjs - opens the site in a hidden browser, for the picture and check tools.
import { chromium } from 'playwright';
import { createServer, preview } from 'vite';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');
export const arg = (name, fallback = false) => {
  const i = process.argv.indexOf('--' + name);
  if (i < 0) return fallback;
  const v = process.argv[i + 1];
  return v === undefined || v.startsWith('--') ? true : v;
};

// WebGL drawn by the processor: slow, but the same picture on every machine, also on servers without a graphics card.
// --gpu uses the real graphics card and shows the window; use it to measure speed.
const SOFT = ['--ignore-gpu-blocklist', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'];

export async function launch() {
  const gpu = arg('gpu'),
    o = { headless: !gpu, args: gpu ? ['--ignore-gpu-blocklist'] : SOFT };
  // your own path, Playwright's browser, or the Chrome or Edge that is already on this computer
  const ways = [
    ...(process.env.BROWSER_PATH ? [{ executablePath: process.env.BROWSER_PATH }] : []),
    {},
    { channel: 'chrome' },
    { channel: 'msedge' },
  ];
  let why;
  for (const w of ways) {
    try {
      return await chromium.launch({ ...o, ...w });
    } catch (e) {
      why = e;
    }
  }
  throw new Error('No browser found. Run: npx playwright install chromium\n' + String(why).split('\n')[0]);
}

// the site as it is in this folder, or, with { built: true }, the finished one in dist/
export async function serve({ built = false } = {}) {
  const quiet = { root: ROOT, logLevel: 'error', clearScreen: false, cacheDir: path.join(ROOT, 'node_modules/.vite-tools') }; // own cache: `npm run dev` may run at the same time
  const s = built
    ? await preview({ ...quiet, preview: { port: 0 } })
    : await createServer({ ...quiet, server: { port: 0, forwardConsole: false } });
  if (!built) await s.listen();
  return { url: `http://localhost:${s.httpServer.address().port}/`, close: () => s.close() };
}

// opens one page. hold: the tool moves the clock itself, so every picture is repeatable
export async function open(
  browser,
  url,
  { width = 1600, height = 900, phone = false, calm = false, hold = true, block = null } = {},
) {
  const context = await browser.newContext({
    viewport: { width, height },
    deviceScaleFactor: 1,
    isMobile: phone,
    hasTouch: phone,
    reducedMotion: calm ? 'reduce' : 'no-preference',
  });
  const page = await context.newPage(),
    errors = [],
    files = [];
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text().slice(0, 600));
  });
  page.on('pageerror', (e) => errors.push(String(e).slice(0, 600)));
  page.on('response', async (r) => {
    if (r.url().startsWith('http'))
      files.push({ url: r.url().replace(url, ''), status: r.status(), size: +(r.headers()['content-length'] || 0) });
  });
  if (block) await page.addInitScript(block);
  const start = Date.now();
  await page.goto(url + (hold ? '?hold' : ''));
  await page.waitForFunction('window.app', null, { timeout: 300000 });
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important }' });
  const failed = await page.evaluate('app.failed || ""');
  return { page, context, errors, files, failed, ms: Date.now() - start };
}

// jump to a stop, let things settle for a moment, draw one frame
export const pose = (page, o) =>
  page.evaluate(async (o) => {
    const { world } = app,
      d = world.director;
    d.aspect = innerWidth / innerHeight;
    if (o.night !== undefined) {
      world.setNight(o.night, true);
      document.getElementById('night')?.setAttribute('aria-pressed', o.night);
    }
    if (o.colour) {
      const c = app.PRODUCT?.colours.find((c) => c.name.toLowerCase() === String(o.colour).toLowerCase());
      if (c) {
        app.pick(c);
        world.setColour(c.hex, true);
      }
    }
    app.jump(o.stop);
    if (o.turn) {
      d.yaw = o.turn[0];
      d.pitch = o.turn[1] || 0;
    }
    app.setMesh(!!o.mesh);
    if (o.mesh) {
      const c = document.getElementById('cut');
      c.value = o.mesh === true ? 50 : o.mesh;
      c.oninput({ target: c });
    }
    const h = document.getElementById('hint');
    if (h) h.hidden = true;
    world.step(0.016);
    world.moving(60); // doors and lids stand where they come to rest
    world.draw(o.mesh ? (o.mesh === true ? 0.5 : o.mesh / 100) : null);
    world.renderer.getContext().finish();
    return world.info;
  }, o);
export const bare = (page) =>
  page.addStyleTag({
    content: 'body > *:not(#view):not(#split) { visibility: hidden !important } #split span { visibility: hidden }',
  });
// a page that scrolls hears about its new position one picture later
export const listen = (page) => page.evaluate(() => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok))));
// winds the clock until the camera stands still again
export async function arrive(page) {
  await listen(page);
  const wind = () => {
    for (let k = 0; k < 6; k++) app.step(0.05);
    return app.world.director.resting;
  };
  for (let i = 0; i < 200; i++) if (await page.evaluate(wind)) return;
}
