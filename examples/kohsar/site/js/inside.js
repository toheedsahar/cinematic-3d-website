// inside.js - timber, brass inlay, velvet, linen and lamplight for the rooms.
// Each room has one baked light map with three separate lights in it: lamps (red), daylight through the left (green) and right (blue) windows.
import * as THREE from 'three';
import { litMaterial, SUN, U } from './gfx.js';
import { tile } from './materials.js';
import { FLOOR, BODY } from './train.js';
const lin = (r, g, b) => new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
export class Room {
  constructor(name, tex, map, o = {}) {
    this.name = name;
    this.gain = { sleeper: 2.4 }[name] || 1;
    map.channel = 1;
    map.flipY = false;
    map.generateMipmaps = false;
    map.minFilter = THREE.LinearFilter;
    this.map = map;
    const u = (this.u = {
      uLamp: { value: new THREE.Color(1, 0.6, 0.29) },
      uLeft: { value: new THREE.Color() },
      uRight: { value: new THREE.Color() },
      uBounce: { value: new THREE.Color() },
      uBoxMin: { value: new THREE.Vector3(-BODY.len / 2, FLOOR, -1.42) },
      uBoxMax: { value: new THREE.Vector3(BODY.len / 2, FLOOR + 2.5, 1.42) },
      uBoxC: { value: new THREE.Vector3(0, FLOOR + 1.35, 0) },
      uCar: { value: new THREE.Matrix4() },
      uCarI: { value: new THREE.Matrix4() },
      tInk: { value: tex.inlay },
      tCl: { value: tex.cloth_n },
      tHall: { value: o.env || null },
      uHallC: { value: new THREE.Vector3(0, FLOOR + 1.45, -1.02) },
    });
    if (o.box) {
      u.uBoxMin.value.set(...o.box[0]);
      u.uBoxMax.value.set(...o.box[1]);
    }
    if (o.eye) u.uBoxC.value.set(...o.eye);
    this.lamp = 1;
    const M = (this.mats = {}),
      base = { lightMap: map, envMap: o.env || null, envMapIntensity: 1 },
      L = { lm: map, room: true, u, lampMax: 6, skyMax: 1.6, hall: name === 'sleeper' },
      add = (n, p, q = {}) => (M[n] = litMaterial({ ...base, ...p }, { ...L, ...q }));
    const pars = 'uniform sampler2D tInk,tCl;',
      varnish = { roughness: 0.34, clearcoat: 0.85, clearcoatRoughness: 0.1 },
      W = tile(tex.wood, 1.25, 0.62),
      B = tile(tex.burl, 0.85),
      BR = 'vec3(.80,.52,.235)';
    add('wood', { map: W, ...varnish }, { physical: true, color: 'diffuseColor.rgb*=vec3(.76,.80,.80);' });
    add('burl', { map: B, ...varnish }, { physical: true, color: 'diffuseColor.rgb*=vec3(.80,.78,.74);' });
    const inlay = (ch, scale) => ({
      physical: true,
      pars,
      color: `float ik=texture2D(tInk,vMapUv*${scale},-.8).${ch};float ink=smoothstep(.12,.62,ik);diffuseColor.rgb=mix(diffuseColor.rgb*vec3(.80,.78,.74)*(1.-.35*smoothstep(.02,.3,ik)),${BR},ink);`,
      rough: 'roughnessFactor=mix(roughnessFactor,.24,ink);',
      metal: 'metalnessFactor=mix(metalnessFactor,1.,ink);',
    });
    add('girih', { map: B, ...varnish }, inlay('r', (0.85 / 0.5).toFixed(3)));
    {
      const t = tex.burl.clone();
      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(1, 1);
      t.needsUpdate = true;
      add('medal', { map: t, ...varnish }, inlay('g', '1.0'));
    }
    const velvet = (c) => [
      { color: c, roughness: 0.92 },
      {
        pars,
        normal: `{vec3 c=texture2D(tCl,vLightMapUv*vec2(61.,53.)).rgb;vec3 V=normalize(vViewPosition);float f=1.-abs(dot(normal,V));normal=normalize(normal+(c.r-.5)*.10*dFdx(vViewPosition)/max(length(dFdx(vViewPosition)),1e-5));diffuseColor.rgb*=mix(.62,2.5,f*f*f)*(.86+.28*c.b);}`,
      },
    ];
    add('velvetG', ...velvet(lin(16, 74, 60)));
    add('velvetR', ...velvet(lin(138, 14, 28)));
    add('velvetB', ...velvet(lin(18, 92, 112)));
    add('velvetY', ...velvet(lin(198, 122, 26)));
    add('velvetpanel', ...velvet(lin(16, 74, 60)));
    add(
      'linen',
      { color: lin(236, 228, 214), roughness: 0.95 },
      { pars, floor: 0.5, color: 'diffuseColor.rgb*=.93+.12*texture2D(tCl,vLightMapUv*vec2(90.,90.)).b;' },
    );
    const pile = 'diffuseColor.rgb*=.80+.45*texture2D(tCl,vLightMapUv*vec2(170.,40.)).b;';
    {
      const t = tile(tex.carpet, 1);
      add('carpet', { map: t, roughness: 1 }, { pars, color: pile });
      add('rug', { map: t, roughness: 1 }, { pars, color: pile });
    }
    add('parquet', { map: tile(tex.parquet, 1.1), roughness: 0.38 }, { color: 'diffuseColor.rgb*=vec3(.62,.55,.50);' });
    add('cream', { color: lin(232, 214, 180), roughness: 0.72 });
    add('brass', { color: lin(248, 206, 130), roughness: 0.21, metalness: 1 });
    add('gold', { color: lin(246, 200, 112), roughness: 0.34, metalness: 1 });
    add('silver', { color: lin(236, 230, 220), roughness: 0.14, metalness: 1 });
    add('mirror', { color: 0xf2f2f0, roughness: 0.02, metalness: 1 });
    add(
      'onyx',
      { color: lin(64, 128, 88), roughness: 0.12, clearcoat: 1, clearcoatRoughness: 0.04 },
      {
        physical: true,
        color:
          '{vec3 p=vWP*vec3(9.,13.,9.);float v=sin(p.x+2.*sin(p.z*.7+p.y)+1.5*sin(p.y*1.3+p.x*.6));float w=smoothstep(.90,1.,abs(sin(p.z*1.1+2.4*sin(p.x*.5)+v)));diffuseColor.rgb=mix(diffuseColor.rgb*(.55+.45*v*v),vec3(.80,.78,.62),w*.75);}',
      },
    );
    add('porcelain', { color: lin(244, 240, 230), roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05 }, { physical: true });
    add(
      'crystal',
      {
        color: 0x050505,
        roughness: 0.03,
        transparent: true,
        opacity: 0.3,
        depthWrite: false,
        envMapIntensity: 1.5,
        side: THREE.DoubleSide,
      },
      {
        out: '{float F=pow(1.-abs(dot(normal,normalize(vViewPosition))),2.5);diffuseColor.a=mix(.07,.55,F);outgoingLight*=mix(1.6,1.,F);}',
      },
    );
    add('petal', { color: lin(176, 12, 30), roughness: 0.7, side: THREE.DoubleSide });
    add('petalb', { color: lin(246, 214, 176), roughness: 0.7, side: THREE.DoubleSide });
    add('leaf', { color: lin(34, 74, 34), roughness: 0.6, side: THREE.DoubleSide });
    add('anaar', { color: lin(150, 18, 26), roughness: 0.28 });
    add('tea', { color: lin(120, 44, 10), roughness: 0.08 });
    add('leather', { color: lin(96, 44, 26), roughness: 0.5 });
    add('paper', { color: lin(238, 226, 200), roughness: 0.9 });
    add('nameplate', {
      map: (() => {
        const t = tex.plates.clone();
        t.repeat.set(1, 0.25);
        t.offset.set(0, 0.5);
        t.needsUpdate = true;
        return t;
      })(),
      roughness: 0.3,
      metalness: 0.5,
    });
    // glowing things: silk shades are brighter in the middle and warmer at the rims
    this.glow = [];
    const G = (n, c, k, code) => {
      const m = add(
        n,
        { color: lin(60, 40, 24), roughness: 0.8, emissive: new THREE.Color(...c).multiplyScalar(k), side: THREE.DoubleSide },
        { emissive: code },
      );
      m.userData.k = m.emissive.clone();
      this.glow.push(m);
    };
    G(
      'shade',
      [1, 0.6, 0.26],
      3.1,
      '{vec3 V=normalize(vViewPosition);float f=abs(dot(normalize(vNormal),V));totalEmissiveRadiance*=mix(vec3(.62,.42,.30),vec3(1.05,1.08,1.18),f*f)*(.78+.32*sin(vWP.y*60.)*0.+.22);}',
    );
    G('opal', [1, 0.74, 0.44], 4.6, '');
    G('cove', [1, 0.62, 0.3], 5.2, '');
    {
      const m = add(
        'etched',
        { color: lin(214, 222, 214), roughness: 0.35, transparent: true, opacity: 0.42, side: THREE.DoubleSide, depthWrite: false },
        { pars, color: 'diffuseColor.a*=.55+.9*smoothstep(.3,.7,texture2D(tInk,vMapUv).g);' },
      );
      m.map = tile(tex.burl, 1);
      m.onBeforeCompile = ((f) => (s) => {
        f(s);
        s.fragmentShader = s.fragmentShader.replace('#include <map_fragment>', '');
      })(m.onBeforeCompile);
    }
  }
  // the sleeper has three cabins and a corridor, each with its own reflections; only one cabin is ever open
  spot(i, box) {
    this.cab = i;
    if (box) {
      this.u.uBoxMin.value.x = box.x0;
      this.u.uBoxMax.value.x = box.x1;
      this.u.uBoxMin.value.z = -0.6;
      this.u.uBoxC.value.set((box.x0 + box.x1) / 2, FLOOR + 1.35, 0.3);
    }
    if (this.envs?.[i]) this.setEnv(this.envs[i]);
  }
  setEnv(t) {
    for (const m of Object.values(this.mats)) {
      m.envMap = t;
      m.needsUpdate = true;
    }
  }
  // mix the three baked lights for the present position of the sun around the train
  update(car, sunVis, lamp = 1) {
    const u = this.u;
    u.uCar.value.copy(car.matrixWorld);
    u.uCarI.value.copy(car.matrixWorld).invert();
    const s = this._s || (this._s = new THREE.Vector3());
    s.copy(SUN).transformDirection(u.uCarI.value);
    const R = Math.max(0, s.z),
      L = Math.max(0, -s.z),
      a = U.uSkyA.value,
      w = U.uWarmA.value,
      S = U.uSun.value;
    const side = (c, k) => {
      const warm = Math.pow(Math.max(0, k), 1.2);
      c.setRGB(a.r * 1.5 + w.r * 2.6 * warm, a.g * 1.5 + w.g * 2.3 * warm, a.b * 1.5 + w.b * 1.9 * warm).multiplyScalar(1.15);
    };
    side(u.uLeft.value, -s.z * 0.5 + 0.5 > 0.5 ? L : 0);
    side(u.uRight.value, R);
    u.uBounce.value.setRGB(S.r, S.g * 0.72, S.b * 0.45).multiplyScalar(0.2 * Math.pow(Math.max(R, L), 0.8) * sunVis);
    u.uLamp.value.setRGB(1, 0.61, 0.32).multiplyScalar(lamp * 0.55 * (this.gain || 1));
    for (const m of this.glow) m.emissive.copy(m.userData.k).multiplyScalar(0.25 + 0.75 * lamp);
  }
}
