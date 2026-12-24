// Усі числа, які варто крутити на плейтестах. Без залежності від рушія.
export const MOVE = {
  run: 7.2, sprint: 10.5, accel: 11, airAccel: 4.2, turn: 11,
  gravity: 23, jump: 9.4, maxFall: 26, coyote: 0.14, buffer: 0.14,
  glideFall: 2.1, glideSpeed: 12.5, glideTurn: 3.2,
  flap: 9.2, flapForward: 3.5, rechargeDelay: 0.25,
  updraft: 12, bounce: 17, stepUp: 0.6, maxSlope: 1.7,
  voidY: -30,
};
export const DUET = { bpm: 88, beats: 8, window: 0.25, assistAfter: 4, assistWindow: 0.33 };
export const RESTORE = { stoneRadius: 40, treeRadius: 330, seconds: 6, treeSeconds: 11 };
export const LIGHT = { beatsPerStone: 1, firstBeats: 2, orbsPerBeat: 8 };
export const MEMORY = { maxBlossoms: 500, spacing: 1.5 };
// Дороговкази: з якої кількості світлячків підказувати, коли міняти ціль, що вважати «поруч» і «вище» (м); погляд на Дерево після третього каменя (с).
export const GUIDE = { orbsLeft: 5, switchBy: 25, close: 10, level: 5, textEvery: 1.5, gazeDelay: 2, gaze: 4 };
