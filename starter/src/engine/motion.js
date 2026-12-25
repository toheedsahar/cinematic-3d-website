// motion.js - small helpers for things that move by themselves. See references/motion.md for recipes.
//
// Everything here takes dt, the seconds since the last picture, and never asks for the time of day. So a slow phone sees the
// same movement as a fast computer, and the picture tools can wind the clock by hand.
import * as THREE from 'three';
import { clamp } from './kit.js';

export const slowFastSlow = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
export const fastSlow = (t) => 1 - Math.pow(1 - t, 3);

// A value that glides between 0 and 1: a door, a lid, a drawer, a product that comes apart.
//   const door = new Glide(1.4);
//   door.to(1);                                  whenever it should open
//   part.position.x = door.step(dt) * 1.7;       in every picture
export class Glide {
  constructor(secs = 1, now = 0, curve = slowFastSlow) {
    Object.assign(this, { secs, curve, t: now, goal: now });
  }
  to(v) {
    this.goal = clamp(v, 0, 1);
    return this;
  }
  step(dt) {
    const d = dt / this.secs;
    this.t += clamp(this.goal - this.t, -d, d);
    return this.curve(this.t);
  }
}

// Follows a target softly: things that react to the mouse, to scrolling, or to the camera.   x = follow(x, target, 4, dt)
export const follow = (now, target, speed, dt) => target + (now - target) * Math.exp(-speed * dt);

// Lets a part turn round its own hinge instead of round the middle of the scene.
//   const lid = hinge(world.part('lid'), [0, 0.8, -0.2]);   lid.rotation.x = -1.2 * open.step(dt);
export function hinge(part, [x, y, z]) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  part.parent.add(g);
  part.position.set(-x, -y, -z);
  g.add(part);
  return g;
}

// Moves something along a line of points at a steady speed, nose first: a car, a train, a boat, a bird.
//   const road = new Track([[0, 0, 0], [6, 0, 2], [12, 0, 0]], { closed: false });   road.place(car, metres);
// place() also tells you how far the wheels have to turn: wheel.rotation.x = metres / radius
export class Track {
  constructor(points, { closed = false } = {}) {
    this.curve = new THREE.CatmullRomCurve3(
      points.map((p) => new THREE.Vector3(...p)),
      closed,
      'centripetal',
    );
    this.curve.arcLengthDivisions = 600;
    this.length = this.curve.getLength();
    this.closed = closed;
  }
  place(thing, metres) {
    const u = this.closed ? (((metres / this.length) % 1) + 1) % 1 : clamp(metres / this.length, 0, 1);
    const d = this.curve.getTangentAt(u);
    this.curve.getPointAt(u, thing.position);
    thing.rotation.set(-Math.asin(clamp(d.y, -1, 1)), Math.atan2(d.x, d.z), 0, 'YXZ'); // the front of a model looks towards +z
    return metres;
  }
}
