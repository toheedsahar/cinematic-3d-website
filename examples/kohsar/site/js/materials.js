// materials.js - paint, brass, stone, snow. Outside of the train and the bridge.
import * as THREE from 'three';
import { litMaterial, U } from './gfx.js';
const lin = (r, g, b) => new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
export const tile = (t, sx, sy = sx) => {
  const c = t.clone();
  c.wrapS = c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(1 / sx, 1 / sy);
  c.needsUpdate = true;
  return c;
};
// wind-blown frost: white creeps over upward faces and the lower panels
const FROST = (amt, low = 0) =>
  `{vec3 wn=normalize(vWN);float n=hash12(floor(vWP.xz*140.))*.10+.5*sin(vWP.x*3.1+sin(vWP.z*4.3))*sin(vWP.z*2.7+vWP.y*5.)*.5+.5;float f=smoothstep(.55,.95,wn.y+(n-.5)*.35)*${amt.toFixed(2)};diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.86,.95),f);}`;
// ao = picture of how much open sky each spot sees, baked for that one object
export function outsideMaterials(tex, env, ao = null) {
  const base = { envMap: env, envMapIntensity: 1 },
    M = {},
    add = (n, p, o = {}) => (M[n] = litMaterial({ ...base, ...p }, ao ? { ...o, lm: ao } : o));
  const paint = (c, o = {}) => ({ color: c, roughness: 0.42, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.07, ...o });
  add('red', paint(lin(134, 10, 20)), { physical: true, color: FROST(0.55) });
  add('cream', paint(lin(226, 206, 164)), { physical: true });
  add('gold', { color: lin(252, 208, 128), roughness: 0.3, metalness: 1 });
  add('brass', { color: lin(248, 212, 146), roughness: 0.17, metalness: 1 }, { color: FROST(0.35) });
  add('black', { color: lin(22, 21, 23), roughness: 0.46, metalness: 0.25 }, { color: FROST(0.75) });
  add('iron', { color: lin(30, 30, 33), roughness: 0.5, metalness: 0.4 }, { color: FROST(0.9) });
  add('steel', { color: lin(188, 186, 184), roughness: 0.34, metalness: 1 }, {});
  add('bellows', { color: lin(20, 18, 18), roughness: 0.85, side: THREE.DoubleSide });
  add('doorwood', {
    map: tile(tex.wood, 1.25, 0.62),
    color: new THREE.Color(0.22, 0.19, 0.17),
    roughness: 0.42,
    envMapIntensity: 0.12,
    emissive: new THREE.Color(0.3, 0.19, 0.11),
    emissiveMap: tile(tex.wood, 1.25, 0.62),
  });
  add('frost', { color: 0x050403, roughness: 0.5, envMapIntensity: 0.1, emissive: new THREE.Color(1, 0.6, 0.29).multiplyScalar(0.62) });
  add(
    'passage',
    {
      color: lin(58, 16, 18),
      roughness: 0.8,
      envMapIntensity: 0.15,
      emissive: new THREE.Color(0.075, 0.02, 0.013),
      side: THREE.DoubleSide,
    },
    {
      emissive:
        '{vec3 n=normalize(cross(dFdx(vWP),dFdy(vWP))),T=normalize(vec3(vWP.z,0.,-vWP.x));float up=clamp((vWP.y-1.1)/2.3,0.,1.);totalEmissiveRadiance*=(.28+1.1*up*up)*(.62+.9*abs(dot(n,T))+.55*dot(n,T));}',
    },
  );
  add('passlamp', { color: 0x000000, emissive: new THREE.Color(1, 0.66, 0.34).multiplyScalar(4), roughness: 0.5 });
  add('snow', {
    color: new THREE.Color(0.86, 0.9, 0.97),
    roughness: 0.75,
    emissive: new THREE.Color(0.05, 0.06, 0.085),
    side: THREE.DoubleSide,
  });
  add('coal', { color: lin(18, 17, 18), roughness: 0.35, flatShading: true }, { color: FROST(0.6) });
  add('roof', { color: lin(92, 88, 84), roughness: 0.7, side: THREE.DoubleSide });
  add('roofmetal', { color: lin(120, 116, 110), roughness: 0.45, metalness: 0.8 });
  add(
    'glass',
    {
      color: 0x0a0c0c,
      roughness: 0.03,
      metalness: 0,
      transparent: true,
      opacity: 0.2,
      envMapIntensity: 1.7,
      depthWrite: false,
      side: THREE.DoubleSide,
    },
    {
      out: `{float F=pow(1.-abs(dot(normal,normalize(vViewPosition))),4.);diffuseColor.a=mix(.10,.92,F);outgoingLight*=1./max(diffuseColor.a,.12)*mix(.10,1.,F)*1.0;}`,
    },
  );
  add('darkglass', {
    color: 0x0c0a08,
    roughness: 0.05,
    envMapIntensity: 1.5,
    emissive: new THREE.Color(1, 0.52, 0.2).multiplyScalar(0.35),
  });
  add('wooddark', { color: lin(60, 32, 20), roughness: 0.6 });
  add('deck', { map: tile(tex.wood, 1.2, 0.6), roughness: 0.5 });
  add('timber', { color: lin(70, 58, 50), roughness: 0.9 }, { color: FROST(0.8) });
  add('letters', {
    map: tex.letters,
    transparent: true,
    roughness: 0.3,
    metalness: 0.85,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    envMapIntensity: 1.3,
  });
  const plate = (y0, y1, x0 = 0, x1 = 1) => {
    const t = tex.plates.clone();
    t.repeat.set(x1 - x0, y1 - y0);
    t.offset.set(x0, y0);
    t.needsUpdate = true;
    return t;
  };
  add('plate8611', { map: plate(0.75, 1), roughness: 0.3, metalness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 });
  M.plate = M.plate8611;
  add('nameplate', { map: plate(0.5, 0.75), roughness: 0.3, metalness: 0.6, side: THREE.DoubleSide });
  [
    [8126, 0, 0.375],
    [8080, 0.5, 0.375],
    [8051, 0, 0.25],
    [8035, 0.5, 0.25],
  ].forEach(([n, x, y]) =>
    add('num' + n, { map: plate(y, y + 0.125, x, x + 0.5), roughness: 0.35, metalness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }),
  );
  const glow = (c, k) => ({ color: 0x000000, emissive: new THREE.Color(...c).multiplyScalar(k), roughness: 0.4 });
  add('headlight', glow([1, 0.8, 0.48], 26));
  add('taillamp', glow([1, 0.05, 0.02], 14));
  add('lantern', glow([1, 0.62, 0.28], 7));
  add('fire', glow([1, 0.32, 0.06], 9));
  add('drum', { color: 0x000000, emissive: 0xffffff, emissiveMap: tex.drum, emissiveIntensity: 1.7, roughness: 0.2 });
  add('glow', {
    color: 0x050302,
    emissive: 0xffffff,
    emissiveMap: tile(tex.glow, 1),
    emissiveIntensity: 1.5,
    roughness: 1,
    side: THREE.DoubleSide,
  });
  const st = (o) => ({ map: tile(tex.stone, 4), normalMap: tile(tex.stone_n, 4), roughness: 0.9, ...o });
  const SN = `{vec3 wn=normalize(vWN);float n=texture2D(map,vMapUv*.37).r;diffuseColor.rgb*=.72;float f=smoothstep(.45,.9,wn.y+(n-.4)*.5);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.82,.87,.95),f);diffuseColor.rgb*=mix(1.,.72,smoothstep(-2.,-46.,vWP.y)*.6);}`;
  add('stone', st({ normalScale: new THREE.Vector2(1.1, 1.1) }), { color: SN });
  add('dressed', st({ color: new THREE.Color(1.25, 1.2, 1.12), normalScale: new THREE.Vector2(0.5, 0.5) }), { color: SN });
  add('ballast', { map: tile(tex.ballast, 1.7), normalMap: tile(tex.ballast_n, 1.7), roughness: 0.9 });
  add('railtop', { color: lin(210, 208, 205), roughness: 0.22, metalness: 1 });
  add('railside', { color: lin(74, 48, 36), roughness: 0.8 });
  add('default', { color: 0xff00ff });
  return M;
}
