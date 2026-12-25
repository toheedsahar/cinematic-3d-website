// effects.js - light things in the air: steam over a cup, snow, dust in a beam of light, fireflies.
// They move with LIGHT.uTime, so they need no work per picture, and they take their colour from the baked lights' mix.
import * as THREE from 'three';
import { rng } from './kit.js';
import { LIGHT, NOISE } from './light.js';

// Steam: one flat piece that always turns to the camera. at = middle of the rim of the cup, h and w in metres.
export function steam([x, y, z], { h = 0.24, w = 0.1, strength = 0.55 } = {}) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h).translate(0, h / 2, 0),
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { ...LIGHT, uStrength: { value: strength }, uSeed: { value: (x * 7.3 + z * 3.1) % 10 } },
      vertexShader: `varying vec2 q; void main() { q = uv; vec3 c = modelMatrix[3].xyz, side = normalize(cross(vec3(0., 1., 0.), cameraPosition - c));
        gl_Position = projectionMatrix * viewMatrix * vec4(c + side * position.x + vec3(0., position.y, 0.), 1.); }`,
      fragmentShader: /* glsl */ `varying vec2 q; uniform float uTime, uStrength, uSeed; uniform vec3 uLamps, uSky; ${NOISE}
        void main() { float y = q.y, t = uTime * .55 + uSeed;
          float bend = (noise(vec2(y * 2.6 - t, uSeed)) - .5) * .95 * y + (noise(vec2(y * 7. - t * 1.7, uSeed + 5.)) - .5) * .30 * y;
          float x = (q.x - .5) * 2. - bend, wide = mix(.16, .52, y);
          float puff = smoothstep(.30, .72, fbm(vec2(x * 1.9 + uSeed, y * 3.2 - t * 1.5)));
          float a = exp(-x * x / (wide * wide) * 1.6) * puff * smoothstep(0., .10, y) * (1. - smoothstep(.40, .98, y)) * smoothstep(1., .8, abs(q.x - .5) * 2.);
          gl_FragColor = vec4(uLamps * .55 + uSky * 1.3, a * uStrength); }`,
    }),
  );
  m.position.set(x, y, z);
  m.renderOrder = 5;
  return m;
}

// Many small things that fill a box and come in again on the other side.
//   snow:       drift({ count: 1500, box: [30, 12, 30], size: 0.03, fall: 0.9, sway: 0.5 })
//   dust:       drift({ count: 200, box: [3, 2.4, 3], size: 0.005, fall: 0.02, sway: 0.25, opacity: 0.35 })
//   fireflies:  drift({ count: 50, box: [16, 1.6, 10], size: 0.05, fall: 0, sway: 1.2, colour: '#d9ff7a', blink: 1 })
// The object has an `opacity` you can change while the page runs.
export function drift({
  count = 500,
  box = [10, 5, 10],
  at = [0, 2.5, 0],
  size = 0.02,
  fall = 0.5,
  sway = 0.3,
  colour = '#ffffff',
  opacity = 1,
  blink = 0,
  seed = 4,
} = {}) {
  const R = rng(seed),
    g = new THREE.BufferGeometry(),
    u = {
      ...LIGHT,
      uBox: { value: new THREE.Vector3(...box) },
      uAt: { value: new THREE.Vector3(...at) },
      uMove: { value: new THREE.Vector4(size, fall, sway, blink) },
      uColour: { value: new THREE.Color(colour) },
      uOpacity: { value: opacity },
      uHigh: { value: 900 }, // height of the picture in pixels
    };
  g.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from({ length: count * 3 }, R), 3));
  const m = new THREE.Points(
    g,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: blink ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: u,
      vertexShader: `uniform float uTime, uHigh; uniform vec3 uBox, uAt; uniform vec4 uMove; varying float vA;
        void main() { vec3 s = position; float t = uTime, k = 6.2832 * fract(s.x * 17. + s.z * 31.);
          vec3 p = s * uBox; p.y -= t * uMove.y * (.7 + .6 * fract(s.x * 91.)); p += uMove.z * vec3(sin(t * .7 + k), .35 * sin(t * .9 + k * 2.), cos(t * .6 + k * 3.));
          p = (fract(p / uBox) - .5) * uBox + uAt; vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v;
          float px = uMove.x * projectionMatrix[1][1] * uHigh * .5 / max(-v.z, .05); gl_PointSize = max(px, 1.6);
          vec3 e = abs(p - uAt) / uBox * 2.; float edge = 1. - smoothstep(.86, 1., max(e.x, max(e.y, e.z)));
          vA = edge * min(1., px * px / 2.6) * mix(1., pow(.5 + .5 * sin(t * (.9 + fract(k)) + k * 5.), 5.), uMove.w); }`,
      fragmentShader: `uniform vec3 uColour; uniform float uOpacity; varying float vA;
        void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(uColour, uOpacity * vA * smoothstep(1., .15, d)); }`,
    }),
  );
  m.frustumCulled = false;
  m.renderOrder = 6;
  m.onBeforeRender = (r) => (u.uHigh.value = r.getRenderTarget()?.height || r.domElement.height);
  Object.defineProperty(m, 'opacity', {
    get: () => u.uOpacity.value,
    set: (v) => ((u.uOpacity.value = v), (m.visible = v > 0.002)),
  });
  m.opacity = opacity;
  return m;
}
