// director.js - where the camera stands, how it walks from stop to stop, and how far the visitor may turn it.
//
// A stop:   { at:[x,y,z], look:[x,y,z], fov, tall:{ at, look, fov }, orbit:true|false, turn:[left-right, up-down] in radians }
//           shift:[right, up] moves the whole picture (1 = half the window), to make room for words
//           orbit: true  = dragging walks around the thing you look at (a product, a building)
//           orbit: false = dragging turns your head (inside a room)
//           spin: 0.12 = an orbit that slowly turns by itself (radians per second) until the visitor takes over
// A path:   ['outside', 'room', [[x,y,z], ...]] = points to pass on the way. It is used in both directions.
//           Without a direct path the shortest chain of paths is taken, so nobody ever flies through a wall.
//
// go('room') walks there. film(names, 1.5) is for pages where scrolling moves the camera: half way between stop 1 and stop 2.
import * as THREE from 'three';
import { clamp, lerp, smooth } from './kit.js';

const V = (a) => new THREE.Vector3(...a),
  UP = new THREE.Vector3(0, 1, 0);
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  soft = (t) => t * t * (3 - 2 * t);
const REST = 0.03; // film(): this close to a stop (in stops) the camera stands still
const facing = (at, look) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(at, look, UP));

export class Director {
  constructor(stops, paths) {
    this.stops = stops;
    this.paths = paths;
    this.aspect = 1.6;
    this.still = false; // true for visitors who asked for less motion
    this.time = this.rested = 0;
    this.yaw = this.pitch = this.vy = this.vp = 0;
    this.pose = { p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 45, shift: [0, 0] };
    this.shown = { p: new THREE.Vector3(), q: new THREE.Quaternion() };
    this.move = null;
  }
  // the view of a stop for the present window: phones use `tall`, narrow windows get a wider lens
  view(name) {
    const s = this.stops[name],
      t = this.aspect < 0.85 && s.tall ? { ...s, ...s.tall } : s;
    const fov =
      t === s && this.aspect < 1.5
        ? Math.min(78, (2 * Math.atan(Math.tan((s.fov * Math.PI) / 360) * Math.min(1.6, 1.6 / this.aspect)) * 180) / Math.PI)
        : t.fov;
    const p = V(t.at),
      l = V(t.look);
    return { p, l, q: facing(p, l), fov, shift: (t === s ? (this.aspect < 0.85 ? null : s.shift) : s.tall.shift) || [0, 0] };
  }
  jump(name) {
    const g = this.view(name);
    this.at = name;
    this.pose = { p: g.p, q: g.q, fov: g.fov, shift: [...g.shift] };
    this.yaw = this.pitch = this.vy = this.vp = this.rested = 0;
    this.move = null;
    if (this.reel) this.reel.now = this.reel.goal = Math.max(0, this.reel.names.indexOf(name));
    this.settle();
  }
  // shortest chain of paths between two stops, as points to pass
  route(from, to) {
    const queue = [[from, []]],
      seen = new Set([from]);
    while (queue.length) {
      const [name, points] = queue.shift();
      if (name === to) return points;
      for (const [a, b, via] of this.paths) {
        const next = a === name ? b : b === name ? a : null;
        if (!next || seen.has(next)) continue;
        seen.add(next);
        const pts = a === name ? via : [...via].reverse();
        queue.push([next, [...points, ...pts, ...(next === to ? [] : [this.stops[next].pass || this.view(next).p.toArray()])]]);
      }
    }
    return [];
  }
  go(name) {
    if (this.move ? this.move.to === name : this.at === name) return;
    if (this.still) return this.jump(name);
    const start = { p: this.shown.p.clone(), q: this.shown.q.clone(), fov: this.pose.fov, shift: [...this.pose.shift] };
    this.move = this.leg(this.at, name, start);
    this.at = name;
    this.yaw = this.pitch = this.vy = this.vp = 0;
  }
  // one walk, prepared: the line, the time it takes, and where the eyes look on the way
  leg(from, name, start) {
    const g = this.view(name),
      pts = [start.p, ...this.route(from, name).map(V), g.p].filter((p, i, a) => !i || p.distanceTo(a[i - 1]) > 0.05);
    if (pts.length < 2) pts.push(g.p.clone().addScalar(1e-3));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5);
    curve.arcLengthDivisions = 400;
    curve.updateArcLengths();
    const len = curve.getLength(),
      m = { from, to: name, curve, len, start, goal: g, t: 0, secs: clamp(1.6 + Math.sqrt(len) * 0.95, 1.8, 7) };
    if (len > 3.2) {
      // on a real walk, look where you are going; the more the head turns, the longer it takes
      m.look = this.gaze(m);
      let turn = 0;
      for (let i = 1; i < m.look.length; i++) turn += Math.abs(m.look[i][0] - m.look[i - 1][0]);
      m.secs = Math.min(9, m.secs + turn * 0.35);
    }
    return m;
  }
  // puts the camera at the share t (0..1) of a walk
  along(m, t) {
    const P = this.pose;
    m.curve.getPointAt(ease(t), P.p);
    if (m.look) {
      const x = t * (m.look.length - 1),
        i = Math.min(m.look.length - 2, Math.floor(x)),
        a = m.look[i],
        b = m.look[i + 1];
      P.q.setFromEuler(new THREE.Euler(lerp(a[1], b[1], x - i), lerp(a[0], b[0], x - i), 0, 'YXZ'));
    } else P.q.copy(m.start.q).slerp(m.goal.q, soft(t));
    P.fov = lerp(m.start.fov, m.goal.fov, soft(t));
    P.shift = m.start.shift.map((v, i) => lerp(v, m.goal.shift[i], soft(t)));
  }
  // Scrolling moves the camera. names: the stops in order. p: 0 = the first, 1 = the second, 1.5 = half way to the third.
  // The camera follows softly, so the jerks of a mouse wheel do not reach it.
  film(names, p) {
    if (this.reel?.aspect !== this.aspect)
      this.reel = { names, aspect: this.aspect, legs: [], now: this.reel?.now ?? p, soften: 0 };
    this.reel.goal = clamp(p, 0, names.length - 1);
  }
  // the stop whose words belong on the page now, or null on the way
  get near() {
    const r = this.reel;
    if (!r) return this.move ? null : this.at;
    const stop = Math.round(r.now);
    return Math.abs(r.now - stop) < 0.2 && Math.abs(r.goal - stop) < 0.5 ? r.names[stop] : null;
  }
  // true when the camera has arrived where it was sent
  get resting() {
    return !this.move && (!this.reel || Math.abs(this.reel.goal - this.reel.now) < REST);
  }
  wind(dt) {
    const r = this.reel,
      quick = 0.55 * (this.move?.secs ?? 3); // never faster than this many seconds for one walk, however wildly someone scrolls
    r.now = this.still
      ? Math.round(r.goal)
      : r.now + clamp((r.goal - r.now) * (1 - Math.exp(-dt * 5.5)), -dt / quick, dt / quick);
    if (Math.abs(r.goal - r.now) < 1e-4) r.now = r.goal;
    const stop = Math.round(r.now);
    if (Math.abs(r.now - stop) < REST) {
      // resting at a stop: from here the visitor may look around
      if (this.move || this.at !== r.names[stop]) {
        const { p, q, fov, shift } = this.view(r.names[stop]);
        Object.assign(this, { at: r.names[stop], move: null, pose: { p, q, fov, shift: [...shift] }, rested: 0 });
        this.yaw = this.pitch = this.vy = this.vp = 0;
      }
      return;
    }
    const k = Math.min(r.names.length - 2, Math.floor(r.now)),
      v = this.view(r.names[k]),
      m = (r.legs[k] ??= this.leg(r.names[k], r.names[k + 1], { p: v.p, q: v.q, fov: v.fov, shift: v.shift }));
    if (!this.move) Object.assign(r, { soften: 1, p: this.shown.p.clone(), q: this.shown.q.clone() }); // leave from where the visitor looks now
    m.t = clamp((r.now - k - REST) / (1 - 2 * REST), 0, 1);
    this.move = m;
    this.at = r.names[stop];
    this.along(m, m.t);
    r.soften *= Math.exp(-dt * 5);
  }
  // direction of the eyes along the way: out of the old view, along the path, into the new view, then smoothed over time
  gaze(m) {
    const N = 160,
      near = (a, b) => a + Math.round((b - a) / 6.283185307) * 6.283185307,
      angles = (q) => {
        const f = new THREE.Vector3(0, 0, -1).applyQuaternion(q);
        return [Math.atan2(-f.x, -f.z), Math.asin(clamp(f.y, -1, 1))];
      };
    const [y0, p0] = angles(m.start.q),
      [y1, p1] = angles(m.goal.q),
      way = [];
    let last = null;
    for (let i = 0; i <= N; i++) {
      const e = ease(i / N),
        a = m.curve.getPointAt(e),
        d = m.curve.getPointAt(Math.min(1, e + 2.4 / m.len)).sub(a);
      if (d.lengthSq() < 0.05) {
        way.push(way[i - 1] || [near(y1, y0), 0]);
        continue;
      }
      let y = Math.atan2(-d.x, -d.z);
      if (last !== null) y = near(y, last);
      last = y;
      way.push([y, Math.atan2(d.y * 0.5, Math.hypot(d.x, d.z))]);
    }
    const a0 = near(y0, way[0][0]),
      a1 = near(y1, way[N][0]),
      first = Math.min(0.42, 3.5 / m.len + 0.06),
      final = 1 - Math.min(0.55, 4.2 / m.len + 0.06);
    const raw = way.map(([y, p], i) => {
      const e = ease(i / N),
        a = smooth(0, first, e),
        b = smooth(final, 1, e);
      return [lerp(lerp(a0, y, a), a1, b), lerp(lerp(p0, p, a), p1, b)];
    });
    const s = Math.max(2, (0.42 / m.secs) * N),
      R = Math.ceil(s * 2.5),
      w = Array.from({ length: 2 * R + 1 }, (_, j) => Math.exp(-(((j - R) / s) ** 2) / 2)),
      sum = w.reduce((a, b) => a + b);
    const out = raw.map((_, i) => {
      let y = 0,
        p = 0;
      for (let j = -R; j <= R; j++) {
        const q = raw[clamp(i + j, 0, N)],
          k = w[j + R] / sum;
        y += q[0] * k;
        p += q[1] * k;
      }
      return [y, p];
    });
    const A = raw[0].map((v, c) => v - out[0][c]),
      B = raw[N].map((v, c) => v - out[N][c]); // start and end exactly where they should
    return out.map((q, i) => q.map((v, c) => v + A[c] * (1 - smooth(0, 0.22, i / N)) + B[c] * smooth(0.78, 1, i / N)));
  }
  // the visitor drags: dx, dy in pixels
  drag(dx, dy) {
    const k = this.stops[this.at].orbit ? -0.0042 : 0.0036;
    this.vy = dx * k;
    this.vp = dy * k * (this.stops[this.at].orbit ? -0.7 : 1);
    this.yaw += this.vy;
    this.pitch += this.vp;
    this.rested = 0;
  }
  // returns the finished move in the moment the camera arrives, otherwise null
  update(dt) {
    this.time += dt;
    let done = null;
    if (this.reel) this.wind(dt);
    else if (this.move) {
      const m = this.move;
      m.t = Math.min(1, m.t + dt / m.secs);
      this.along(m, m.t);
      if (m.t >= 1) {
        done = m;
        this.move = null;
        this.rested = 0;
      }
    }
    if (!this.move && !done) {
      this.rested += dt;
      const { turn: [ty, tp] = [0.5, 0.15], spin = 0 } = this.stops[this.at],
        f = Math.exp(-dt * 4.5);
      if (spin && !this.still) this.yaw += spin * dt * smooth(1.5, 4, this.rested);
      this.yaw = clamp(this.yaw + this.vy * dt * 14, -ty, ty);
      this.pitch = clamp(this.pitch + this.vp * dt * 14, -tp, tp);
      this.vy *= f;
      this.vp *= f;
    }
    this.settle();
    return done;
  }
  // add the visitor's own turn and a slow drift, so that a resting picture still feels alive
  settle() {
    const P = this.pose,
      S = this.shown,
      drift = this.still || this.move ? 0 : smooth(1, 7, this.rested);
    S.p.copy(P.p);
    S.q.copy(P.q);
    if (this.move) {
      const r = this.reel;
      if (r && r.soften > 0.001) {
        S.p.lerp(r.p, r.soften);
        S.q.slerp(r.q, r.soften);
      }
      return;
    }
    const s = this.stops[this.at],
      g = this.view(this.at);
    if (s.orbit) {
      const d = new THREE.Vector3().subVectors(P.p, g.l),
        flat = Math.hypot(d.x, d.z),
        len = d.length(),
        tilt = clamp(Math.atan2(d.y, flat) + this.pitch, s.low ?? 0.04, s.high ?? 1.1),
        turn = Math.atan2(d.x, d.z) + this.yaw + Math.sin(this.rested * 0.16) * 0.055 * drift;
      S.p
        .set(Math.sin(turn) * Math.cos(tilt), Math.sin(tilt), Math.cos(turn) * Math.cos(tilt))
        .multiplyScalar(len)
        .add(g.l);
      S.q.copy(facing(S.p, g.l));
    } else {
      const e = new THREE.Euler().setFromQuaternion(P.q, 'YXZ');
      e.y += this.yaw + Math.sin(this.rested * 0.17) * 0.03 * drift;
      e.x = clamp(e.x + this.pitch + Math.sin(this.rested * 0.23) * 0.01 * drift, -1.1, 1.0);
      S.q.setFromEuler(e);
    }
  }
  apply(camera) {
    camera.position.copy(this.shown.p);
    camera.quaternion.copy(this.shown.q);
    camera.fov = this.pose.fov;
    camera.aspect = this.aspect;
    camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = -this.pose.shift[0];
    camera.projectionMatrix.elements[9] = -this.pose.shift[1];
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    camera.updateMatrixWorld();
  }
}
