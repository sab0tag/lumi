import { makeGate, gatePosts, smooth } from './world.js';
export const SPAWN = { x: 0, z: 38 },
  UPDRAFTS = [];
export const POND = { x: -18, z: -8, r: 10, now: -0.25, level: -0.25 };
export const trail = (z) => 1.4 * Math.sin(z * 0.16);
export const stops = [30, 20, 10, 0, -10, -20, -30].map((z) => ({ x: trail(z), y: 1, z }));
export const terrainRaw = (x, z) => 9 * smooth(24, 48, Math.hypot(x, z * 0.43)) - 3 * smooth(11, 5, Math.hypot(x + 18, z + 8));
export const GATE = makeGate(0, 49, Math.PI, terrainRaw);
export const TREE = { x: 2.65, z: -2.6, r: 1, y0: 0, top: 7 };
export const SOLIDS = [...gatePosts(GATE), TREE];
export const groundAt = (x, z) => ({ h: Math.hypot(x, z) < 56 ? terrainRaw(x, z) : -Infinity, kind: 'grass' });
export const surfaceAt = (x, z) => (Math.abs(x - trail(z)) < 2 ? 'path' : 'grass');
