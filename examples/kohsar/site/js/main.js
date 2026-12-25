// main.js - loads, builds, and runs the Kohsar.
import * as THREE from 'three';
import { U, SUN, COMMON, SunShadow, Lens, litMaterial } from './gfx.js';
import { Valley, readPng, paintSky, skyDome } from './valley.js';
import { outsideMaterials, tile } from './materials.js';
import { Steam } from './steam.js';
import { Train, mesh, OFFSETS, place } from './consist.js';
import * as TR from './train.js';
import * as OUT from './outside.js';
import * as RM from './rooms.js';
import { Room } from './inside.js';
import { Director, DOOR_X } from './director.js';
import { lerp, clamp, smooth, TAU } from './kit.js';
const R = OUT.R,
  $ = (id) => document.getElementById(id),
  wait = () => new Promise((r) => setTimeout(r));
const phone = matchMedia('(pointer:coarse)').matches || innerWidth < 700,
  Q = phone
    ? { treeDist: 0.55, flakes: 500, shadow: 1536, samples: 2, dpr: 1.4, steam: 140 }
    : { treeDist: 1, flakes: 1500, shadow: 2048, samples: 4, dpr: 1.75, steam: 260 };

async function load(progress) {
  const list = {
      ground: 2081,
      rock: 217,
      rock_n: 578,
      snow_n: 90,
      stone: 125,
      stone_n: 500,
      ballast: 66,
      ballast_n: 59,
      wood: 269,
      branch: 560,
      puff_a: 96,
      puff_b: 98,
      letters: 35,
      plates: 44,
      drum: 26,
      glow: 4,
      curtain: 7,
      inlay: 147,
      burl: 300,
      carpet: 135,
      parquet: 222,
      cloth_n: 34,
      ao_engine: 50,
      ao_tender: 50,
      ao_plain: 50,
      ao_dining: 50,
      ao_sleeper: 50,
      ao_lounge: 50,
      ao_bridge: 50,
      light_dining: 581,
      light_sleeper: 800,
      light_lounge: 900,
    },
    tex = {};
  let got = 0;
  const total = Object.values(list).reduce((a, b) => a + b, 0) + 540,
    add = (n) => progress(Math.min(1, (got += n) / total)),
    L = new THREE.TextureLoader();
  const jobs = Object.entries(list).map(
    ([k, w]) =>
      new Promise((ok, no) =>
        L.load(
          `tex/${k}.${k === 'curtain' ? 'png' : 'webp'}`,
          (t) => {
            tex[k] = t;
            add(w);
            ok();
          },
          undefined,
          no,
        ),
      ),
  );
  const bin = async (u, w) => {
    const r = await fetch(u);
    if (!r.ok) throw Error(u + ' ' + r.status);
    const b = u.endsWith('json') ? await r.json() : await r.arrayBuffer();
    add(w);
    return b;
  };
  const [world, h, t, cloth] = await Promise.all([
    bin('tex/world.json', 10),
    bin('tex/heights.png', 310),
    bin('tex/trees.png', 220),
    bin('data/cloth.json', 100),
    ...jobs,
  ]);
  for (const k of ['drum', 'letters', 'plates', 'glow', 'wood', 'stone', 'ballast', 'burl', 'carpet', 'parquet'])
    tex[k].colorSpace = THREE.SRGBColorSpace;
  for (const k of ['rock', 'rock_n', 'snow_n', 'cloth_n', 'inlay']) tex[k].wrapS = tex[k].wrapT = THREE.RepeatWrapping;
  for (const k in tex) {
    tex[k].anisotropy = 8;
    if (/^ao_/.test(k)) Object.assign(tex[k], { flipY: false, channel: 1, generateMipmaps: false, minFilter: THREE.LinearFilter });
  }
  Object.assign(tex.ground, { wrapS: THREE.RepeatWrapping, flipY: false });
  Object.assign(tex.curtain, { wrapS: THREE.RepeatWrapping, flipY: false, generateMipmaps: false, minFilter: THREE.LinearFilter });
  RM.setCloth(cloth);
  const cur = await readPng(await (await fetch('tex/curtain.png')).arrayBuffer());
  return { cur, world, h: await readPng(h), t: await readPng(t), tex };
}

