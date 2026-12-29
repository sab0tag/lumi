// Debug menu parameter table. Every entry says what it drives; entries whose target does not exist in the code are `needs`-disabled.
// No Three.js import: the map shell passes everything through ctx, so the table can be tested in Node.
import { MOVE } from './config.js';
import { PROFILES, guess } from './quality.js';

export const TABS = ['Hero', 'World', 'Perf'];
export const WIGGLE = { Calm: { body: 0.5, squash: 0.6 }, 'Calm body': { body: 1, squash: 1 }, Lively: { body: 1.7, squash: 1.4 } };
const MOVE0 = { turn: MOVE.turn };
const NO_BALANCE = 'ROLLY-only: Lumi has no lean/balance model in its controller';

export const defOf = (p, ctx) => (typeof p.def === 'function' ? p.def(ctx) : p.def);

const range = (key, tab, group, label, min, max, step, def, o = {}) => ({ type: 'range', key, tab, group, label, min, max, step, def, ...o });
const toggle = (key, tab, group, label, def, o = {}) => ({ type: 'toggle', key, tab, group, label, def, ...o });
const seg = (key, tab, group, label, options, def, o = {}) => ({ type: 'seg', key, tab, group, label, options, def, ...o });
const locked = (key, label, min, max, step, def, unit = 'x', hint = '') =>
  range(key, 'Hero', 'Feet & balance', label, min, max, step, def, { unit, hint, needs: () => NO_BALANCE });

/** Baseline profile for the perf toggles: the explicit profile override, else the one the map started with. */
const base = (c) => PROFILES[c.bus.over.profile && c.bus.over.profile !== 'auto' ? c.bus.over.profile : c.level0];
const PERF_FIELDS = { ao: 'ao', rays: 'rays', bloomOn: 'bloom', leaf: 'leafShadow', shadowEvery: 'shadowEvery', reflectEvery: 'reflectEvery', shadowMap: 'shadow', dpr: 'dpr' };

/** Rebuild the live quality object from profile + overrides; shared by every perf entry. */
export function applyPerf(_, c) {
  const o = c.bus.over, b = base(c), next = { ...b };
  for (const [k, f] of Object.entries(PERF_FIELDS)) if (k in o) next[f] = o[k];
  if (o.reflectOn === false) next.reflect = 0;
  const lite = 'lite' in o ? o.lite : !!b.lite;
  for (const k of Object.keys(c.Q)) delete c.Q[k];
  Object.assign(c.Q, next);
  c.light.size(next.shadow);
  c.bunny.furLayers = next.fur;
  if (c.LOOK.lite !== lite) {
    c.LOOK.lite = lite;
    c.refreshMaterials();
  }
  c.resize();
}
const perf = (p) => ({ group: 'Quality', apply: applyPerf, ...p });

/** Landmarks of the current map: [label, point, stage, dx, dz]. Missing ones are disabled in the UI. */
export function landmarks(W) {
  if (W.landmarks) return W.landmarks;
  const pt = (o) => (o && Number.isFinite(o.x) && Number.isFinite(o.z) ? o : null), stops = W.stops;
  return [
    ['Start', pt(W.SPAWN), 0, 0, 0],
    ['Stone', pt(stops?.[0] ?? W.STONES?.[0]), 0, 0, 2.5],
    ['Friend', pt(stops?.[4]), 4, 0, 2.5],
    ['Tree', pt(W.TREE), 3, 0, 3.5],
    ['Pond', pt(W.POND), null, (W.POND?.r ?? 0) + 2, 0],
    ['Finale', pt(stops?.[6]), 7, 0, 2.5],
  ];
}

/** Move the hero to a landmark. The jump is debug-only: map-shell keeps saves paused until “Persist state”. */
export function jump(c, [, o, stage, dx, dz]) {
  const x = o.x + dx, z = o.z + dz, h = c.W.groundAt(x, z).h;
  if (!Number.isFinite(h)) return false;
  const P = c.P;
  Object.assign(P, { x, y: h, z, vx: 0, vy: 0, vz: 0, grounded: true, gliding: false, prep: 0, safe: { x, y: h, z } });
  c.rig.yaw = P.yaw = Math.atan2(o.x - x, o.z - z) || P.yaw;
  c.rig.cut = true;
  if (stage !== null && c.id === 'night' && c.bus.over.stageSet !== false && typeof c.G.S?.stage === 'number') c.G.S.stage = stage;
  c.bus.markDebugOnly();
  return true;
}

