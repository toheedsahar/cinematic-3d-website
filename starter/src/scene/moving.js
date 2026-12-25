// moving.js - everything in this scene that moves by itself. One short piece per thing, all wound by the same clock.
// moving(world) runs once after loading and returns the function that is called before every picture.
import { Glide } from '../engine/motion.js';
import { steam, drift } from '../engine/effects.js';
import { ROOM, DOOR, CUPS } from './pavilion.js';

export function moving(world) {
  // ---- the glass door opens when you come near and closes behind you when you leave.
  // It is built open (in pavilion.js), because that is how the light was baked. Closed = pushed 1.73 m to the right.
  const door = world.part('door'),
    open = new Glide(1.3);
  const doorway = (dt) => {
    const p = world.director.shown.p,
      inside = p.z < ROOM.z1,
      far = Math.hypot(p.x - (DOOR.x0 + DOOR.x1) / 2, p.z - ROOM.z1);
    open.to(inside || far < 6.5 ? 1 : 0);
    door.position.x = (1 - open.step(dt)) * (DOOR.x1 - DOOR.x0);
  };

  // ---- warm tea on the table by the window
  for (const c of CUPS) world.scene.add(steam(c));

  // ---- fireflies over the lawn on both sides of the house, only at night
  const flies = [-17, 17].map((x) =>
    drift({
      count: 45,
      box: [15, 1.7, 26],
      at: [x, 1.0, -2],
      size: 0.045,
      fall: 0,
      sway: 1.3,
      colour: '#d8f27a',
      opacity: 0,
      blink: 1,
      seed: x,
    }),
  );
  world.scene.add(...flies);

  return (dt) => {
    doorway(dt);
    for (const f of flies) f.opacity = world.dark * 0.9;
  };
}
