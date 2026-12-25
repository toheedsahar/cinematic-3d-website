// world.js - loads the files, builds the scene, and draws it. The page only talks to the object that createWorld() returns.
import * as THREE from 'three';
import { LIGHT, meshes, photograph } from '../engine/light.js';
import { Lens } from '../engine/lens.js';
import { Director } from '../engine/director.js';
import { MeshView } from '../engine/mesh-view.js';
import { lerp } from '../engine/kit.js';
import { loadModel, parts } from '../engine/model.js';
import { buildStage, MODELS, MAP_SIZE } from './stage.js';
import { makeMaterials } from './materials.js';
import { Garden, SKY } from './garden.js';
import { ROOM } from './pavilion.js';
import { STOPS, PATHS } from './stops.js';
import { moving } from './moving.js';

const FILES = { oak: 251, stone: 90, stone_n: 150, cloth_n: 31 }; // name: size in KB, only for the loading bar

export async function createWorld(canvas, { phone = false, onProgress = () => {} } = {}) {
  const quality = phone
    ? { samples: 2, dpr: 1.5, grass: 700, leaves: 900, pool: 0.4 }
    : { samples: 4, dpr: 1.75, grass: 2200, leaves: 2200, pool: 0.5 };
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; // the lens does tone and colour at the end
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.info.autoReset = false;
  renderer.setPixelRatio(1);

  // ---- files
  const base = import.meta.env?.BASE_URL ?? './',
    loader = new THREE.TextureLoader(),
    tex = {};
  const baked = await (await fetch(base + 'light/stage.json', { cache: 'no-cache' })).json(); // always ask: the other files depend on it
  const total = Object.values(FILES).reduce((a, b) => a + b, 0) + 700;
  let got = 0;
  const step = (kb) => onProgress(Math.min(0.95, (got += kb) / total));
  const [map] = await Promise.all([
    loader.loadAsync(`${base}light/stage.webp?${baked.version}`).then((t) => {
      step(600);
      return t;
    }),
    ...Object.entries(FILES).map(async ([name, kb]) => {
      const t = (tex[name] = await loader.loadAsync(`${base}tex/${name}.webp`));
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.anisotropy = 8;
      if (!name.endsWith('_n')) t.colorSpace = THREE.SRGBColorSpace;
      step(kb);
    }),
  ]);
  Object.assign(map, {
    channel: 1,
    flipY: false,
    generateMipmaps: false,
    minFilter: THREE.LinearFilter,
    colorSpace: THREE.NoColorSpace,
  });
  map.needsUpdate = true;
  LIGHT.uMax.value.fromArray(baked.max);

  // ---- the set. The layout of the light map comes from the baker, so every point finds its own light again.
  const { kit, stamp } = buildStage();
  const layout = Array.from({ length: baked.layout.length / 5 }, (_, i) => baked.layout.slice(i * 5, i * 5 + 5));
  const stale = stamp !== baked.hash;
  if (stale) console.warn('The scene changed after the light was baked. Run: npm run bake');
  kit.pack(baked.size || MAP_SIZE, 2, layout);
  const scene = new THREE.Scene(),
    camera = new THREE.PerspectiveCamera(45, 1.6, 0.05, 2000),
    garden = new Garden(quality),
    lens = new Lens(renderer, quality.samples);
  scene.add(garden.group);

  // ---- reflections: first a photograph of the garden, then the room, then the terrace with the lit room behind it
  LIGHT.uBoxMin.value.set(ROOM.x0, ROOM.floor, ROOM.z0);
  LIGHT.uBoxMax.value.set(ROOM.x1, ROOM.top, ROOM.z1);
  LIGHT.uBoxEye.value.set(0.2, ROOM.floor + 1.5, 0.1);
  const materials = makeMaterials(tex, map, null),
    set = meshes(kit.build(baked.size), materials, 'house');
  const stats = kit.stats();
  const models = {},
    lit = Object.values(materials); // everything that needs reflections
  for (const m of MODELS) {
    const g = (models[m.name] = await loadModel(base, m, baked.version));
    set.add(g);
    lit.push(...Object.values(parts(g)));
  }
  const still = [garden.pool.mesh, garden.grass];
  const reflections = {};
  const useReflections = (r) => {
    LIGHT.tIn.value = r.inside;
    for (const m of lit) m.envMap = r.outside;
  };
  const shoot = (night) => {
    setNight(night);
    set.visible = false;
    const sky = photograph(renderer, scene, [0, 1.6, 8], 64, still);
    set.visible = true;
    LIGHT.tIn.value = sky;
    for (const m of lit) {
      m.envMap = sky;
      m.needsUpdate = true;
    }
    const inside = photograph(renderer, scene, LIGHT.uBoxEye.value.toArray(), 256, still);
    LIGHT.tIn.value = inside;
    const outside = photograph(renderer, scene, [0, 1.7, 7.6], 128, still);
    return { inside, outside };
  };

  // ---- dusk and night: only the mix of the baked lights changes
  let night = 0,
    target = 0;
  function setNight(v) {
    night = v;
    SKY.uNight.value = v;
    LIGHT.uLamps.value.setRGB(1, 0.69, 0.43).multiplyScalar(lerp(1.25, 1.0, v));
    LIGHT.uSky.value.setRGB(lerp(0.185, 0.01, v), lerp(0.23, 0.016, v), lerp(0.365, 0.038, v));
    LIGHT.uGlow.value.setRGB(lerp(1.15, 0.03, v), lerp(0.46, 0.014, v), lerp(0.17, 0.008, v));
    lens.film.uniforms.exposure.value = lerp(1.38, 1.26, v);
  }
  scene.add(set);
  const director = new Director(STOPS, PATHS);
  const glass = [];
  set.traverse((m) => m.name === 'glass' && glass.push(m));
  const view = new MeshView(renderer, lens, [garden.dome, garden.pool.mesh, garden.grass, ...glass]);
  const colour = { now: materials.velvet.color, to: materials.velvet.color.clone() };

  const world = {
    THREE,
    renderer,
    scene,
    camera,
    light: LIGHT,
    director,
    garden,
    lens,
    materials,
    models,
    quality,
    stats,
    stale,
    info: {},
    get night() {
      return target > 0.5;
    },
    get dark() {
      return night; // 0 at dusk, 1 at night, everything between while it changes
    },
    // what was built with a name like 'oak@lid': world.part('lid') is a THREE.Group that can be moved, turned or hidden
    part(name) {
      if (!set.parts[name]) throw new Error(`No part called "${name}". Build it with k.use('material@${name}')`);
      return set.parts[name];
    },
    setNight(on, instant = false) {
      target = on ? 1 : 0;
      if (instant) {
        setNight(target);
        useReflections(target ? reflections.night : reflections.dusk);
      }
    },
    setColour(hex, instant = false) {
      colour.to.set(hex);
      if (instant) colour.now.copy(colour.to);
    },
    size(w, h) {
      renderer.setSize(w, h, false);
      lens.size(w, h);
      garden.pool.size(w, h);
      director.aspect = w / h;
    },
    step(dt) {
      if (!director.still) LIGHT.uTime.value += dt; // water, grass and steam stand still for visitors who asked for less motion
      const before = night;
      if (night !== target) {
        setNight(
          director.still ? target : target > night ? Math.min(target, night + dt / 2.4) : Math.max(target, night - dt / 2.4),
        );
        if (before < 0.5 !== night < 0.5) useReflections(night < 0.5 ? reflections.dusk : reflections.night);
      }
      colour.now.lerp(colour.to, director.still ? 1 : 1 - Math.exp(-dt * 5));
      const done = director.update(dt);
      world.moving(director.still ? 60 : dt); // no gliding for them either: a door is simply open or closed
      return done;
    },
    // mesh: null, or the share of the window (0..1) that shows bare triangles
    draw(mesh = null) {
      director.apply(camera);
      const p = camera.position;
      LIGHT.uIndoors.value = p.x > ROOM.x0 && p.x < ROOM.x1 && p.z > ROOM.z0 && p.z < ROOM.z1 ? 1 : 0;
      garden.dome.position.copy(p);
      renderer.info.reset();
      garden.pool.draw(renderer, scene, camera, [garden.grass]);
      renderer.setRenderTarget(lens.frame);
      renderer.clear();
      renderer.render(scene, camera);
      world.info = { calls: renderer.info.render.calls, triangles: renderer.info.render.triangles };
      lens.develop(LIGHT.uTime.value);
      if (mesh !== null) view.draw(scene, camera, Math.max(1, Math.round(lens.w * mesh)));
    },
    // for slow machines, one thing at a time
    drop() {
      if (lens.samples > 0) {
        lens.samples = 0;
        lens.size(lens.w, lens.h);
        return true;
      }
      if (garden.pool.share > 0.25) {
        garden.pool.share = 0.25;
        garden.pool.size(lens.w, lens.h);
        return true;
      }
      if (garden.grass.count > 300) {
        garden.grass.count = 300;
        return true;
      }
      return false;
    },
  };
  world.moving = moving(world);
  // prepare everything now, so that the first walk does not stutter
  onProgress(0.96);
  await new Promise((r) => setTimeout(r));
  reflections.night = shoot(1);
  await new Promise((r) => setTimeout(r));
  reflections.dusk = shoot(0);
  useReflections(reflections.dusk);
  await renderer.compileAsync(scene, camera);
  onProgress(1);
  return world;
}
