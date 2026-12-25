// director.js - where the camera stands, how it walks from room to room, and what the visitor may do with it.
// All poses live in the frame of the train. The line is a perfect circle, so the whole train is one rigid thing that turns with it.
import * as THREE from 'three';
import { R } from './outside.js';
import { FLOOR } from './train.js';
import { OFFSETS, place } from './consist.js';
import { clamp, lerp, smooth } from './kit.js';
const V = (x, y, z) => new THREE.Vector3(x, y, z),
  UP = V(0, 1, 0),
  EU = new THREE.Euler(),
  ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  easeS = (t) => t * t * (3 - 2 * t);
const lookQ = (p, t, up = UP) => new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(p, t, up));
export const DOOR_X = [5.86, -0.04, -5.94];
export class Director {
  constructor() {
    this.cars = OFFSETS.cars.map((u) => {
      const o = place(new THREE.Object3D(), u);
      o.updateMatrix();
      return o.matrix.clone();
    });
    this.yaw = this.pitch = this.vy = this.vp = 0;
    this.move = null;
    this.t = 0;
    this.pose = { p: V(0, 0, 0), q: new THREE.Quaternion(), fov: 45 };
    this.build();
  }
  car(i, x, y, z) {
    return V(x, y + FLOOR, z).applyMatrix4(this.cars[i]);
  } // inside a carriage: forward, up, right
  out(u, side, h) {
    const a = u / R,
      r = R + side;
    return V(r * Math.cos(a), h, -r * Math.sin(a));
  } // along the line, outward, up
  build() {
    const C = (...a) => this.car(...a),
      O = (...a) => this.out(...a),
      H = 1.5;
    // aisle points used while walking through the train, front to back
    this.walk = {
      dining: [C(3, 6.6, H, 0), C(3, 2, H, 0), C(3, -4, H, 0), C(3, -8.4, H, 0), C(3, -10.6, H, 0)],
      hall0: [C(4, 10.6, H, 0), C(4, 9.75, H, -0.45), C(4, 8.7, H, -1.02)],
      hall: (x) => C(4, x, H, -1.02),
      along: (a, b) => {
        const n = Math.max(1, Math.round(Math.abs(b - a) / 1.9));
        return Array.from({ length: n + 1 }, (_, i) => C(4, lerp(a, b, i / n), H, -1.02));
      },
      door: (i) => C(4, DOOR_X[i], H, -0.58),
      room: (i) => C(4, DOOR_X[i] - 0.06, H, -0.12),
      hall1: [C(4, -8.5, H, -1.02), C(4, -9.7, H, -0.45), C(4, -10.6, H, 0)],
      lounge: [C(5, 10.5, H, 0), C(5, 7.6, H, -0.12), C(5, 5.35, H, 0), C(5, 2.6, H, 0.0)],
      tail: [C(5, -8.2, H, 0), C(5, -10.4, H + 0.1, 0), O(-158, -1.2, 3.6)],
    };
    const cabin = (i, name) => {
      const dx = -5.9 * i;
      return {
        room: 1,
        zone: 'cabin',
        cab: i,
        name,
        p: C(4, 5.32 + dx, 1.46, -0.27),
        t: C(4, 8.35 + dx, 0.74, 0.83),
        fov: 58,
        tall: [C(4, 4.7 + dx, 1.5, -0.1), C(4, 8.35 + dx, 0.85, 0.6), 66],
      };
    };
    this.stops = {
      engine: {
        zone: 'out',
        p: O(13.8, -8.2, 2.4),
        t: O(-3, -2.5, 3.5),
        fov: 43,
        tall: [O(15.5, -6.6, 2.4), O(-1, -0.4, 3.4), 56],
        swing: 0.6,
        focus: [-2, 17],
        mid: [O(16.5, -5.0, 2.6), O(-2.6, -2.2, 3.6), 47],
      },
      bridge: {
        zone: 'out',
        p: O(44, -26, 8),
        t: O(-74, -8, -7),
        fov: 44,
        tall: [O(34, -30, 12), O(-34, 0, -4), 62],
        swing: 0.5,
        focus: [-55, 88],
      },
      choose: {
        zone: 'top',
        p: O(-115.6, -28, 51),
        t: O(-116.4, 1.6, 0),
        fov: 41,
        tall: [O(-173, -6.5, 37), O(-124, 0.5, 0), 50],
        swing: 0.35,
        focus: [-116.5, 42],
        fit: 37,
      },
      dining: {
        room: 0,
        zone: 'dining',
        p: C(3, 7.0, 1.58, 0),
        t: C(3, -6, 0.98, 0),
        fov: 60,
        tall: [C(3, 7.0, 1.6, 0), C(3, -6, 1.02, 0), 74],
      },
      table: {
        room: 0,
        zone: 'dining',
        p: C(3, 1.12, 1.3, 0.02),
        t: C(3, 2.92, 0.74, 1.18),
        fov: 54,
        tall: [C(3, 1.0, 1.36, -0.08), C(3, 2.75, 0.78, 1.0), 66],
      },
      anaar: cabin(0, 'Anaar'),
      feroza: cabin(1, 'Feroza'),
      zafran: cabin(2, 'Zafran'),
      lounge: {
        room: 2,
        zone: 'lounge',
        p: C(5, 4.55, 1.5, 0),
        t: C(5, -9, 0.92, 0),
        fov: 60,
        tall: [C(5, 4.6, 1.52, 0), C(5, -9, 0.95, 0), 74],
      },
      balcony: {
        room: 2,
        zone: 'lounge',
        p: C(5, -5.15, 1.36, 0.02),
        t: C(5, -10.4, 1.12, 0),
        fov: 60,
        tall: [C(5, -4.6, 1.4, 0), C(5, -10.4, 1.15, 0), 72],
      },
      away: {
        zone: 'out',
        p: O(-168.5, -5.0, 4.2),
        t: O(-147, 0.1, 2.3),
        fov: 42,
        tall: [O(-180, -6, 6.4), O(-140, 0.8, 1.8), 56],
        swing: 0.6,
        focus: [-125, 46],
      },
    };
    this.order = ['engine', 'bridge', 'choose', 'dining', 'table', 'anaar', 'lounge', 'balcony', 'away'];
  }
  // which points to pass between two stops
  route(a, b) {
    const w = this.walk,
      S = this.stops,
      A = S[a],
      B = S[b],
      cab = (k) => S[k].cab,
      inside = (x) => x.room !== undefined;
    if (!A) return [];
    const idx = { dining: 0, cabin: 1, lounge: 2 },
      exitCab = (i) => [w.room(i), w.door(i)],
      hall = (a, b) => w.along(a + Math.sign(b - a) * 0.45, b - Math.sign(b - a) * 0.45),
      down = (s) =>
        s.zone === 'dining'
          ? [this.car(3, 6.9, 11, -3), this.car(3, 7.0, 4.2, -0.2)]
          : s.zone === 'cabin'
            ? [this.car(4, DOOR_X[s.cab] - 0.4, 11, -2.5), this.car(4, DOOR_X[s.cab] - 0.3, 4.0, 0.1)]
            : [this.car(5, s === S.balcony ? -4.6 : 4.5, 11, -3), this.car(5, s === S.balcony ? -4.9 : 4.5, 4.2, -0.2)];
    if (!inside(A) && inside(B)) return down(B);
    if (inside(A) && !inside(B)) return b === 'away' && A.zone === 'lounge' ? [...w.tail] : down(A).reverse();
    if (!inside(A)) {
      if (a === 'away' && b === 'engine') return [this.out(-120, -17, 9), this.out(-50, -15, 6)];
      if (a === 'engine' && b === 'away') return [this.out(-50, -15, 6), this.out(-120, -17, 9)];
      return [];
    }
    const ia = idx[A.zone],
      ib = idx[B.zone];
    if (ia === ib) {
      if (A.zone !== 'cabin') return [];
      const i = cab(a),
        j = cab(b);
      return i === j ? [] : [...exitCab(i), ...hall(DOOR_X[i], DOOR_X[j]), ...exitCab(j).reverse()];
    }
    const fwd = ia < ib,
      [f, s] = fwd ? [a, b] : [b, a],
      F = S[f],
      L = S[s],
      r = []; // build it front to back, reverse if needed
    const x0 = F.zone === 'dining' ? 9.0 : DOOR_X[F.cab],
      x1 = L.zone === 'cabin' ? DOOR_X[L.cab] : -8.7;
    if (F.zone === 'dining') r.push(...w.dining.slice(f === 'table' ? 2 : 1), ...w.hall0.slice(0, 2));
    else r.push(...exitCab(F.cab));
    r.push(...hall(x0, x1));
    if (L.zone === 'cabin') r.push(...exitCab(L.cab).reverse());
    else r.push(...w.hall1.slice(1), ...w.lounge.slice(0, s === 'balcony' ? 4 : 3));
    return fwd ? r : r.reverse();
  }
  target(name) {
    const s = this.stops[name],
      tall = this.aspect < 0.8 ? s.tall : this.aspect < 1.35 && s.mid,
      p = tall ? tall[0] : s.p,
      t = tall ? tall[1] : s.t;
    let fov = tall ? tall[2] : s.fov;
    if (!tall && this.aspect < 1.5)
      fov = Math.min(76, (2 * Math.atan(Math.tan((fov * Math.PI) / 360) * Math.min(1.5, 1.6 / this.aspect)) * 180) / Math.PI);
    let P = p;
    if (s.fit && !tall) {
      const d = p.distanceTo(t),
        k = s.fit / (Math.tan((fov * Math.PI) / 360) * this.aspect * d);
      if (k > 1) P = t.clone().addScaledVector(p.clone().sub(t), k);
    }
    return { p: P, t, q: lookQ(P, t), fov };
  }
  jump(name) {
    const g = this.target(name);
    this.at = name;
    this.pose = { p: g.p.clone(), q: g.q.clone(), fov: g.fov };
    this.yaw = this.pitch = 0;
    this.move = null;
  }
  go(name, o = {}) {
    if (this.move && this.move.to === name) return;
    const from = this.at,
      g = this.target(name),
      start = {
        p: this.shown ? this.shown.p.clone() : this.pose.p.clone(),
        q: this.shown ? this.shown.q.clone() : this.pose.q.clone(),
        fov: this.pose.fov,
      };
    let via = this.move ? [] : this.route(from, name); // when interrupted, go straight but stay inside the train
    if (this.move && this.stops[name].room !== undefined) via = this.move.rest ? this.join(start.p, name) : [];
    const pts = [start.p, ...via, g.p].filter((p, i, a) => !i || p.distanceTo(a[i - 1]) > 0.05);
    if (pts.length < 2) pts.push(g.p.clone().addScalar(1e-3));
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal', 0.5),
      len = curve.getLength();
    curve.arcLengthDivisions = 400;
    curve.updateArcLengths();
    const inside = this.stops[name].room !== undefined && this.stops[from]?.room !== undefined,
      m = (this.move = {
        from,
        to: name,
        curve,
        len,
        g,
        start,
        t: 0,
        dur: 1,
        inside,
        rest: true,
        along: (inside && len > 3.5) || (name === 'away' && this.stops[from]?.zone === 'lounge'),
        turn: this.stops[name].zone === 'cabin' ? 1.9 : 4.2,
        cab: this.stops[name].zone === 'cabin' || this.stops[from]?.zone === 'cabin',
        pace: (t) => (inside ? lerp(easeS(t), ease(t), 0.3) : ease(t)),
      });
    m.dur = o.dur ?? (inside ? clamp(1.4 + len / 4.6, 1.8, 9) : clamp(2.4 + Math.sqrt(len) * 0.3, 3, 7.5));
    if (m.along) {
      m.look = this.gaze(m, 0.42);
      if (!o.dur) {
        let tv = 0;
        for (let i = 1; i < m.look.length; i++) tv += Math.abs(m.look[i][0] - m.look[i - 1][0]);
        m.dur = Math.min(10, m.dur + tv * 0.32);
        m.look = this.gaze(m, 0.42);
      }
    }
    this.at = name;
    this.yaw0 = this.yaw;
    this.pitch0 = this.pitch;
    this.yaw = this.pitch = this.vy = this.vp = 0;
    this.onMove?.(from, name, this.move);
  }
  // where to look while walking: ahead along the path, eased out of the old view and into the new one, then smoothed over time
  gaze(m, sec) {
    const n = 180,
      dir = (q) => {
        const f = V(0, 0, -1).applyQuaternion(q);
        return [Math.atan2(-f.x, -f.z), Math.asin(clamp(f.y, -1, 1))];
      },
      near = (a, b) => a + Math.round((b - a) / 6.283185307) * 6.283185307,
      [ys, ps] = dir(m.start.q),
      [yg, pg] = dir(m.g.q),
      W = [];
    let py = null;
    for (let i = 0; i <= n; i++) {
      const e = m.pace(i / n),
        a = m.curve.getPointAt(e),
        d = m.curve.getPointAt(Math.min(1, e + (m.cab ? 1.35 : 2.6) / m.len)).sub(a);
      if (d.lengthSq() < 0.04) W.push(W[i - 1] || [near(yg, ys), 0]);
      else {
        let y = Math.atan2(-d.x, -d.z);
        if (py !== null) y = near(y, py);
        py = y;
        W.push([y, Math.atan2(d.y * 0.5, Math.hypot(d.x, d.z))]);
      }
    }
    const y0 = near(ys, W[0][0]),
      door = this.stops[m.to].zone === 'cabin' ? W.findIndex((_, i) => m.pace(i / n) >= 1 - 1.25 / m.len) : n,
      y1 = near(yg, W[door][0]),
      a1 = Math.min(0.34, 3.2 / m.len + 0.05),
      b0 = 1 - Math.min(0.42, m.turn / m.len + 0.04),
      raw = W.map(([y, p], i) => {
        const e = m.pace(i / n),
          a = smooth(0, a1, e),
          b = smooth(b0, 1, e);
        return [lerp(lerp(y0, y, a), y1, b), lerp(lerp(ps, p, a), pg, b)];
      });
    const sg = Math.max(1, (sec / m.dur) * n),
      R = Math.ceil(sg * 2.6),
      k = Array.from({ length: 2 * R + 1 }, (_, j) => Math.exp(-(((j - R) / sg) ** 2) / 2)),
      sum = k.reduce((a, b) => a + b),
      out = raw.map((_, i) => {
        let y = 0,
          p = 0;
        for (let j = -R; j <= R; j++) {
          const q = raw[clamp(i + j, 0, n)],
            w = k[j + R] / sum;
          y += q[0] * w;
          p += q[1] * w;
        }
        return [y, p];
      });
    const A = raw[0].map((v, c) => v - out[0][c]),
      B = raw[n].map((v, c) => v - out[n][c]);
    return out.map((q, i) => q.map((v, c) => v + A[c] * (1 - smooth(0, 0.22, i / n)) + B[c] * smooth(0.78, 1, i / n)));
  }
  drag(dx, dy) {
    const s = this.stops[this.at],
      k = s.room !== undefined ? 0.0042 : -0.003;
    this.vy = dx * k;
    this.vp = dy * k;
    this.yaw += this.vy;
    this.pitch += this.vp;
    this.touched = this.t;
  }
  update(dt, still) {
    this.t += dt;
    const s = this.stops[this.at],
      P = this.pose;
    let done = null;
    if (this.move) {
      const m = this.move;
      m.t = Math.min(1, m.t + dt / m.dur);
      m.curve.getPointAt(m.pace(m.t), P.p);
      if (m.look) {
        const x = m.t * (m.look.length - 1),
          i = Math.min(m.look.length - 2, Math.floor(x)),
          A = m.look[i],
          B = m.look[i + 1];
        P.q.setFromEuler(EU.set(lerp(A[1], B[1], x - i), lerp(A[0], B[0], x - i), 0, 'YXZ'));
      } else P.q.copy(m.start.q).slerp(m.g.q, easeS(m.t));
      P.fov = lerp(m.start.fov, m.g.fov, easeS(m.t));
      if (m.t >= 1) {
        done = m;
        this.move = null;
        this.since = 0;
      }
    } else {
      this.since = (this.since || 0) + dt;
      this.yaw += this.vy * dt * 14;
      this.pitch += this.vp * dt * 14;
      const f = Math.exp(-dt * 4.5);
      this.vy *= f;
      this.vp *= f;
      const lim = s.room !== undefined ? [9, 0.62] : [s.swing || 0.5, 0.16];
      this.yaw = clamp(this.yaw, -lim[0], lim[0]);
      this.pitch = clamp(this.pitch, -lim[1], lim[1]);
      if (this.touched !== undefined && this.t - this.touched > 14 && s.room === undefined) {
        this.yaw *= Math.exp(-dt * 0.5);
        this.pitch *= Math.exp(-dt * 0.5);
      }
    }
    // visitor's own look, a slow drift, and the ride of the train
    const o = this.shown || (this.shown = { p: V(0, 0, 0), q: new THREE.Quaternion() });
    o.p.copy(P.p);
    o.q.copy(P.q);
    const T = this.t,
      room = s.room !== undefined,
      S = this.since || 0,
      sway = still ? 0 : smooth(0, 5, S);
    if (!this.move && !room) {
      const g = this.target(this.at),
        yaw = this.yaw + Math.sin(S * 0.13) * 0.05 * sway,
        d = V(0, 0, 0).subVectors(P.p, g.t).applyAxisAngle(UP, yaw),
        ax = V(0, 0, 0).crossVectors(d, UP).normalize();
      d.applyAxisAngle(ax, clamp(this.pitch, -0.16, 0.16));
      o.p.addVectors(g.t, d);
      if (o.p.y < 1.4 && this.at !== 'choose') o.p.y = 1.4;
      o.q.copy(lookQ(o.p, g.t));
    } else if (!this.move) {
      const e = new THREE.Euler().setFromQuaternion(P.q, 'YXZ');
      e.y += this.yaw + Math.sin(S * 0.17) * 0.02 * sway;
      e.x = clamp(e.x + this.pitch + Math.sin(S * 0.23) * 0.008 * sway, -1.2, 1.1);
      o.q.setFromEuler(e);
    }
    if (!still) {
      const k = room ? 1 : 0,
        b = Math.sin(T * 7.3) * 0.5 + Math.sin(T * 11.9 + 1) * 0.3 + Math.sin(T * 17.1) * 0.2;
      o.p.y += k * b * 0.0022;
      o.q.multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(k * b * 0.0007, 0, k * Math.sin(T * 1.9) * 0.0016)));
    }
    return done;
  }
  // put the camera into the world
  apply(camera, angle) {
    const q = new THREE.Quaternion().setFromAxisAngle(UP, angle);
    camera.position.copy(this.shown.p).applyQuaternion(q);
    camera.quaternion.copy(q).multiply(this.shown.q);
    if (Math.abs(camera.fov - this.pose.fov) > 1e-3) {
      camera.fov = this.pose.fov;
      camera.updateProjectionMatrix();
    }
  }
}
