// Звірята: де очі, ніс, шия, хвіст і вуха. Один опис для генератора моделей і для гри. Без Three.js.
import { smooth } from './world.js';
/**
 * eye: [x, y, z, розмір, розворот убік], nose: [y, z, розмір], neck/tail/ear — точки, навколо яких рухається частина тіла.
 * head, tail, ear — наскільки точка моделі належить цій частині (0…1).
 */
export const BEASTS = {
  fox: { eye: [0.125, 1.0, 0.3, 0.05, 0.36], nose: [0.925, 0.545, 0.034], neck: [0, 0.74, 0.02], tail: [0, 0.16, -0.24], ear: [0.18, 1.16, 0], top: 1.5, hair: 95,
    isTail: (x, y, z) => (x > 0.33 && y < 0.62 || z < -0.3 && y < 0.6 ? smooth(0.05, 0.4, Math.hypot(x, z + 0.24)) : 0), isHead: (x, y) => smooth(0.66, 0.82, y), isEar: (x, y) => smooth(1.16, 1.3, y) },
  squirrel: { eye: [0.13, 0.99, 0.24, 0.054, 0.5], nose: [0.915, 0.375, 0.026], neck: [0, 0.74, 0.02], tail: [0, 0.14, -0.22], ear: [0.15, 1.18, 0], top: 1.5, hair: 95,
    isTail: (x, y, z) => smooth(-0.27, -0.36, z + (y > 0.6 ? 0.02 : 0)) * smooth(0.1, 0.5, y), isHead: (x, y, z) => smooth(0.68, 0.82, y) * smooth(-0.34, -0.27, z), isEar: (x, y, z) => smooth(1.18, 1.3, y) * smooth(-0.3, -0.24, z) },
  hog: { eye: [0.115, 0.6, 0.405, 0.042, 0.38], nose: [0.5, 0.635, 0.044], neck: [0, 0.42, 0.05], tail: [0, 0.2, -0.4], ear: [0.21, 0.76, 0.2], top: 1.05, hair: 100,
    isTail: () => 0, isHead: (x, y, z) => smooth(0.1, 0.34, z) * smooth(0.22, 0.4, y) * 0.8, isEar: (x, y, z) => (Math.abs(x) > 0.15 && z > 0.12 && z < 0.3 ? smooth(0.74, 0.84, y) : 0) },
  bird: { eye: [0.155, 1.13, 0.325, 0.048, 0.62], nose: null, neck: [0, 0.9, 0], tail: [0, 0.5, -0.42], ear: [0.36, 0.86, 0], top: 1.6, hair: 70,
    isTail: (x, y, z) => smooth(-0.44, -0.6, z), isHead: (x, y) => smooth(0.8, 1.0, y), isEar: (x, y, z, wing) => wing },
  deer: { eye: [0.135, 2.03, 0.705, 0.046, 0.75], nose: [1.9, 0.98, 0.042], neck: [0, 1.3, 0.24], tail: [0, 1.25, -0.66], ear: [0.13, 2.14, 0.5], top: 2.95, hair: 80,
    isTail: (x, y, z) => smooth(-0.64, -0.74, z) * smooth(0.85, 1, y), isHead: (x, y, z) => smooth(1.25, 1.85, y) * smooth(0.05, 0.25, z), isEar: (x, y, z) => (y < 2.4 && z < 0.6 ? smooth(0.2, 0.32, Math.abs(x)) * smooth(2.0, 2.08, y) : 0) },
};
/** Крило пташки: лежить на боці тіла. */
export const wingAt = (x, y, z) => smooth(0.395, 0.43, Math.abs(x)) * smooth(1.0, 0.9, y);