export const PARAMS = [
  // ---------- Hero ----------
  seg('wiggle', 'Hero', 'Body wiggle', 'Preset', Object.keys(WIGGLE), 'Calm body', {
    pick: (v, bus) => { bus.set('body', WIGGLE[v].body); bus.set('squash', WIGGLE[v].squash); },
    current: (bus) => Object.keys(WIGGLE).find((k) => WIGGLE[k].body === bus.get('body') && WIGGLE[k].squash === bus.get('squash')),
    hint: 'Calm / Calm body / Lively set Body moves and Squash & stretch together.',
  }),
  range('body', 'Hero', 'Body wiggle', 'Body moves', 0, 2.5, 0.05, 1, { unit: 'x', hint: 'Bounce of the body and swing of the limbs while running (bunny.tune.body).', apply: (v, c) => { c.bunny.tune.body = v; } }),
  range('stepSpeed', 'Hero', 'Body wiggle', 'Step speed', 0.2, 2.5, 0.05, 1, { unit: 'x', hint: 'How fast the step cycle runs for a given speed (bunny.tune.step). Feet planting stays on the real cadence.', apply: (v, c) => { c.bunny.tune.step = v; } }),
  range('squash', 'Hero', 'Body wiggle', 'Squash & stretch', 0, 1.5, 0.05, 1, { hint: 'Crouch, push-off and landing squash of the body (bunny.tune.squash).', apply: (v, c) => { c.bunny.tune.squash = v; } }),
  range('trail', 'Hero', 'Look', 'Trail press', 0, 2, 0.05, 1, { toggle: 'trailOn', hint: 'How deep grass bends under the hero (press(), uPress × uTrail).', needs: (c) => (c.U.uTrail.value ? null : 'no grass trail map on this map'), apply: (v, c) => { c.U.uPress.value = v; } }),
  range('contact', 'Hero', 'Look', 'Contact shadow boost', 0, 1.5, 0.05, 1, { unit: 'x', hint: 'Opacity of the soft shadow under the hero.', frame: (v, c) => { c.contact.material.uniforms.a.value *= v; } }),
  range('rim', 'Hero', 'Look', 'Rim light on hero', 0, 1.5, 0.05, 1, { unit: 'x', hint: 'Edge light on every surface that has rim enabled (uRimK): hero, cape, stones.', apply: (v, c) => { c.U.uRimK.value = v; } }),
  range('halo', 'Hero', 'Look', 'Hero halo / glow', 0, 1, 0.05, 1, { toggle: 'haloOn', hint: 'Aura around the hero and the glow on the cape pin.', apply: (v, c) => { c.bunny.tune.halo = v; } }),
  range('fov', 'Hero', 'Camera', 'Camera FOV', 35, 75, 1, (c) => c.baseFov(), { unit: '°', hint: 'Base field of view; speed kick still adds on top.' }),
  range('camDist', 'Hero', 'Camera', 'Camera distance', 3.2, 13, 0.1, (c) => c.camDist0, { unit: ' m', hint: 'Follow distance (the mouse wheel changes the same value).', apply: (v, c) => { c.rig.dist = v; } }),
  range('camHeight', 'Hero', 'Camera', 'Camera height', -1.5, 3, 0.1, 0, { unit: ' m', hint: 'Raises or lowers the point the camera follows.' }),
  locked('leanSlow', 'Lean from one foot (slow)', 0, 15, 0.1, 5),
  locked('leanFast', 'Lean from one foot (fast)', 0, 15, 0.1, 5),
  range('balanceOn', 'Hero', 'Feet & balance', 'Mouse keeps balance', 0, 1, 0.05, 0.5, { toggle: 'balanceToggle', unit: '', needs: () => NO_BALANCE }),
  seg('balanceScope', 'Hero', 'Feet & balance', 'Balance applies to', ['only this', 'for all'], 'only this', { needs: () => NO_BALANCE }),
  locked('spin', 'Spin keeps it up', 0, 30, 0.5, 10, ''),
  locked('turnLean', 'Turn from leaning', 0, 4, 0.05, 1),
  range('turnFast', 'Hero', 'Feet & balance', 'Fastest turn', 0.2, 4, 0.05, 1, { unit: 'x', hint: 'Turn rate of the body (MOVE.turn × this). The only ROLLY balance parameter Lumi really has.', apply: (v) => { MOVE.turn = MOVE0.turn * v; } }),
  locked('standUp', 'Stands up again', 0, 15, 0.1, 5, ''),
  locked('slowLean', 'Slows the leaning', 0, 10, 0.1, 3, ''),
  locked('shiftTime', 'Time to shift weight', 0, 2, 0.05, 0.5, 's'),
  locked('footPush', 'One foot pushes forward', 0, 3, 0.05, 1),

  // ---------- World ----------
  toggle('grid', 'World', 'Isolation', 'Isolation / Grid floor', false, { hint: 'Hides the map and shows only the hero over a dark coordinate floor (1 m lines, bold every 10 m).', apply: (v, c) => c.grid.set(v) }),
  range('dawn', 'World', 'Light', 'Dawn / Time', 0, 1, 0.01, (c) => c.bus.autoDawn, { dyn: true, unit: '', hint: '0 = full night, 1 = day. Auto follows the story.' }),
  range('hemi', 'World', 'Light', 'Hemi', 0.1, 2.5, 0.05, (c) => c.bus.live.hemi, { dyn: true, read: (c) => c.light.hemi.intensity, frame: (v, c) => { c.light.hemi.intensity = v; }, hint: 'Sky/ground ambient light.' }),
  range('sun', 'World', 'Light', 'Sun / Moon', 0, 5, 0.05, (c) => c.bus.live.sun, { dyn: true, read: (c) => c.light.sun.intensity, frame: (v, c) => { c.light.sun.intensity = v; c.U.uSunC.value.copy(c.light.sun.color).multiplyScalar(v * 0.33); }, hint: 'Intensity of the main directional light (moon at night, sun by day).' }),
  range('shadowRadius', 'World', 'Light', 'Shadow radius', 0.5, 4, 0.05, (c) => c.bus.live.shadowRadius, { dyn: true, read: (c) => c.light.sun.shadow.radius, frame: (v, c) => { c.light.sun.shadow.radius = v; }, hint: 'Softness of shadow edges.' }),
  range('shadowBias', 'World', 'Light', 'Shadow bias', -0.003, 0.001, 0.0001, -0.0004, { hint: 'Raise it if shadows crawl; lower it if they float off the ground.', apply: (v, c) => { c.light.sun.shadow.bias = v; } }),
  range('fog', 'World', 'Air', 'Fog', 0, 0.02, 0.0005, (c) => c.bus.live.fog, { dyn: true, read: (c) => c.light.fog.density, frame: (v, c) => { c.light.fog.density = v; }, hint: 'Exponential fog density.' }),
  range('mistK', 'World', 'Air', 'Mist (mistK)', 0, 1, 0.01, (c) => c.bus.live.mistK, { dyn: true, read: (c) => c.post.s.mistK.value, frame: (v, c) => { c.post.s.mistK.value = v; }, hint: 'Ground mist strength in the post pass.' }),
  toggle('work', 'World', 'Light', 'Work light', false, { hint: 'Neutral bright light, no mist: check where objects and grass sit. Only the picture changes; nothing is saved.', frame: (v, c) => {
    if (!v) return;
    const l = c.light;
    l.hemi.color.setRGB(1, 1, 1); l.hemi.groundColor.setRGB(0.78, 0.78, 0.78); l.hemi.intensity = 2.4;
    l.sun.color.setRGB(1, 1, 1); l.sun.intensity = 3; c.U.uSunC.value.copy(l.sun.color).multiplyScalar(l.sun.intensity);
    l.fog.density = 0.0012; c.post.s.mistK.value = 0;
  } }),
  range('bloomT', 'World', 'Post', 'Bloom threshold', 0.5, 3, 0.05, 1.15, { hint: 'Brightness where glow starts. Needs Bloom on in Perf.', apply: (v, c) => { c.post.s.bloomP.value.x = v; c.post.s.bloomP.value.y = v + 1.25; } }),
  range('bloomS', 'World', 'Post', 'Bloom strength', 0, 1.5, 0.05, 0.55, { hint: 'How much glow is added back.', apply: (v, c) => { c.post.s.bloomP.value.z = v; } }),
  range('aoMix', 'World', 'Post', 'AO mix', 0, 1, 0.05, 1, { hint: 'Strength of ambient occlusion. Needs AO on in Perf (off in low/medium/mobile).', apply: (v, c) => { c.post.s.aoK.value = v; } }),
  range('halos', 'World', 'Look', 'Runes & halos scale', 0.2, 1.5, 0.05, 1, { unit: 'x', hint: 'Size of glow sprites around runes, friends and the tree (the hero has its own).', apply: (v, c) => c.setHaloScale(v) }),
  range('wake', 'World', 'Look', 'Dead / Alive (uRest)', 0, 1, 0.05, 0, { hint: 'Raises the base “life” level everywhere (uWake). Night props keep their palette, so it shows on dead-tinted materials.', apply: (v, c) => { c.U.uWake.value = v; } }),
  range('stars', 'World', 'Sky', 'Sky stars', 0, 1.5, 0.05, 1, { unit: 'x', hint: 'Brightness of stars in the night sky.', apply: (v, c) => { c.U.uSky.value.x = v; } }),
  range('haze', 'World', 'Sky', 'Horizon haze', 0, 1.5, 0.05, 1, { unit: 'x', hint: 'Glow band along the horizon.', apply: (v, c) => { c.U.uSky.value.y = v; } }),
  toggle('stageSet', 'World', 'Jump', 'Also set story stage', true, { hint: 'Night map: jumping to a landmark also sets the matching story stage.' }),
  { type: 'jumps', key: 'jumps', tab: 'World', group: 'Jump', label: 'Landmark', hint: 'Teleports the hero. Debug-only: saves stay paused until “Persist state”.' },
  { type: 'action', key: 'persist', tab: 'World', group: 'Jump', label: 'Persist state', hint: 'Allow the game to save (lumi.night.v2 etc.) again, including a debug teleport/stage.', run: (c) => c.bus.persistState() },

  // ---------- Perf ----------
  { type: 'info', key: 'guess', tab: 'Perf', group: 'Profile', text: (c) => `now ${c.bus.over.profile ?? c.level0} · guess(${c.gpu.slice(0, 28) || 'no gpu'}, touch=${c.touch}) = ${guess(c.gpu, c.touch)}` },
  perf(seg('profile', 'Perf', 'Profile', 'Profile', ['auto', 'low', 'medium', 'high', 'mobile'], 'auto', { auto: true, hint: 'Quality preset. Grass, leaf and detail density are built at load; reload to apply those.' })),
  perf(seg('dpr', 'Perf', 'Quality', 'DPR cap', [0.75, 1, 1.15, 1.35, 1.5, 2], (c) => base(c).dpr, { auto: true, hint: 'Maximum render resolution scale.' })),
  perf(toggle('ao', 'Perf', 'Quality', 'AO', (c) => !!base(c).ao)),
  perf(toggle('rays', 'Perf', 'Quality', 'Rays', (c) => !!base(c).rays)),
  perf(toggle('bloomOn', 'Perf', 'Quality', 'Bloom', (c) => !!base(c).bloom)),
  perf(toggle('reflectOn', 'Perf', 'Quality', 'Reflect', (c) => (base(c).reflect ?? 0) > 0, { hint: 'Water reflections; only maps that read Q.reflect live react.' })),
  perf(toggle('leaf', 'Perf', 'Quality', 'Leaf shadows', (c) => !!base(c).leafShadow, { hint: 'Only maps that read Q.leafShadow live react.' })),
  perf(toggle('lite', 'Perf', 'Quality', 'LOOK.lite', (c) => !!base(c).lite, { hint: 'Cheaper surfaces. Recompiles shaders.' })),
  perf(range('shadowEvery', 'Perf', 'Quality', 'shadowEvery', 1, 4, 1, (c) => base(c).shadowEvery ?? 1, { unit: '', hint: 'Re-render the shadow map every N frames.' })),
  perf(range('reflectEvery', 'Perf', 'Quality', 'reflectEvery', 1, 4, 1, (c) => base(c).reflectEvery ?? 1, { unit: '', hint: 'Re-render reflections every N frames.' })),
  perf(seg('shadowMap', 'Perf', 'Quality', 'shadowMapSize', [1024, 1536, 2048], (c) => base(c).shadow, { auto: true, hint: 'Shadow map resolution.' })),
];

export const byKey = new Map();
for (const p of PARAMS) {
  byKey.set(p.key, p);
  if (p.toggle) byKey.set(p.toggle, p);
}

/** Value a param applies right now: its toggle off wins, then the override, then the default. */
export function effective(p, bus) {
  if (p.toggle && bus.over[p.toggle] === false) return p.off ?? 0;
  return p.key in bus.over ? bus.over[p.key] : defOf(p, bus.ctx);
}