export async function boot(canvas, progress = () => {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.info.autoReset = false;
  renderer.setPixelRatio(1);
  const { cur, world, h, t, tex } = await load(progress);
  U.tCurtain.value = tex.curtain;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0, 1, 2);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 12000);
  const sun = new THREE.DirectionalLight(0xffffff, 1);
  sun.color.copy(U.uSun.value);
  sun.position.copy(SUN);
  scene.add(sun, sun.target);
  // sky, and reflections taken from it
  const sky = paintSky(renderer, phone ? 1024 : 2048),
    dome = skyDome(sky);
  scene.add(dome);
  const pm = new THREE.PMREMGenerator(renderer);
  const valley = new Valley(world, h, t, tex, Q);
  valley.skyU.value = sky;
  valley.bake(renderer);
  scene.add(valley.group);
  await wait();
  // a photograph of the valley in all directions, used for reflections
  const probe = (pos, size, hide = [], turn = null) => {
    const rt = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType }),
      cc = new THREE.CubeCamera(0.15, 9000, rt);
    cc.coordinateSystem = renderer.coordinateSystem;
    cc.updateCoordinateSystem();
    cc.position.copy(pos);
    if (turn) cc.quaternion.copy(turn);
    cc.updateMatrixWorld(true);
    dome.material.uniforms.disc.value = 0;
    valley.flakes.visible = false;
    for (const h of hide) h.visible = false;
    const old = renderer.getRenderTarget();
    cc.children.forEach((c, i) => {
      c.updateMatrixWorld(true);
      valley.cull(c);
      renderer.setRenderTarget(rt, i);
      renderer.clear();
      renderer.render(scene, c);
    });
    renderer.setRenderTarget(old);
    for (const h of hide) h.visible = true;
    valley.flakes.visible = true;
    dome.material.uniforms.disc.value = 1;
    const t = pm.fromCubemap(rt.texture).texture;
    rt.dispose();
    return t;
  };
  const shadow = new SunShadow(Q.shadow),
    lens = new Lens(renderer, Q);
  shadow.render(renderer, new THREE.Scene(), new THREE.Vector3(R, 0, 0), 20);
  const env = probe(new THREE.Vector3(R + 1, 5, 0), 128),
    mats = outsideMaterials(tex, env);
  const dress = (n) => outsideMaterials(tex, env, tex['ao_' + n]),
    full = (k) => k.pack(1024).build(1024);
  const via = OUT.viaducts((a, r) => valley.ground(a, r)).kit,
    bridge = mesh(full(via), dress('bridge'), 'bridge'),
    rail = mesh(OUT.track().build(), mats, 'track', { noCast: true });
  scene.add(bridge, rail);
  {
    const b = OUT.sleeper().build().timber,
      G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.BufferAttribute(b.pos, 3));
    G.setAttribute('normal', new THREE.BufferAttribute(b.nrm, 3));
    G.setAttribute('uv', new THREE.BufferAttribute(b.uv, 2));
    G.setIndex(new THREE.BufferAttribute(b.idx, 1));
    const n = Math.round(OUT.LOOP / 0.64),
      m = new THREE.InstancedMesh(G, mats.timber, n),
      o = new THREE.Object3D();
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      o.position.set(R * Math.cos(a), 0, -R * Math.sin(a));
      o.rotation.y = a + Math.PI / 2;
      o.updateMatrix();
      m.setMatrixAt(i, o.matrix);
    }
    m.frustumCulled = false;
    scene.add(m);
  }
  await wait();
  const train = new Train(
    {
      engineMats: dress('engine'),
      tenderMats: dress('tender'),
      engine: TR.engine(),
      tender: TR.tender(),
      drive: TR.wheel(0.95, 16, { crank: 0.33 }),
      lead: TR.wheel(0.47, 10, { seg: 28 }),
      rods: TR.rods(),
    },
    mats,
  );
  scene.add(train.group);
  // three carriages you only pass, three you can enter
  const plain = dress('plain'),
    sh = full(TR.shell({ windows: TR.plainWindows(), number: 8035 })),
    rf = TR.roof().build(),
    dm = TR.dummyInside().build();
  for (let i = 0; i < 3; i++) train.addCar(i, mesh(sh, plain, 'shell'), mesh(rf, mats, 'roof'), [mesh(dm, mats, 'inside')]);
  const gate = TR.leaf().build(),
    rooms = {};
  const split = (parts, mm) => {
    const g = {};
    for (const [k, b] of Object.entries(parts)) {
      const [m, tag = 'base'] = k.split('|');
      (g[tag] ||= {})[m] = b;
    }
    return Object.fromEntries(Object.entries(g).map(([t, p]) => [t, mesh(p, mm, t)]));
  };
  for (const [i, n, num] of [
    [3, 'dining', 8126],
    [4, 'sleeper', 8080],
    [5, 'lounge', 8051],
  ]) {
    const rear = n === 'lounge',
      room = (rooms[n] = new Room(n, tex, tex['light_' + n], { env })),
      kit = RM.ROOMS[n]();
    kit.pack(2048);
    const parts = split(kit.build(2048), room.mats),
      roof = new THREE.Group();
    roof.add(mesh(TR.roof({ rear, seed: 41 + i }).build(), mats, 'roof'));
    if (parts.roof) roof.add(parts.roof);
    delete parts.roof;
    const car = train.addCar(
      i,
      mesh(full(TR.shell({ windows: RM.windows[n], number: num, rear, seed: 31 + i })), dress(n), 'shell'),
      roof,
      Object.values(parts),
    );
    Object.assign(room, { car: car.group, parts, roof, lights: kit.lights });
    if (!rear) {
      room.leaf = mesh(gate, mats, 'leaf', { noCast: true });
      room.leaf.rotation.y = Math.PI / 2;
      room.leaf.position.x = -10.83;
      car.group.add(room.leaf);
    }
    await wait();
  }
  const steam = new Steam(tex, Q.steam);
  scene.add(steam.mesh);
  const dir = new Director(),
    names = ['dining', 'sleeper', 'lounge'],
    K = {
      rooms,
      probe,
      THREE,
      renderer,
      scene,
      camera,
      valley,
      train,
      steam,
      lens,
      shadow,
      mats,
      U,
      Q,
      dir,
      sunSeen: 1,
      focus: { u: -30, half: 60 },
      speed: 8.5,
      still: false,
      lamp: 1,
    };
  names.forEach((n, i) => {
    const r = rooms[n];
    r.i = i;
    r.lift = 0;
    r.parts.small && r.parts.small.traverse((o) => o.layers.disable(3));
  });
  K.size = (w, h) => {
    renderer.setSize(w, h, false);
    lens.size(w, h);
    camera.aspect = w / h;
    dir.aspect = w / h;
    camera.updateProjectionMatrix();
    valley.flakeU.px.value = h;
  };
  const V = new THREE.Vector3(),
    W = new THREE.Vector3(),
    L = new THREE.Vector3();
  K.emit = (dt, speed) => {
    train.group.updateMatrixWorld();
    K.chuff = (K.chuff || 0) + speed * dt;
    const beat = 0.35 + 1.3 * Math.pow(0.5 + 0.5 * Math.sin(K.chuff * 4.2), 3);
    steam.acc += dt * (phone ? 9 : 16) * beat;
    const e = train.engine;
    while (steam.acc > 1) {
      steam.acc--;
      V.set(5.25, 4.25, 0).applyMatrix4(e.matrixWorld);
      W.set(speed * 0.55, 3.6 + Math.random() * 0.8, 0)
        .transformDirection(e.matrixWorld)
        .multiplyScalar(Math.hypot(speed * 0.55, 3.6));
      steam.puff(V, W, 0.38, 6.8, 0.66);
      if (Math.random() < 0.5)
        for (const s of [1, -1]) {
          V.set(4.9, 0.55, s * 1.35).applyMatrix4(e.matrixWorld);
          W.set(speed * 0.5, 0.3, s * 1.6)
            .transformDirection(e.matrixWorld)
            .multiplyScalar(1.8);
          steam.puff(V, W, 0.16, 1.6, 0.22);
        }
    }
    steam.step(dt, { x: -0.9, z: 0.5 });
  };
  K.sunAt = (u) => {
    const a = ((((train.dist + u) / R / TAU) % 1) + 1) % 1;
    return cur.data[5 * 4096 + Math.floor(a * 4096)] / 255;
  };
  // each room gets its own reflections, photographed from the middle of the room
  K.spots = ['dining', 'sleeper:hall', 'sleeper:0', 'sleeper:1', 'sleeper:2', 'lounge'];
  K.reflect = (key) => {
    const [n, spot] = key.split(':'),
      r = rooms[n],
      q = new THREE.Quaternion(),
      was = names.map((m) => Object.values(rooms[m].parts).map((p) => p.visible)),
      box = RM.CABINS[spot];
    r.car.updateWorldMatrix(true, true);
    r.car.getWorldQuaternion(q);
    if (box) V.set((box.x0 + box.x1) / 2, TR.FLOOR + 1.35, 0.3);
    else V.copy(spot ? r.u.uHallC.value : r.u.uBoxC.value);
    V.applyMatrix4(r.car.matrixWorld);
    r.update(r.car, K.sunAt(OFFSETS.cars[3 + r.i]));
    Object.values(r.parts).forEach((p) => (p.visible = true));
    names.forEach((m) => (rooms[m].roof.visible = true));
    K.focus = { u: OFFSETS.cars[3 + r.i], half: 13 };
    const a = (train.dist + K.focus.u) / R;
    shadow.render(renderer, scene, W.set(R * Math.cos(a), 1.5, -R * Math.sin(a)), 13);
    const t = probe(V, 128, [], q);
    if (box) {
      (r.envs ||= [])[spot] = t;
      if ((r.cab ?? 0) === +spot) r.spot(+spot, box);
    } else if (spot) r.u.tHall.value = t;
    else r.setEnv(t);
    names.forEach((m, i) => Object.values(rooms[m].parts).forEach((p, j) => (p.visible = was[i][j])));
  };
  K.reflectAll = () => K.spots.forEach(K.reflect);
  // let the graphics driver prepare every shader in the background, so the first ride does not stutter
  K.warm = async (tick) => {
    renderer.setRenderTarget(lens.hdr);
    let done = false;
    renderer.compileAsync(scene, camera).then(() => (done = true));
    renderer.setRenderTarget(null);
    const P = renderer.info.programs;
    while (!done) {
      tick(P.filter((p) => p.isReady()).length, P.length);
      await new Promise((r) => setTimeout(r, 90));
    }
  };
  // for slow machines: fewer near trees and a coarser edge smoothing
  K.tier = 0;
  K.lower = () => {
    if (K.tier > 1) return false;
    K.tier++;
    lens.samples = K.tier > 1 ? 0 : Math.min(2, lens.samples);
    Q.treeDist *= 0.65;
    return true;
  };
  // where the camera is along the train: { car index, x, inside }
  K.where = () => {
    train.group.updateMatrixWorld();
    for (const n of names) {
      const r = rooms[n];
      L.copy(camera.position).applyMatrix4(V4.copy(r.car.matrixWorld).invert());
      r.cam = r.cam || new THREE.Vector3();
      r.cam.copy(L);
      r.in = Math.abs(L.x) < 11.6 && Math.abs(L.z) < 1.62 && L.y > 1 && L.y < 3.95;
    }
  };
  const V4 = new THREE.Matrix4();
  let inside = 0;
  K.step = (dt) => {
    U.uTime.value += dt;
    train.set(train.dist + K.speed * dt);
    K.emit(dt, K.speed);
    K.ended = dir.update(dt, K.still);
    dir.apply(camera, train.group.rotation.y);
    camera.updateMatrixWorld();
    K.where();
    const m = dir.move,
      top = dir.at === 'choose',
      going =
        m && (dir.stops[m.to].room === undefined) !== (dir.stops[m.from]?.room === undefined) && m.to !== 'away'
          ? (dir.stops[m.to].room ?? dir.stops[m.from].room)
          : -1;
    for (const n of names) {
      const r = rooms[n],
        want = top || (going === r.i && r.cam.y > 3.0) || (going === r.i && dir.stops[m.to].room === undefined) ? 1 : 0;
      r.lift = clamp(r.lift + (Math.sign(want - r.lift) * dt) / (going === r.i ? 0.75 : 1.25 + r.i * 0.22), 0, 1);
      const e = r.lift * r.lift * (3 - 2 * r.lift);
      r.roof.scale.x = Math.max(0.001, 1 - e);
      r.roof.position.x = 10.8 * e;
      r.roof.visible = e < 0.995;
    }
    // doors notice you coming
    const ez = (o, k, axis, by) => {
        if (o) o.position[axis] = by * k * k * (3 - 2 * k);
      },
      S = rooms.sleeper,
      E = rooms.lounge;
    for (let i = 0; i < 3; i++) {
      const d = Math.hypot(S.cam.x - DOOR_X[i], S.cam.z + 0.6),
        k = S.in ? smooth(2.5, 1.15, d) : 0;
      S.door = S.door || [0, 0, 0];
      S.door[i] += (k - S.door[i]) * (1 - Math.exp(-dt * 7));
      ez(S.parts['cab' + i], S.door[i], 'x', -0.78);
    }
    {
      const k = smooth(3.2, 1.5, Math.hypot(E.cam.x + 9.45, E.cam.z)) * (E.cam.y < 4.4 ? 1 : 0);
      E.rd = (E.rd || 0) + (k - (E.rd || 0)) * (1 - Math.exp(-dt * 7));
      ez(E.parts.rear, E.rd, 'z', 0.86);
    }
    for (const n of names) {
      const r = rooms[n];
      if (!r.leaf) continue;
      const k = Math.abs(r.cam.z) < 1.6 && r.cam.y < 4 ? smooth(3.7, 1.9, Math.abs(r.cam.x + 10.83)) : 0;
      r.lk = (r.lk || 0) + (k - (r.lk || 0)) * (1 - Math.exp(-dt * 6));
      ez(r.leaf, r.lk, 'z', 1.02);
    }
    {
      const c = dir.stops[dir.at].cab;
      if (c !== undefined && c !== S.cab && (!S.in || S.cam.z < -0.55)) S.spot(c, RM.CABINS[c]);
    }
    const inn = names.some((n) => rooms[n].in && rooms[n].lift < 0.5) ? 1 : 0;
    inside += (inn - inside) * (1 - Math.exp(-dt * 2.4));
    K.inside = inside;
  };
  K.render = () => {
    camera.updateMatrixWorld();
    scene.updateMatrixWorld();
    K.where();
    const inRoom = names.find((n) => rooms[n].in);
    for (const n of names) {
      const r = rooms[n],
        u = OFFSETS.cars[3 + r.i],
        d = Math.hypot(Math.max(0, Math.abs(r.cam.x) - 10.8), r.cam.y - 2, r.cam.z),
        near = d < 26,
        seen =
          !inRoom ||
          r.in ||
          (rooms[inRoom].i === r.i - 1 ? rooms[inRoom].cam.x < -5.5 : rooms[inRoom].i === r.i + 1 ? rooms[inRoom].cam.x > 5.5 : false),
        show = seen && d < 160;
      r.update(r.car, K.sunAt(u), K.lamp);
      for (const [t, p] of Object.entries(r.parts)) {
        p.visible = show && (t !== 'small' || near);
        const cast = r.in || r.lift > 0.05;
        if (p.userData.cast !== cast && t !== 'small') {
          p.userData.cast = cast;
          p.traverse((o) => {
            if (o.isMesh && !['crystal', 'etched', 'snow', 'glass'].includes(o.name)) cast ? o.layers.enable(3) : o.layers.disable(3);
          });
        }
      }
    }
    valley.cull(camera);
    if (steam.p.length) steam.draw(camera);
    if (!K.hold) {
      const s = dir.stops[dir.at],
        f = inRoom ? [OFFSETS.cars[3 + rooms[inRoom].i], 12.6] : s?.focus || [OFFSETS.cars[3 + (s?.room ?? 1)], 40];
      K.focus.u = f[0];
      K.focus.half = f[1];
    }
    const a = (train.dist + K.focus.u) / R;
    shadow.render(renderer, scene, V.set(R * Math.cos(a), 1.5, -R * Math.sin(a)), K.focus.half);
    dome.position.copy(camera.position);
    lens.final.uniforms.exp_.value = lerp(1.04, 1.42, inside) * (K.expo || 1);
    lens.final.uniforms.vig.value = lerp(0.4, 0.55, inside);
    renderer.info.reset();
    renderer.setRenderTarget(lens.hdr);
    renderer.clear();
    renderer.render(scene, camera);
    K.info = { calls: renderer.info.render.calls, tris: renderer.info.render.triangles, trees: valley.counts };
    lens.finish(camera, inRoom ? 0.5 : 1);
  };
  // ---- proof view: the same scene as bare clay with every triangle drawn, left of a line you can drag
  const glassy = [],
    VSH = `varying vec3 vP;void main(){vec4 p=vec4(position,1.);\n#ifdef USE_INSTANCING\np=instanceMatrix*p;\n#endif\np=modelMatrix*p;vP=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`;
  const clay = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    polygonOffset: true,
    polygonOffsetFactor: 1.2,
    polygonOffsetUnits: 2,
    uniforms: U,
    vertexShader: VSH,
    fragmentShader:
      COMMON +
      `varying vec3 vP;void main(){vec3 N=normalize(cross(dFdx(vP),dFdy(vP)));vec3 V=normalize(cameraPosition-vP);if(dot(N,V)<0.)N=-N;float s=max(dot(N,SUN),0.)*trainShadow(vP,N,1.)*curtain(vP);vec3 c=vec3(.40,.33,.31)*(.30+.38*dot(N,V)+.22*N.y)+vec3(.62,.40,.24)*s;gl_FragColor=vec4(c,1.);}`,
  });
  const wire = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    wireframe: true,
    transparent: true,
    depthWrite: false,
    uniforms: U,
    vertexShader: VSH,
    fragmentShader: `varying vec3 vP;uniform float uWire;void main(){float d=distance(vP,cameraPosition);gl_FragColor=vec4(vec3(1.35,1.02,.62),.50*exp(-d/uWire)+.05);}`,
  });
  for (const m of [valley.terrainMat, valley.treeMat, valley.far.material, valley.water.material, dome.material]) m.allowOverride = false;
  const skins = [valley.terrainMat, valley.treeMat, valley.far.material];
  K.renderSplit = (cut) => {
    K.render();
    K.clay(Math.max(1, Math.round(lens.w * cut)));
  };
  K.clay = (x) => {
    U.uWire.value = lerp(60, 11, K.inside || 0);
    if (!glassy.length)
      scene.traverse((o) => {
        if (o.isMesh && ['glass', 'crystal', 'etched', 'letters', 'darkglass'].includes(o.name)) glassy.push(o);
      });
    const hide = [dome, steam.mesh, valley.flakes, valley.water, ...glassy].filter((o) => o.visible);
    hide.forEach((o) => (o.visible = false));
    const cc = renderer.getClearColor(new THREE.Color()),
      ca = renderer.getClearAlpha();
    renderer.setClearColor(new THREE.Color(0.04, 0.018, 0.022), 1);
    lens.hdr.scissorTest = true;
    lens.hdr.scissor.set(0, 0, x, lens.h);
    U.uClay.value = 1;
    scene.overrideMaterial = clay;
    renderer.setRenderTarget(lens.hdr);
    renderer.clear();
    renderer.render(scene, camera);
    U.uClay.value = 2;
    scene.overrideMaterial = wire;
    skins.forEach((m) => (m.wireframe = true));
    renderer.autoClear = false;
    renderer.render(scene, camera);
    renderer.autoClear = true;
    skins.forEach((m) => (m.wireframe = false));
    scene.overrideMaterial = null;
    U.uClay.value = 0;
    hide.forEach((o) => (o.visible = true));
    lens.hdr.scissorTest = false;
    renderer.setClearColor(cc, ca);
    lens.plain(x);
  };
  return K;
}
