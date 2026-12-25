// app.js - buttons, ticket, tour and the frame loop.
import { boot } from './main.js';
const $ = (id) => document.getElementById(id),
  B = document.body,
  still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TEXT = {
  engine: [
    'The night train through the high valleys',
    'Engine 8611 leaves at dusk with six carriages, three of them open to you. Look around, then pick where you will spend the evening.',
    [
      ['Choose your carriage', 'choose', 1],
      ['Ride the whole train', 'tour'],
    ],
  ],
  bridge: [
    'Over the gorge',
    'The line bends across an icy river on tall stone arches, sixty-six metres above the water.',
    [
      ['Choose your carriage', 'choose', 1],
      ['Ride the whole train', 'tour'],
    ],
  ],
  choose: [
    'Choose your carriage',
    'Every carriage is numbered after the height of a Pakistani peak, in metres.',
    [
      ['Back to the engine', 'engine'],
      ['Ride the whole train', 'tour'],
    ],
  ],
  dining: [
    'Dining carriage',
    'Five booths and five tables for two, every one of them beside a window.',
    [
      ['Sit down', 'table', 1],
      ['All carriages', 'choose'],
    ],
  ],
  table: [
    'Your table',
    'Chai first. Dinner comes when the lamps are the brightest thing in the valley.',
    [
      ['On to the cabins', 'anaar', 1],
      ['All carriages', 'choose'],
    ],
  ],
  anaar: [
    'Anaar cabin',
    'Pomegranate velvet, a wide bed and two windows on the mountain side.',
    [
      ['On to the lounge', 'lounge', 1],
      ['All carriages', 'choose'],
    ],
  ],
  feroza: [
    'Feroza cabin',
    'The same room in turquoise, the colour of the old tiles of Multan.',
    [
      ['On to the lounge', 'lounge', 1],
      ['All carriages', 'choose'],
    ],
  ],
  zafran: [
    'Zafran cabin',
    'Saffron from pillow to curtain. It holds the evening light the longest.',
    [
      ['On to the lounge', 'lounge', 1],
      ['All carriages', 'choose'],
    ],
  ],
  lounge: [
    'Observation lounge',
    'Long sofas, green onyx tables and a brass screen cut in the old eight-point star.',
    [
      ['To the last window', 'balcony', 1],
      ['All carriages', 'choose'],
    ],
  ],
  balcony: [
    'The last window',
    'Two armchairs facing back down the line. Behind the door is an open balcony.',
    [
      ['Step off the train', 'away', 1],
      ['All carriages', 'choose'],
    ],
  ],
  away: [
    'And off she goes',
    'All of this is one live 3D scene. Drag to turn it, or open the bare mesh to see how it is built.',
    [
      ['See the 3D mesh', 'mesh', 1],
      ['Start again', 'engine'],
    ],
  ],
};
const CARS = [
  {
    n: 'dining',
    pin: 'Dining',
    no: 8126,
    name: 'Dining carriage',
    text: 'A booth for four or a table for two. Four courses, dusk to ten. Named for Nanga Parbat.',
    price: 'Rs 14,500',
    per: 'per guest',
  },
  {
    n: 'anaar',
    pin: 'Cabins',
    no: 8080,
    name: 'Sleeper cabins',
    text: 'Three private rooms in ruby, turquoise and saffron. Named for Gasherbrum I.',
    price: 'Rs 96,000',
    per: 'per cabin, one night',
  },
  {
    n: 'lounge',
    pin: 'Lounge',
    no: 8051,
    name: 'Observation lounge',
    text: 'Sofas, a small library and the open balcony at the end of the train. Named for Broad Peak.',
    price: 'Included',
    per: 'with every ticket',
  },
];
let K,
  tour = null,
  pick = -1,
  mesh = false,
  dpr = 1,
  last = 0,
  hidden = false;

