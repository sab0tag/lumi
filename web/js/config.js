// Усі числа, які варто крутити на плейтестах. Без залежності від рушія.
export const MOVE = {
  run: 7.2, sprint: 10.5, turn: 9.5,
  accel: 24, brake: 30, response: 7.5, airAccel: 13, // межі сили розгону й гальмування, м/с²
  gravity: 23, jump: 9.4, maxFall: 26, coyote: 0.14, buffer: 0.14,
  prep: 0.07, // присідання перед поштовхом, с
  landFrom: 7.5, landMax: 0.24, landSlow: 0.4, // з якої швидкості удару лапам потрібна пауза
  flap: 9.2, flapForward: 3.5, rechargeDelay: 0.25,
  updraft: 12, bounce: 17, stepUp: 0.6, maxSlope: 1.7, uphill: 0.42, downhill: 0.22,
  voidY: -30,
};
/** Швидкість і зчеплення лап залежно від поверхні. */
export const SURFACE = {
  grass: { speed: 1, grip: 1 }, path: { speed: 1.07, grip: 1.12 }, sand: { speed: 0.84, grip: 0.7 },
  rock: { speed: 0.96, grip: 1.05 }, water: { speed: 0.62, grip: 0.34 }, cap: { speed: 1, grip: 1 },
};
export const FLIGHT = {
  sink: 2.1, trim: 12.5, slow: 7.5, max: 21, dive: 11.5, // зниження, крейсерська, повільна, найбільша швидкість, швидкість піке
  low: 0.72, high: 1.12, ground: 2.6, // множники зниження біля землі та вгорі; висота повітряної подушки
  bank: 0.92, roll: 4.5, steer: 1.5, keep: 0.78, decel: 7, // крен і частка енергії, що повертається у висоту
};
export const DUET = { bpm: 88, beats: 8, window: 0.25, assistAfter: 4, assistWindow: 0.33 };
export const RESTORE = { stoneRadius: 40, treeRadius: 330, seconds: 6, treeSeconds: 11 };
export const LIGHT = { beatsPerStone: 1, firstBeats: 2, orbsPerBeat: 8 };
export const MEMORY = { maxBlossoms: 500, spacing: 1.5 };
// Дороговкази: з якої кількості світлячків підказувати, коли міняти ціль, що вважати «поруч» і «вище» (м); з якої відстані промінь ширшає (м); погляд на Дерево після третього каменя (с). Політ до острівців, обережна оцінка: скільки висоти дає помах, скільки з'їдає метр шляху, за скільки до верху потоку вже летіти; запас, щоб порада не блимала; ближче за same — той самий острівець.
export const GUIDE = { orbsLeft: 5, switchBy: 25, close: 10, level: 5, beamAt: 22, textEvery: 1.5, perBeat: 2.2, perMeter: 0.2, leave: 4, slack: 3, same: 15, gazeDelay: 2, gaze: 4 };
// Прогулянка: крил, стеля польоту (м), відстань і пауза відгуку світу; вечір: коли що настає (с від початку).
export const WALK = { wings: 6, ceiling: 45, touch: 4.5, rest: 6, evening: { home: 1.2, lie: 3, dark: 12, end: 13.6 }, lullaby: [81, 78, 74, 76, 74, 69, 71, 69, 62] };
// Atmospheric 2.0 (A2.0-01): профіль поляни Великого Дерева за opt-in ?atmo=tree. Числа для прототипу, не бюджет.
export const ATMO = {
  tree: {
    radius: 30, dawnMin: 0.97,
    sun: '#ffd08a', sunI: 1.04,
    sky: '#ffe2b8', ground: '#a98b57', hemiI: 1.05,
    fog: '#ffdfb4', fogDensity: 0.0033,
    mist: '#ffd3a0', mistK: 0.36,
    ray: '#ffd08a', rayK: 1.15,
    bloom: [1.25, 2.5, 0.62],
    aoK: 1.04,
  },
};
// Іграшки прогулянки. rows: [стежка, відступ від її початку, зсув убік] у метрах; bell — відстань дотику; ring, grow, regrow — секунди.
export const TOYS = { rows: [[0, 9, -1.6], [3, 14, 1.7], [4, 9, -1.7]], scale: [62, 64, 66, 69, 71, 74, 76, 78], step: 1.25, bell: 0.85, ring: 2.6, puddles: 8, patches: 14, perPatch: 7, grow: 3, regrow: 14,
  lotuses: 7, lotusNear: 2.8, lotusFar: 4.2, lotusTime: 1, owls: 4, owlNear: 2.6, owlRest: 8, owlSize: 1.9 };
