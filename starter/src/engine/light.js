// light.js - materials that read the baked light map and mix its three lights while the page runs.
//
// The map holds brightness only: red = lamps, green = open sky, blue = the last glow in the west (see tools/bake).
// LIGHT gives each of them a colour and a strength. Change LIGHT and every surface in the scene follows at once,
// so dusk can turn into night without a single shadow being worked out on the visitor's phone.
import * as THREE from 'three';
import { materialOf, partOf } from './kit.js';

export const LIGHT = {
  uLamps: { value: new THREE.Color(1, 0.61, 0.33) },
  uSky: { value: new THREE.Color(0.2, 0.28, 0.5) },
  uGlow: { value: new THREE.Color(1, 0.5, 0.22) },
  uMax: { value: new THREE.Vector3(1, 1, 1) }, // brightest value in each channel of the map
  uTime: { value: 0 },
  // two photographs of the surroundings, for reflections: one from inside the room, one from the garden
  tIn: { value: null },
  uIndoors: { value: 0 }, // 1 when the camera is in the room (glass needs to know)
  uBoxMin: { value: new THREE.Vector3() },
  uBoxMax: { value: new THREE.Vector3() },
  uBoxEye: { value: new THREE.Vector3() }, // where the inside photograph was taken
};

export const NOISE = /* glsl */ `
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=0.,k=.5;for(int i=0;i<4;i++){a+=k*noise(p);p=p*2.03+17.1;k*=.5;}return a;}
`;

const HEAD = /* glsl */ `
varying vec3 vWorld, vWorldN;
uniform vec3 uLamps, uSky, uGlow, uMax, uBoxMin, uBoxMax, uBoxEye; uniform float uTime, uIndoors; uniform sampler2D tIn;
float lit = 1.;
${NOISE}`;

// A swap in a three.js shader that must not fail in silence when three.js is updated.
const swap = (src, from, to) => {
  if (!src.includes(from)) throw new Error('light.js: three.js changed its shader. Not found: ' + from.slice(0, 60));
  return src.replace(from, to);
};

// params: the usual options of a three.js standard material.
// o.map:    the baked light map
// o.color / o.rough / o.normal / o.emissive / o.out: small pieces of shader code, run right after three.js sets that value
// o.glass:  picks the inside or outside photograph by where the camera is, not by where the surface is
export function baked(params, o = {}) {
  const M = o.physical ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
  return relight(new M(params), o);
}

