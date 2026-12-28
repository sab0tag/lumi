import { makeGate, gatePosts, smooth } from './world.js';
export const SPAWN = { x: 0, z: 36 },
  UPDRAFTS = [];
export const POND = { x: 90, z: 0, r: 1, now: -10 };
export const terrainRaw = (x, z) => 8 * smooth(36, 2, Math.hypot(x, z));
export const GATE = makeGate(0, 43, Math.PI, terrainRaw);
export const SOLIDS = gatePosts(GATE);
export const groundAt = (x, z) => ({ h: Math.hypot(x, z) < 49 ? terrainRaw(x, z) : -Infinity, kind: 'grass' });
export const surfaceAt = () => 'grass';
export function spiral(i) {
  const a = (i * Math.PI) / 3,
    r = 30 - 4.6 * i,
    x = r * Math.sin(a),
    z = r * Math.cos(a);
  return { x, z, y: terrainRaw(x, z) };
}
export const voices = ['Долина', 'Ліс', 'Озеро', 'Селище', 'Острови', 'Ніч'].map((name, i) => ({
  ...spiral(i),
  name,
  note: [62, 66, 69, 71, 76, 74][i],
  color: [0xffda72, 0x80e5a0, 0x70dafa, 0xff9070, 0xd7beff, 0x888eff][i],
}));
export const core = { x: 0, z: 0, y: 8, name: 'Серце світу' };
