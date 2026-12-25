// garden.js - everything around the building: evening sky, hills, lawn, grass, trees and the still pool.
// None of this is baked. It is far away or dark, so a little shader code is enough.
import * as THREE from 'three';
import { Kit, rng, TAU, lerp, smooth } from '../engine/kit.js';
import { LIGHT, NOISE, meshes } from '../engine/light.js';
import { tree, POOL } from './pavilion.js';

export const WEST = new THREE.Vector3(0.82, 0.1, -0.56).normalize(); // where the sun went down. Keep it equal to SKIES[2].to in stage.js
export const SKY = { uNight: { value: 0 } }; // 0 = dusk, 1 = night

const AIR = /* glsl */ `${NOISE}
uniform float uNight, uTime; uniform vec3 uLamps, uSky, uGlow;
const vec3 WEST = vec3(${WEST.toArray()
  .map((v) => v.toFixed(5))
  .join(',')});
vec3 heaven(vec3 d) {
  float y = max(d.y, 0.), w = max(dot(normalize(d.xz + 1e-5), normalize(WEST.xz)), 0.);
  vec3 c = mix(vec3(.46, .29, .27), vec3(.120, .150, .270), smoothstep(0., .24, y)); c = mix(c, vec3(.026, .050, .125), smoothstep(.10, .80, y));
  c += vec3(1.75, .66, .20) * pow(w, 4.) * exp(-y * 8.5) + vec3(.55, .16, .10) * pow(w, 1.6) * exp(-y * 4.2) * .5;
  float a = atan(d.z, d.x), s = fbm(vec2(a * 3.2, y * 21.)) * .7 + fbm(vec2(a * 9., y * 60.)) * .3, k = smoothstep(.50, .74, s) * smoothstep(.015, .10, y) * (1. - smoothstep(.28, .60, y));
  c = mix(c, c * .62 + vec3(1.15, .42, .24) * (pow(w, 2.) * .55 + .03) * exp(-y * 3.), k * .75);
  vec3 n = mix(vec3(.030, .042, .078), vec3(.0045, .0085, .022), smoothstep(0., .55, y)) + vec3(.11, .055, .035) * pow(w, 5.) * exp(-y * 10.);
  return mix(c, n * (1. - .25 * k), uNight);
}
// light that falls out of the glass walls onto the garden
float spill(vec3 p) { vec2 q = max(vec2(abs(p.x) - 6.2, abs(p.z - .1) - 4.2), 0.); float d = length(q), open = max(smoothstep(-2., 5., p.x), smoothstep(-1., 4., p.z)); return (.10 + .90 * open) * exp(-d * .38) * exp(-max(p.y - 3., 0.) * .5); }
vec3 veil(vec3 c, vec3 p) { vec3 v = p - cameraPosition; float d = length(v); v.y = max(v.y, 0.); return mix(c, heaven(normalize(v + vec3(0., d * .012, 0.))) * .52, 1. - exp(-d * .0030)); }
`;
const VS =
  'varying vec3 vP, vN;\nvoid main(){ vec4 p = vec4(position, 1.);\n#ifdef USE_INSTANCING\np = instanceMatrix * p;\n#endif\np = modelMatrix * p; vP = p.xyz; vN = normalize(normal); gl_Position = projectionMatrix * viewMatrix * p; }';
const shader = (fs, o = {}) =>
  new THREE.ShaderMaterial({
    uniforms: { ...LIGHT, ...SKY, ...(o.uniforms || {}) },
    vertexShader: o.vs || VS,
    fragmentShader: `varying vec3 vP, vN;\n${o.head || ''}\n${AIR}\nvoid main(){ ${fs} }`,
    side: o.side ?? THREE.FrontSide,
    depthWrite: o.depthWrite ?? true,
  });

