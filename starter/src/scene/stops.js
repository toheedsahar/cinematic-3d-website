// stops.js - the camera's stops and the ways between them. See src/engine/director.js for every option.
// To find a good stop: run `npm run dev`, press P in the browser, and copy the line that appears in the console.
import { ROOM, PLINTH } from './pavilion.js';

const F = ROOM.floor;

export const STOPS = {
  house: {
    at: [-7.6, 1.75, 15.2],
    look: [0.5, 1.72, 0],
    fov: 38,
    shift: [0.05, 0.05],
    tall: { at: [-4.6, 1.8, 17.2], look: [0.7, 1.9, 0], fov: 58, shift: [0, 0.12] },
    orbit: true,
    turn: [0.42, 0.1],
    low: 0.0,
    high: 0.22,
  },
  room: {
    at: [0.05, F + 1.54, 2.75],
    look: [-0.42, F + 0.94, -1.9],
    fov: 62,
    shift: [0.06, 0.05],
    tall: { at: [-1.25, F + 1.52, 2.7], look: [0.95, F + 0.98, -0.9], fov: 74, shift: [0, 0.1] },
    turn: [3.2, 0.5],
  },
  chair: {
    at: [-0.62, F + 1.12, 1.62],
    look: [PLINTH.x, F + 0.62, PLINTH.z + 0.06],
    fov: 36,
    shift: [0.3, 0.02],
    tall: { at: [-0.85, F + 1.18, 1.75], look: [PLINTH.x, F + 0.62, PLINTH.z + 0.1], fov: 58, shift: [0, 0.36] },
    orbit: true,
    turn: [100, 0.45],
    low: 0.03,
    high: 0.75,
  },
  window: {
    at: [1.55, F + 1.3, 1.55],
    look: [5.6, F + 0.92, -1.55],
    fov: 58,
    shift: [0.1, 0.04],
    tall: { at: [1.5, F + 1.34, 1.4], look: [5.2, F + 1.0, -1.7], fov: 72, shift: [0, 0.14] },
    turn: [0.9, 0.35],
  },
};

export const PATHS = [
  [
    'house',
    'room',
    [
      [-4.2, 1.75, 10.2],
      [-1.4, 1.72, 6.6],
      [-0.87, F + 1.5, 4.3],
      [-0.9, F + 1.52, 3.2],
    ],
  ],
  ['room', 'chair', []],
  ['room', 'window', [[0.0, F + 1.45, 2.1]]],
  ['chair', 'window', [[0.4, F + 1.28, 2.0]]],
];
