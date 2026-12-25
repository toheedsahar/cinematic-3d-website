// materials.js - what everything is made of. The keys are the names used with k.use('name') in the geometry files.
import * as THREE from 'three';
import { baked } from '../engine/light.js';

const rgb = (r, g, b) => new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace);
const tile = (t, metresX, metresY = metresX) => {
  const c = t.clone();
  c.wrapS = c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(1 / metresX, 1 / metresY);
  c.needsUpdate = true;
  return c;
};

// tex: loaded pictures. map: the light map. env: the garden photograph for reflections.
export function makeMaterials(tex, map, env) {
  const M = {},
    base = { envMap: env, envMapIntensity: 1 };
  const add = (name, params, o = {}) => (M[name] = baked({ ...base, ...params }, { map, ...o }));
  const cloth = { uniforms: { tCloth: { value: tex.cloth_n } }, head: 'uniform sampler2D tCloth;' };
  const weave = (scale, bump, fleck) =>
    /* glsl */ `{ vec2 w = (abs(vWorldN.y) > .6 ? vWorld.xz : abs(vWorldN.x) > .6 ? vWorld.zy : vWorld.xy) * ${scale.toFixed(1)}; vec3 c = texture2D(tCloth, w).rgb; vec3 e = dFdx(vViewPosition); normal = normalize(normal + (c.r - .5) * ${bump.toFixed(2)} * e / max(length(e), 1e-5)); diffuseColor.rgb *= ${(1 - fleck / 2).toFixed(2)} + ${fleck.toFixed(2)} * c.b; }`;

  // ---- building
  add(
    'deck',
    { color: rgb(150, 144, 138), roughness: 0.62 },
    {
      color:
        'float dn = fbm(vWorld.xz * 2.1 + vWorld.y * 3.) * .6 + noise(vWorld.xz * 23.) * .25; diffuseColor.rgb *= .68 + .52 * dn;',
      rough: 'roughnessFactor = mix(.34, .72, dn);',
    },
  );
  add(
    'floor',
    { color: rgb(124, 117, 110), roughness: 0.3 },
    {
      color: /* glsl */ `vec2 fp = vWorld.xz + vec2(.2, .0); float fn = fbm(fp * 1.1) * .62 + fbm(fp * 5.7 + 9.) * .38; diffuseColor.rgb *= .70 + .50 * fn;
      vec2 fj = abs(fract(fp / 1.3 + .5) - .5) * 1.3, fw = fwidth(fp), fl = (1. - smoothstep(vec2(.0015), .0045 + fw, fj)) * clamp(.007 / (fw + .003), 0., 1.); float joint = max(fl.x, fl.y); diffuseColor.rgb *= 1. - .55 * joint;`,
      rough: 'roughnessFactor = mix(.12, .30, fn) + joint * .4;',
    },
  );
  add('oak', { map: tile(tex.oak, 1.3, 0.65), roughness: 0.56 }, { color: 'diffuseColor.rgb *= vec3(.80, .74, .68);' });
  add(
    'stone',
    { map: tile(tex.stone, 3.2), normalMap: tile(tex.stone_n, 3.2), normalScale: new THREE.Vector2(0.9, 0.9), roughness: 0.92 },
    { color: 'diffuseColor.rgb *= vec3(1.12, .98, .86);' },
  );
  add(
    'plaster',
    { color: rgb(214, 206, 194), roughness: 0.85 },
    { color: 'diffuseColor.rgb *= .94 + .10 * fbm(vWorld.xz * 6. + vWorld.y * 5.);' },
  );
  add('dark', { color: rgb(34, 32, 31), roughness: 0.42, metalness: 0.6 });
  add(
    'glass',
    {
      color: 0x0a0c0c,
      roughness: 0.02,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      side: THREE.DoubleSide,
      envMapIntensity: 1,
    },
    {
      map: null,
      glass: true,
      out: '{ float g = pow(1. - abs(dot(normal, normalize(vViewPosition))), 4.); diffuseColor.a = mix(.035, .85, g); outgoingLight *= mix(.045, 1., g) / max(diffuseColor.a, .035); }',
    },
  );

  // ---- cloth. The visitor chooses the colour of 'velvet'.
  add(
    'velvet',
    { color: rgb(150, 70, 38), roughness: 0.9 },
    {
      ...cloth,
      normal:
        weave(31, 0.1, 0.28) +
        'float vf = 1. - abs(dot(normal, normalize(vViewPosition))); diffuseColor.rgb *= mix(.66, 2.3, vf * vf * vf);',
    },
  );
  add('linen', { color: rgb(226, 217, 202), roughness: 0.95 }, { ...cloth, normal: weave(26, 0.12, 0.16) });
  add('wool', { color: rgb(92, 84, 74), roughness: 1, side: THREE.DoubleSide }, { ...cloth, normal: weave(12, 0.25, 0.4) });
  add(
    'rug',
    { color: rgb(196, 184, 164), roughness: 1 },
    {
      ...cloth,
      color:
        'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.075, .058, .046), smoothstep(.42, .46, abs(fract(vWorld.z * 3.03 + .25) - .5)) * step(.9, vWorldN.y));',
      normal: weave(15, 0.3, 0.45),
    },
  );

  // ---- small things
  add('brass', { color: rgb(226, 176, 98), roughness: 0.28, metalness: 1 });
  add(
    'pot',
    { color: rgb(92, 84, 78), roughness: 0.6 },
    { color: 'diffuseColor.rgb *= .80 + .45 * fbm(vec2(atan(vWorldN.z, vWorldN.x) * 3., vWorld.y * 22.));' },
  );
  add('bark', { color: rgb(88, 74, 60), roughness: 0.9 });
  add('leaf', { color: rgb(128, 136, 92), roughness: 0.55, side: THREE.DoubleSide });
  add('paper', { color: rgb(232, 224, 208), roughness: 0.9 });
  add('paperDark', { color: rgb(44, 38, 34), roughness: 0.7 });

  // ---- things that glow. Their light on the room is already in the map.
  const glow = (name, colour, power, o = {}) => {
    const m = (M[name] = baked(
      { color: 0x000000, roughness: 0.9, emissive: new THREE.Color(...colour).multiplyScalar(power), side: THREE.DoubleSide },
      { map: null, ...o },
    ));
    m.userData.full = m.emissive.clone();
  };
  glow('led', [1, 0.7, 0.42], 7);
  glow('cove', [1, 0.7, 0.42], 1.1);
  glow('shade', [1, 0.62, 0.32], 2.1, {
    emissive:
      '{ float s = abs(dot(normalize(vNormal), normalize(vViewPosition))); totalEmissiveRadiance *= mix(vec3(.55, .40, .30), vec3(1.05, 1.08, 1.15), s * s); }',
  });
  return M;
}

export const setColour = (material, hex) => material.color.set(hex);