function words(at) {
  const [t, l, acts] = TEXT[at],
    cab = ['anaar', 'feroza', 'zafran'].includes(at);
  $('title').textContent = t;
  $('line').textContent = l;
  const d = $('dock');
  d.replaceChildren(
    ...acts.map(([label, to, main]) => {
      const b = document.createElement('button');
      b.textContent = label;
      b.className = main ? 'go' : 'alt';
      if (to === 'mesh') {
        b.dataset.mesh = 1;
        if (mesh) b.textContent = 'Close the mesh view';
      }
      b.onclick = () => (to === 'tour' ? startTour() : to === 'mesh' ? setMesh(!mesh) : go(to));
      return b;
    }),
  );
  const c = $('chips');
  c.hidden = !cab;
  if (cab)
    c.replaceChildren(
      ...[
        ['Anaar', 'anaar', '#a81228'],
        ['Feroza', 'feroza', '#1d8ba0'],
        ['Zafran', 'zafran', '#d98a1e'],
      ].map(([n, k, col]) => {
        const b = document.createElement('button');
        b.textContent = n;
        b.style.setProperty('--c', col);
        b.setAttribute('aria-pressed', k === at);
        b.onclick = () => go(k);
        return b;
      }),
    );
  const zone = K.dir.stops[at].zone;
  for (const b of document.querySelectorAll('nav button')) b.setAttribute('aria-current', K.dir.stops[b.dataset.go].zone === zone);
  B.classList.toggle('choosing', at === 'choose');
  B.classList.toggle('right', at === 'engine' || at === 'bridge');
  $('pins').hidden = at !== 'choose';
  if (at === 'choose') choose(pick < 0 ? (innerWidth > 760 ? 0 : 0) : pick, true);
  else $('ticket').hidden = true;
}
function off(on) {
  $('words').classList.toggle('off', on);
  $('dock').classList.toggle('off', on && !tour);
}
export function go(name, user = true) {
  if (user && tour) stopTour();
  if (name === K.dir.at) return;
  off(true);
  $('ticket').hidden = true;
  $('pins').hidden = true;
  $('hint').hidden = true;
  if (still) {
    K.dir.jump(name);
    words(name);
    off(false);
    if (tour) {
      tour.rest = REST[name];
      if (name === 'away') stopTour();
    }
  } else K.dir.go(name);
}
function choose(i, quiet) {
  pick = i;
  const c = CARS[i],
    t = $('ticket');
  $('tno').textContent = c.no;
  $('tname').textContent = c.name;
  $('ttext').textContent = c.text;
  $('tprice').textContent = c.price;
  $('tper').textContent = c.per;
  $('enter').onclick = () => go(c.n);
  t.classList.toggle('swap', !quiet && !t.hidden);
  t.hidden = false;
  [...$('pins').children].forEach((b, j) => b.setAttribute('aria-pressed', j === i));
}
// the tour visits every stop and rests at each one
const REST = { engine: 2.6, bridge: 3.2, choose: 3.0, dining: 2.6, table: 3.2, anaar: 3.6, lounge: 3.0, balcony: 1.6, away: 99 };
function startTour() {
  tour = { rest: 0 };
  B.classList.add('tour');
  const o = K.dir.order,
    i = o.indexOf(K.dir.at);
  go(o[(i + 1) % o.length], false);
}
function stopTour() {
  tour = null;
  B.classList.remove('tour');
}
const meshLabel = () =>
  ($('mesh').textContent = innerWidth > 760 ? (mesh ? 'Close the mesh view' : 'See the 3D mesh') : mesh ? 'Close mesh' : '3D mesh');
function setMesh(on) {
  mesh = on;
  $('mesh').setAttribute('aria-pressed', on);
  meshLabel();
  $('split').hidden = !on;
  const b = document.querySelector('#dock [data-mesh]');
  if (b) b.textContent = on ? 'Close the mesh view' : 'See the 3D mesh';
}

function size() {
  const w = innerWidth,
    h = innerHeight;
  K.size(Math.max(2, Math.round(w * dpr)), Math.max(2, Math.round(h * dpr)));
}
// keep it smooth on slow machines: soften the picture first, then draw fewer trees; sharpen again when there is room
let acc = 0,
  n = 0,
  calm = 0,
  cap = 9,
  rest = 2,
  up = 0,
  flat = 0,
  was = 0,
  goal = 21;
