// Розстановка ділянки для проби Godot: node godot-probe/data.mjs
import fs from 'node:fs'; import * as W from '../web/js/slice-world.js';
const N = 110, R = 38, h = []; for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = (i / N * 2 - 1) * R, z = (j / N * 2 - 1) * R; h.push([+W.terrainRaw(x, z).toFixed(3), +W.pathD(x, z).toFixed(2), +W.pondD(x, z).toFixed(2), +(W.edge(Math.atan2(z, x)) - Math.hypot(x, z)).toFixed(2)]); }
const L = [W.CLIFF, ...W.ROCKS, ...W.ISLES].map(([n, x, y, z, s, a]) => [n === 'cliff' || n === 'island' ? n : 'rocks', n, x, y, z, s, a]); for (const t of W.TREES) L.push([t.k === 'oak' ? 'oak' : 'trees', t.k, t.x, t.y, t.z, t.s, t.a]); const H = W.HOUSE; L.push(['house', 'house', H.x, H.y, H.z, H.s, H.a], ['hero', '', W.SPAWN.x, W.terrainRaw(W.SPAWN.x, W.SPAWN.z), W.SPAWN.z, 1.1, 2.6]);
fs.writeFileSync(new URL('data.json', import.meta.url), JSON.stringify({ N, R, h, items: L, pond: W.POND }));
