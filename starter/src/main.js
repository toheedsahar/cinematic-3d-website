// main.js - the page around the 3D: words, buttons, dragging, and the clock.
import '@fontsource-variable/jost';
import './style.css';
import { BRAND, HINTS, PAGES, PRODUCT, WALK } from './content.js';
import { createWorld } from './scene/world.js';
import { Pace } from './engine/pace.js';

const $ = (id) => document.getElementById(id),
  body = document.body,
  order = Object.keys(PAGES);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches,
  phone = matchMedia('(pointer: coarse)').matches || innerWidth < 700;
const make = (tag, text, props = {}) => Object.assign(document.createElement(tag), { textContent: text }, props);
const film = WALK === 'scroll'; // true: the page scrolls and winds the camera. false: buttons, keys and wheel walk from stop to stop
let world,
  colour = PRODUCT.colours[0],
  mesh = null,
  sharp = 1,
  place = null, // the stop whose words are on the page, null on the way
  hinted = false;

// ---- words and buttons
function show(name) {
  const p = PAGES[name];
  $('title').textContent = p.title;
  $('line').textContent = p.line;
  $('dock').replaceChildren(
    ...p.buttons.map((b) =>
      b.to === 'order' ? orderLink(b) : make('button', b.label, { className: b.main ? 'main' : '', onclick: () => go(b.to) }),
    ),
  );
  $('product').hidden = !p.colours;
  $('words').inert = false;
  body.classList.remove('moving');
  for (const b of $('tabs').children) b.setAttribute('aria-current', b.dataset.stop === name);
  if (!hinted && name !== order[0]) {
    hinted = true;
    hint(HINTS.drag);
  }
}
function leave() {
  $('hint').hidden = true;
  $('words').inert = true;
  body.classList.add('moving');
}
function hint(text) {
  $('hint').textContent = text;
  $('hint').hidden = false;
}
function orderLink(b) {
  const { number, text } = PRODUCT.whatsapp,
    a = make('a', b.label, { className: 'main', target: '_blank', rel: 'noopener' });
  a.id = 'order';
  a.href = `https://wa.me/${number}?text=${encodeURIComponent(text.replace('{colour}', colour.name))}`;
  return a;
}
// walk to a stop
function go(name) {
  if (film) return scrollTo(0, order.indexOf(name) * stretch()); // the camera follows the scroll bar at its own pace
  if (name === world.director.at) return;
  world.director.go(name);
  leave();
  place = null; // step() shows the words again on arrival, or at once for visitors who asked for less motion
  for (const b of $('tabs').children) b.setAttribute('aria-current', b.dataset.stop === name);
}
// be at a stop, without a walk
function jump(name) {
  if (film) scrollTo(0, order.indexOf(name) * stretch());
  world.director.jump(name);
  place = name;
  show(name);
}
// for scrolling: how many pixels lie between two stops, and where the visitor is now (0 = first stop, 1 = second ...)
const stretch = () => $('film').firstChild.offsetHeight;
const wound = () => scrollY / stretch();
function pick(c) {
  colour = c;
  world.setColour(c.hex);
  for (const b of $('chips').children) b.setAttribute('aria-pressed', b.dataset.name === c.name);
  $('colour').textContent = c.name;
  if ($('order')) $('order').replaceWith(orderLink(PAGES.chair.buttons.find((b) => b.to === 'order')));
}
function setMesh(on) {
  mesh = on ? $('cut').value / 100 : null;
  $('split').hidden = !on;
  $('mesh').setAttribute('aria-pressed', on);
}
function setNight(on) {
  world.setNight(on);
  $('night').setAttribute('aria-pressed', on);
}

// ---- size and clock
function size() {
  const v = $('view');
  world.size(Math.max(2, Math.round(v.clientWidth * sharp)), Math.max(2, Math.round(v.clientHeight * sharp)));
  if (!world.director.move) world.director.jump(world.director.at);
  if (film) world.director.film(order, wound());
}
// one turn of the clock. The words come when a stop is reached and go when it is left
function step(dt) {
  world.step(dt);
  const near = world.director.near;
  if (near === place) return;
  place = near;
  if (near) show(near);
  else leave();
}
function run() {
  const pace = new Pace({
    max: sharp,
    set: (v) => {
      sharp = v;
      size();
    },
    drop: () => world.drop(),
  });
  let last = performance.now();
  const frame = (t) => {
    requestAnimationFrame(frame);
    if (document.hidden) {
      last = t;
      return;
    }
    const ms = t - last;
    last = t;
    step(Math.min(0.05, Math.max(0.001, ms / 1000)));
    world.draw(mesh);
    pace.frame(ms);
  };
  requestAnimationFrame(frame);
}