function pace(ms) {
  if (ms > 200) return;
  acc += ms;
  if (++n < 40) return;
  const a = acc / n,
    max = Math.min(devicePixelRatio || 1, K.Q.dpr, cap),
    set = (v) => {
      dpr = v;
      size();
    };
  acc = n = 0;
  if (rest-- > 0) return;
  if (a > goal) {
    if (up > 0) cap = dpr / 1.12; // the last sharpening was too much
    flat = was && a > was * 0.92 ? flat + 1 : 0;
    was = a;
    calm = up = 0;
    if (flat > 1) {
      flat = was = 0;
      if (K.lower()) size();
      else {
        goal = a * 1.2;
        set(Math.min(max, Math.max(dpr, 0.8)));
      }
    } // softening changed nothing: it is not the pixels
    else if (dpr > 0.55) set(Math.max(0.55, dpr * (a > 34 ? 0.78 : 0.88)));
    else if (K.lower()) size();
  } else {
    was = flat = 0;
    up--;
    if (a < goal * 0.84 && dpr < max - 0.01 && ++calm > 5) {
      calm = 0;
      up = 3;
      set(Math.min(max, dpr * 1.12));
    }
  }
}
function pins() {
  const v = K.camera.position.clone();
  CARS.forEach((c, i) => {
    const g = K.train.cars[3 + i].group;
    v.set(i === 2 ? 0.6 : 0, 5.6, 0)
      .applyMatrix4(g.matrixWorld)
      .project(K.camera);
    const b = $('pins').children[i];
    b.style.transform = `translate(${((v.x * 0.5 + 0.5) * innerWidth).toFixed(1)}px,${((-v.y * 0.5 + 0.5) * innerHeight).toFixed(1)}px) translate(-50%,-100%)`;
  });
}
function frame(t) {
  requestAnimationFrame(frame);
  if (hidden) {
    last = t;
    return;
  }
  const ms = t - last,
    dt = Math.min(0.05, Math.max(0.001, ms / 1000));
  last = t;
  K.step(dt);
  const m = K.ended;
  if (m || K.dir.first) {
    K.dir.first = false;
    words(K.dir.at);
    off(false);
    if (tour) tour.rest = REST[K.dir.at];
    else if (K.dir.stops[K.dir.at].room !== undefined && !frame.hinted) {
      frame.hinted = true;
      $('hint').hidden = false;
    }
    if (tour && K.dir.at === 'away') stopTour();
  }
  if (tour && !K.dir.move && (tour.rest -= dt) <= 0) {
    const o = K.dir.order;
    go(o[(o.indexOf(K.dir.at) + 1) % o.length], false);
  }
  if (mesh) K.renderSplit($('cut').value / 100);
  else K.render();
  if (!$('pins').hidden) pins();
  pace(ms);
}
(async () => {
  try {
    K = window.kohsar = await boot($('view'), (p) => {
      $('bar').style.transform = `scaleX(${p})`;
      $('pct').textContent = p < 0.97 ? `Laying the track, ${Math.round(p * 100)}%` : 'Lighting the lamps';
    });
  } catch (e) {
    console.error(e);
    $('pct').textContent = 'This page draws in WebGL 2, which this browser did not start. Try the latest Chrome, Edge or Safari.';
    return;
  }
  K.still = still;
  if (still) K.speed = 0;
  dpr = Math.min(devicePixelRatio || 1, K.Q.dpr);
  size();
  K.train.set((220 * 24) / 57.3);
  for (let i = 0; i < 80; i++) {
    K.train.set(K.train.dist + 0.68);
    K.emit(0.08, 8.5);
  }
  K.dir.aspect = innerWidth / innerHeight;
  K.dir.jump('engine');
  K.dir.first = true;
  K.step(0.016);
  const say = (t) => {
    $('pct').textContent = t;
    return new Promise((r) => setTimeout(r, 16));
  };
  await K.warm((a, b) => say(`Lighting the lamps, ${a} of ${b}`));
  // photograph each room once, for the reflections in its varnish, brass and mirrors
  for (let i = 0; i < K.spots.length; i++) {
    await say(`Polishing the brass, ${i + 1} of ${K.spots.length}`);
    K.reflect(K.spots[i]);
  }
  K.render();
  $('pins').replaceChildren(
    ...CARS.map((c, i) => {
      const b = document.createElement('button');
      b.textContent = c.pin;
      b.onclick = () => choose(i);
      b.onpointerenter = (e) => e.pointerType === 'mouse' && choose(i);
      return b;
    }),
  );
  B.classList.remove('loading');
  B.classList.add('live');
  requestAnimationFrame((t) => {
    last = t;
    requestAnimationFrame(frame);
  });
  meshLabel();
  addEventListener('resize', () => {
    meshLabel();
    size();
    if (!K.dir.move) {
      const a = K.dir.at;
      K.dir.jump(a);
    }
  });
  document.addEventListener('visibilitychange', () => (hidden = document.hidden));
  $('brand').onclick = () => go('engine');
  $('mesh').onclick = () => setMesh(!mesh);
  for (const b of document.querySelectorAll('nav button')) b.onclick = () => go(b.dataset.go);
  $('cut').oninput = (e) => $('split').style.setProperty('--cut', e.target.value + '%');
  $('split').style.setProperty('--cut', '50%');
  // drag to look, wheel or arrow keys to move on
  const v = $('view');
  let p = null;
  v.onpointerdown = (e) => {
    p = [e.clientX, e.clientY];
    v.setPointerCapture(e.pointerId);
    v.classList.add('drag');
  };
  v.onpointermove = (e) => {
    if (!p) return;
    K.dir.drag(e.clientX - p[0], e.clientY - p[1]);
    p = [e.clientX, e.clientY];
    $('hint').hidden = true;
  };
  v.onpointerup = v.onpointercancel = () => {
    p = null;
    v.classList.remove('drag');
  };
  const step = (d) => {
    const o = K.dir.order;
    let i = o.indexOf(K.dir.at);
    if (i < 0) i = o.indexOf('anaar');
    const j = i + d;
    if (j >= 0 && j < o.length && !K.dir.move) go(o[j]);
  };
  let w = 0;
  addEventListener(
    'wheel',
    (e) => {
      if (Math.abs(e.deltaY) < 8 || performance.now() < w) return;
      w = performance.now() + 900;
      step(e.deltaY > 0 ? 1 : -1);
    },
    { passive: true },
  );
  addEventListener('keydown', (e) => {
    if (e.target.matches('input')) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') step(1);
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') step(-1);
  });
})();