export class Garden {
  constructor(q) {
    this.group = new THREE.Group();
    // sky, with stars that come out at night
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(900, 48, 32),
      shader(
        `vec3 d = normalize(vP - cameraPosition); vec3 c = heaven(d);
      vec2 g = vec2(atan(d.z, d.x) * 60. / 3.14159 * 2., asin(clamp(d.y, -1., 1.)) * 80.), i = floor(g); float h = hash(i); vec2 o = vec2(hash(i + 3.1), hash(i + 7.7)) * .6 + .2; float s = smoothstep(.10, .0, length(fract(g) - o)) * step(.93, h);
      c += s * vec3(.9, .95, 1.1) * (.25 + .75 * hash(i + 1.7)) * uNight * smoothstep(.03, .25, d.y) * (.75 + .25 * sin(uTime * 2. + h * 90.)); gl_FragColor = vec4(c, 1.);`,
        { side: THREE.BackSide, depthWrite: false },
      ),
    );
    this.dome.renderOrder = -10;
    this.dome.frustumCulled = false;
    this.group.add(this.dome);
    // three rows of hills, each paler and further away
    [
      [190, 15, 3, 0.1],
      [330, 38, 11, 0.42],
      [600, 88, 23, 0.7],
    ].forEach(([r, h, seed, pale]) =>
      this.group.add(
        new THREE.Mesh(
          ridge(r, h, seed),
          shader(
            `vec3 d = normalize(vP - cameraPosition); vec3 far = heaven(normalize(vec3(d.x, .02, d.z))); vec3 c = mix(vec3(.012, .017, .020) + uSky * .02, far * .55, ${pale.toFixed(2)}); c = mix(c, far * .62, smoothstep(${(h * 0.55).toFixed(1)}, 0., vP.y) * .55); gl_FragColor = vec4(c, 1.);`,
            { side: THREE.DoubleSide },
          ),
        ),
      ),
    );
    // lawn
    const lawn = new THREE.Mesh(
      new THREE.CircleGeometry(260, 64).rotateX(-Math.PI / 2),
      shader(
        `float n = fbm(vP.xz * .55) * .6 + fbm(vP.xz * 4.3) * .4; vec3 a = mix(vec3(.026, .036, .017), vec3(.070, .078, .036), n); vec3 c = a * (uSky * 1.7 + uGlow * .35) + a * uLamps * spill(vP) * 5.5; gl_FragColor = vec4(veil(c, vP), 1.);`,
      ),
    );
    this.group.add(lawn);
    this.grass = grass(q.grass);
    this.group.add(this.grass);
    // trees: the same recipe as the little olive tree indoors, five metres tall
    const k = new Kit(5),
      spots = [
        [-10.6, -3.6, 5.6, 3],
        [-12.8, 1.4, 4.4, 8],
        [8.9, -8.2, 6.0, 12],
        [13.6, -3.8, 5.0, 17],
        [-7.6, -9.5, 6.4, 23],
      ];
    for (const [x, z, h, seed] of spots)
      tree(k, x, -0.05, z, { h, r: 0.1, seed, leaves: q.leaves, leaf: 0.3, crown: 0.6, stems: 1, bark: 'bark', leafMat: 'leaf' });
    const lit = `float up = vN.y * .5 + .5; vec3 V = normalize(vP - cameraPosition); float back = pow(max(dot(V, WEST), 0.), 3.); float s = spill(vP) * (.35 + .65 * max(-dot(normalize(vN), normalize(vec3(vP.x, 0., vP.z))), 0.));`;
    this.group.add(
      meshes(
        k.build(),
        {
          bark: shader(
            `${lit} vec3 a = vec3(.060, .048, .038); gl_FragColor = vec4(veil(a * (uSky * up * 1.6 + uGlow * back * .5 + uLamps * s * 6.), vP), 1.);`,
          ),
          leaf: shader(
            `${lit} vec3 a = mix(vec3(.040, .052, .026), vec3(.075, .080, .040), hash(floor(vP.xz * 9.))); gl_FragColor = vec4(veil(a * (uSky * (.5 + up) + uGlow * back * 1.4 + uLamps * s * 5.), vP), 1.);`,
            { side: THREE.DoubleSide },
          ),
        },
        'trees',
      ),
    );
    this.pool = new Pool(q.pool);
    this.group.add(this.pool.mesh);
  }
}

function ridge(r, h, seed) {
  // one ring of hills as a strip that stands on the ground
  const n = 360,
    R = rng(seed),
    wave = Array.from({ length: 9 }, (_, i) => [2 + i * 3 + Math.floor(R() * 3), R() * TAU, 1 / (1 + i * 0.75)]),
    p = [],
    idx = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * TAU;
    let y = 0;
    for (const [f, o, k] of wave) y += Math.sin(a * f + o) * k;
    y = h * Math.max(0.12, 0.52 + y * 0.17);
    const x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    p.push(x, -4, z, x, y, z);
    if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute(
      p.map((_, i) => (i % 3 === 1 ? 1 : 0)),
      3,
    ),
  );
  g.setIndex(idx);
  return g;
}