// ---- hands: drag to look, wheel or arrow keys to walk on
function hands() {
  const v = $('view');
  let at = null,
    quiet = 0;
  v.onpointerdown = (e) => {
    at = [e.clientX, e.clientY];
    v.setPointerCapture(e.pointerId);
    body.classList.add('dragging');
  };
  v.onpointermove = (e) => {
    if (!at) return;
    world.director.drag(e.clientX - at[0], e.clientY - at[1]);
    at = [e.clientX, e.clientY];
    $('hint').hidden = true;
  };
  v.onpointerup = v.onpointercancel = () => {
    at = null;
    body.classList.remove('dragging');
  };
  const next = (d) => {
    const i = order.indexOf(world.director.at) + d;
    if (!world.director.move && order[i]) go(order[i]);
  };
  const wheel = (e) => {
    if (Math.abs(e.deltaY) < 8 || performance.now() < quiet) return;
    quiet = performance.now() + 900;
    next(e.deltaY > 0 ? 1 : -1);
  };
  if (film) addEventListener('scroll', () => world.director.film(order, wound()), { passive: true });
  else addEventListener('wheel', wheel, { passive: true });
  addEventListener('keydown', (e) => {
    if (e.target.matches?.('input')) return;
    if (e.key === 'ArrowRight' || (!film && e.key === 'ArrowDown')) next(1);
    if (e.key === 'ArrowLeft' || (!film && e.key === 'ArrowUp')) next(-1);
    if (import.meta.env.DEV && e.key.toLowerCase() === 'p') {
      const c = world.camera,
        f = c.getWorldDirection(new world.THREE.Vector3()).multiplyScalar(4).add(c.position),
        r = (q) =>
          '[' +
          q
            .toArray()
            .map((n) => n.toFixed(2))
            .join(', ') +
          ']';
      console.log(`at: ${r(c.position)}, look: ${r(f)}, fov: ${c.fov.toFixed(0)}`);
    }
  });
}

// ---- start
$('brand').textContent = BRAND.name;
$('note').textContent = BRAND.note;
$('price').textContent = PRODUCT.price;
$('unit').textContent = PRODUCT.unit;
$('tabs').replaceChildren(
  ...order.map((n) => {
    const b = make('button', PAGES[n].tab, { onclick: () => go(n) });
    b.dataset.stop = n;
    return b;
  }),
);
$('chips').replaceChildren(
  ...PRODUCT.colours.map((c) => {
    const b = make('button', '', { onclick: () => pick(c), title: c.name });
    b.style.setProperty('--c', c.hex);
    b.setAttribute('aria-label', c.name);
    b.dataset.name = c.name;
    return b;
  }),
);
if (film) {
  // an empty, tall page behind the picture: one long piece per stop, only there to be scrolled
  history.scrollRestoration = 'manual';
  document.documentElement.classList.add('film');
  $('film').replaceChildren(...order.map(() => make('i')));
}

try {
  world = await createWorld($('view'), {
    phone,
    onProgress: (p) => {
      $('bar').style.transform = `scaleX(${p})`;
      $('percent').textContent = Math.round(p * 100) + '%';
    },
  });
  world.director.still = calm;
  sharp = Math.min(devicePixelRatio || 1, world.quality.dpr);
  world.director.at = order[0];
  size();
  pick(colour);
  world.setColour(colour.hex, true);
  show((place = order[0]));
  if (film) hint(HINTS.scroll);
  world.draw();
  $('night').onclick = () => setNight(!world.night);
  $('mesh').onclick = () => setMesh(mesh === null);
  $('cut').oninput = (e) => {
    mesh = e.target.value / 100;
    $('split').style.setProperty('--cut', e.target.value + '%');
  };
  $('brand').onclick = () => go(order[0]);
  addEventListener('resize', size);
  hands();
  // phones may take the graphics memory away while the page is in the background: show the poster, then start fresh
  $('view').addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    body.classList.replace('ready', 'loading');
  });
  $('view').addEventListener('webglcontextrestored', () => location.reload());
  if (import.meta.env.DEV && world.stale) $('stale').hidden = false;
  body.classList.replace('loading', 'ready');
  if (!new URLSearchParams(location.search).has('hold')) run(); // ?hold lets tools/look.mjs move the clock by hand
  window.app = { world, order, go, jump, step, pick, setMesh, setNight, PAGES, PRODUCT };
} catch (e) {
  console.error(e);
  body.classList.replace('loading', 'failed');
  $('sorry').hidden = false;
  window.app = { failed: String(e?.stack || e) };
}