// gives an existing material the baked light. o.corners: the light is stored per corner point (models from outside), not in the map
export function relight(m, o = {}) {
  if (o.map) m.lightMap = o.map;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, LIGHT, o.uniforms || {});
    s.vertexShader = swap(
      s.vertexShader,
      '#include <common>',
      `#include <common>\nvarying vec3 vWorld, vWorldN;${o.corners ? ' attribute vec3 aLight; varying vec3 vLight;' : ''}`,
    );
    s.vertexShader = swap(
      s.vertexShader,
      '#include <project_vertex>',
      '#include <project_vertex>\nvWorld=(modelMatrix*vec4(transformed,1.)).xyz; vWorldN=normalize(mat3(modelMatrix)*normal);' +
        (o.corners ? 'vLight=aLight;' : ''),
    );
    let f = s.fragmentShader;
    f = swap(f, '#include <common>', '#include <common>\n' + HEAD + (o.corners ? 'varying vec3 vLight;' : '') + (o.head || ''));
    const after = {
      color: 'color_fragment',
      rough: 'roughnessmap_fragment',
      normal: 'normal_fragment_maps',
      emissive: 'emissivemap_fragment',
    };
    for (const k in after) if (o[k]) f = swap(f, `#include <${after[k]}>`, `#include <${after[k]}>\n${o[k]}`);
    // reflections: outside use the garden photograph; inside bend the ray so that it meets the real walls of the room
    f = swap(
      f,
      '#include <envmap_physical_pars_fragment>',
      swap(
        THREE.ShaderChunk.envmap_physical_pars_fragment,
        'vec4 envMapColor = textureCubeUV( envMap, envMapRotation * reflectVec, roughness );',
        /* glsl */ `
      bool inside = ${o.glass ? 'uIndoors > .5' : 'all(greaterThan(vWorld, uBoxMin - .06)) && all(lessThan(vWorld, uBoxMax + .06))'};
      if (inside) { vec3 a = (uBoxMax - vWorld) / reflectVec, b = (uBoxMin - vWorld) / reflectVec, t = max(a, b); reflectVec = normalize(vWorld + reflectVec * max(min(min(t.x, t.y), t.z), 0.) - uBoxEye); }
      vec4 envMapColor = inside ? textureCubeUV( tIn, reflectVec, roughness ) : textureCubeUV( envMap, reflectVec, roughness );`,
      ),
    );
    // the baked light replaces three.js's own ambient light, and dims reflections in dark corners
    let l = THREE.ShaderChunk.lights_fragment_maps;
    if (o.map || o.corners) {
      const mix = /* glsl */ `
        vec3 q = ${o.corners ? 'vLight * vLight' : 'lightMapTexel.rgb * lightMapTexel.rgb'} * uMax;
        // lamp light turns a little redder where it is weak: it has been bouncing around a warm room
        irradiance += uLamps * q.r * mix(vec3(1.06, .86, .70), vec3(1.), smoothstep(0., 1.2, q.r)) + uSky * q.g + uGlow * q.b;
        lit = clamp(dot(irradiance, vec3(.34)) * 1.5, 0., 1.);`;
      l = o.corners
        ? swap(l, '#ifdef USE_LIGHTMAP', mix + '\n#ifdef USE_LIGHTMAP')
        : swap(l, 'irradiance += lightMapIrradiance;', mix);
      l = swap(l, 'iblIrradiance += getIBLIrradiance( geometryNormal );', '');
      l = swap(l, 'radiance += iblRadiance;', 'radiance += iblRadiance * (.10 + .90 * pow(lit, .6));');
      l = swap(
        l,
        'clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness );',
        'clearcoatRadiance += getIBLRadiance( geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness ) * (.15 + .85 * lit);',
      );
    }
    f = swap(f, '#include <lights_fragment_maps>', l);
    if (o.out) f = swap(f, '#include <opaque_fragment>', o.out + '\n#include <opaque_fragment>');
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () =>
    JSON.stringify([m.type, !!o.map, !!o.corners, !!o.glass, o.head, o.color, o.rough, o.normal, o.emissive, o.out]);
  return m;
}

// ---- photograph the scene in all directions from one point, blurred step by step for rough surfaces
export function photograph(renderer, scene, at, size = 128, hide = []) {
  const target = new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType }),
    cam = new THREE.CubeCamera(0.05, 2000, target);
  cam.position.fromArray(at);
  const was = hide.map((h) => h.visible);
  hide.forEach((h) => (h.visible = false));
  cam.update(renderer, scene);
  hide.forEach((h, i) => (h.visible = was[i]));
  const soft = new THREE.PMREMGenerator(renderer),
    t = soft.fromCubemap(target.texture).texture;
  target.dispose();
  soft.dispose();
  return t;
}

// ---- turn the kit's arrays into meshes, one per material
export function meshes(parts, materials, name = 'set') {
  const g = new THREE.Group();
  g.name = name;
  g.parts = {}; // what was built with a name like 'oak@lid' goes into its own group, so that it can move
  for (const [key, b] of Object.entries(parts)) {
    if (key === 'default' || !b.idx.length) continue;
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.BufferAttribute(b.pos, 3));
    G.setAttribute('normal', new THREE.BufferAttribute(b.nrm, 3));
    G.setAttribute('uv', new THREE.BufferAttribute(b.uv, 2));
    if (b.uv2) G.setAttribute('uv1', new THREE.BufferAttribute(b.uv2, 2));
    G.setIndex(new THREE.BufferAttribute(b.idx, 1));
    const mat = materialOf(key),
      part = partOf(key);
    if (!materials[mat]) throw new Error(`No material called "${mat}". Add it in src/scene/materials.js`);
    const m = new THREE.Mesh(G, materials[mat]);
    m.name = mat;
    if (part && !g.parts[part]) g.add((g.parts[part] = Object.assign(new THREE.Group(), { name: part })));
    (part ? g.parts[part] : g).add(m);
  }
  return g;
}