function grass(count) {
  // tufts of seven blades, thickest beside the walls and the pool
  const R = rng(9),
    p = [],
    n = [],
    idx = [];
  for (let b = 0; b < 7; b++) {
    const a = R() * TAU,
      lean = 0.1 + 0.22 * R(),
      h = 0.5 + 0.5 * R(),
      w = 0.011,
      x = (R() - 0.5) * 0.12,
      z = (R() - 0.5) * 0.12,
      dx = Math.cos(a),
      dz = Math.sin(a),
      o = p.length / 3;
    for (let i = 0; i <= 3; i++) {
      const t = i / 3,
        q = lean * t * t,
        W = w * (1 - t * 0.92);
      p.push(x + dx * q - dz * W, h * t, z + dz * q + dx * W, x + dx * q + dz * W, h * t, z + dz * q - dx * W);
      n.push(dx * 0.4, 0.8, dz * 0.4, dx * 0.4, 0.8, dz * 0.4);
      if (i < 3) idx.push(o + i * 2, o + i * 2 + 1, o + i * 2 + 2, o + i * 2 + 1, o + i * 2 + 3, o + i * 2 + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
  g.setIndex(idx);
  const vs =
    'varying vec3 vP, vN; varying float vH; uniform float uTime;\nvoid main(){ vec4 p = instanceMatrix * vec4(position, 1.); vH = position.y; float w = sin(uTime * 1.3 + p.x * .7 + p.z * .9) * .5 + sin(uTime * 2.1 + p.x * 1.9) * .25; p.xz += w * .05 * position.y * position.y; vP = p.xyz; vN = normalize(normal); gl_Position = projectionMatrix * viewMatrix * p; }';
  const m = new THREE.InstancedMesh(
    g,
    shader(
      'vec3 a = mix(vec3(.020, .026, .012), mix(vec3(.105, .100, .050), vec3(.070, .085, .036), hash(floor(vP.xz * 2.))), vH); vec3 V = normalize(vP - cameraPosition); vec3 c = a * (uSky * 1.7 + uGlow * (.25 + 1.6 * pow(max(dot(V, WEST), 0.), 3.)) + uLamps * spill(vP) * 5.); gl_FragColor = vec4(veil(c, vP), 1.);',
      { vs, head: 'varying float vH;', side: THREE.DoubleSide },
    ),
    count,
  );
  const o = new THREE.Object3D();
  let i = 0,
    guard = 0;
  const free = (x, z) =>
    !(Math.abs(x) < 8.15 && z > -5.15 && z < 4.8) && !(x > POOL.x0 - 0.65 && x < POOL.x1 + 0.65 && z > 4.0 && z < POOL.z1 + 0.65);
  while (i < count && guard++ < count * 30) {
    let x, z;
    const u = R();
    if (u < 0.34) {
      x = (R() < 0.5 ? -1 : 1) * (8.2 + Math.pow(R(), 2) * 1.6);
      z = lerp(-5, 4, R());
    } else if (u < 0.44) {
      x = lerp(-9, 9, R());
      z = -5.2 - Math.pow(R(), 2) * 2;
    } else if (u < 0.74) {
      x = (R() < 0.5 ? -1 : 1) * (14.7 + Math.pow(R(), 2) * 2.2);
      z = lerp(4, 18, R());
    } else {
      const a = R() * TAU,
        d = 9 + Math.pow(R(), 0.7) * 34;
      x = Math.cos(a) * d;
      z = Math.sin(a) * d - 4;
    }
    if (!free(x, z)) continue;
    const s = (u < 0.74 ? 0.75 : 0.42) * (0.6 + 0.8 * R());
    o.position.set(x, -0.02, z);
    o.rotation.y = R() * TAU;
    o.scale.set(s * 1.1, s, s * 1.1);
    o.updateMatrix();
    m.setMatrixAt(i++, o.matrix);
  }
  m.count = i;
  m.frustumCulled = false;
  return m;
}

// ---- still water: the scene is drawn once more from below the surface, and the picture is laid on the water with small ripples
class Pool {
  constructor(share) {
    this.share = share; // size of the mirror picture compared with the screen; 0 = only the sky is mirrored
    this.target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 0 });
    this.cam = new THREE.PerspectiveCamera();
    this.u = {
      tMirror: { value: this.target.texture },
      uMirror: { value: new THREE.Matrix4() },
      uReal: { value: share ? 1 : 0 },
    };
    const g = new THREE.PlaneGeometry(POOL.x1 - POOL.x0, POOL.z1 - POOL.z0).rotateX(-Math.PI / 2);
    this.mesh = new THREE.Mesh(
      g,
      shader(
        `vec2 p = vP.xz; float d = distance(vP, cameraPosition), t = uTime * .22;
      vec2 n = vec2(noise(p * 2.6 + vec2(t, -t * .7)) - noise(p * 2.6 + vec2(4.3 - t, t)), noise(p * 2.9 + vec2(-t, t * .8) + 9.) - noise(p * 2.9 + vec2(t * .6, 2.7 - t) + 9.)) * .0055 + vec2(noise(p * 11. + t * 3.) - .5, noise(p * 11. - t * 3. + 5.) - .5) * .0045;
      vec3 N = normalize(vec3(n.x, 1., n.y)), V = normalize(cameraPosition - vP); float c = max(dot(N, V), 0.), F = mix(.04, 1., pow(1. - c, 3.6)); vec3 r = reflect(-V, N); r.y = abs(r.y);
      vec4 q = uMirror * vec4(vP, 1.); vec2 uv = q.xy / q.w + n * vec2(1.0, 4.0); vec3 m = uReal > .5 ? texture2D(tMirror, clamp(uv, .002, .998)).rgb : heaven(r);
      vec3 deep = vec3(.006, .013, .016) * (uSky * 3. + .2) + vec3(.018, .016, .011) * uLamps * spill(vP) * 1.4; gl_FragColor = vec4(mix(deep, m, F), 1.);`,
        { uniforms: this.u, head: 'uniform sampler2D tMirror; uniform mat4 uMirror; uniform float uReal;' },
      ),
    );
    this.mesh.position.set((POOL.x0 + POOL.x1) / 2, POOL.y, (POOL.z0 + POOL.z1) / 2);
    this.box = new THREE.Box3(
      new THREE.Vector3(POOL.x0, POOL.y - 0.1, POOL.z0),
      new THREE.Vector3(POOL.x1, POOL.y + 0.1, POOL.z1),
    );
  }
  size(w, h) {
    this.target.setSize(Math.max(4, Math.round(w * this.share)), Math.max(4, Math.round(h * this.share)));
  }
  draw(renderer, scene, camera, hide = []) {
    if (!this.share || camera.position.y < POOL.y) return false;
    const seen = new THREE.Frustum()
      .setFromProjectionMatrix(new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse))
      .intersectsBox(this.box);
    if (!seen) return false;
    // the camera's twin below the water, looking up
    const c = this.cam,
      y = POOL.y,
      look = new THREE.Vector3(0, 0, -1).applyQuaternion(camera.quaternion).add(camera.position),
      up = new THREE.Vector3(0, 1, 0).applyQuaternion(camera.quaternion);
    c.position.set(camera.position.x, 2 * y - camera.position.y, camera.position.z);
    c.up.set(up.x, -up.y, up.z);
    c.lookAt(look.x, 2 * y - look.y, look.z);
    c.near = camera.near;
    c.far = camera.far;
    c.updateMatrixWorld();
    c.projectionMatrix.copy(camera.projectionMatrix);
    c.projectionMatrix.elements[8] *= -1; // the twin sees left and right swapped
    this.u.uMirror.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(c.projectionMatrix)
      .multiply(c.matrixWorldInverse);
    // cut away everything under the water: tilt the near plane of the twin camera onto the surface
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -y - 0.002).applyMatrix4(c.matrixWorldInverse),
      q = new THREE.Vector4(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant),
      e = c.projectionMatrix.elements,
      s = new THREE.Vector4((Math.sign(q.x) + e[8]) / e[0], (Math.sign(q.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
    q.multiplyScalar(2 / q.dot(s));
    e[2] = q.x;
    e[6] = q.y;
    e[10] = q.z + 1;
    e[14] = q.w;
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
    const was = [this.mesh, ...hide].map((o) => [o, o.visible]);
    was.forEach(([o]) => (o.visible = false));
    const t = renderer.getRenderTarget();
    renderer.setRenderTarget(this.target);
    renderer.clear();
    renderer.render(scene, c);
    renderer.setRenderTarget(t);
    was.forEach(([o, v]) => (o.visible = v));
    return true;
  }
}
export { smooth };
