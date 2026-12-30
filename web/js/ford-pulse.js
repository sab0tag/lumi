// Імпульси Скляного броду: чиста логіка без Three.js і без DOM.
// Стан лишається в fordState() Книги II; тут лише правила вибору й підтвердження.

export const PULSE_COUNT = 3;
export const PULSE_RADIUS = 4;
export const PULSE_HINT = '1 · 2 · 3 — обери імпульс, E — підтвердити.';

/** [bool, bool, bool] з будь-якого запису; усе, крім справжнього true, стає false. */
export function cleanPulses(raw) {
  return Array.from({ length: PULSE_COUNT }, (_, i) => Array.isArray(raw) && raw[i] === true);
}

export const isPulse = (i) => Number.isInteger(i) && i >= 0 && i < PULSE_COUNT;
export const sentCount = (pulses) => cleanPulses(pulses).filter(Boolean).length;
export const allSent = (pulses) => sentCount(pulses) === PULSE_COUNT;

/** Вибір лише прицілює: надісланий імпульс не вибирається й не скидає попередній вибір. */
export function selectPulse(current, index, pulses) {
  const list = cleanPulses(pulses),
    keep = isPulse(current) && list[current] === false ? current : -1;
  if (!isPulse(index) || list[index]) return keep;
  return index;
}

/** Гравець на землі в межах тієї самої зони взаємодії, що й у Stage 1: радіус 4. */
export function nearTree(P, tree, radius = PULSE_RADIUS) {
  return !!P && P.grounded === true && !!tree && Math.hypot(P.x - tree.x, P.z - tree.z) < radius;
}

export function canConfirm(stage, pulses, index, near) {
  return stage === 1 && near === true && isPulse(index) && cleanPulses(pulses)[index] === false;
}

/** Повертає новий масив із позначеним імпульсом або null, якщо він уже надісланий/неіснуючий. */
export function sendPulse(pulses, index) {
  if (!isPulse(index)) return null;
  const next = cleanPulses(pulses);
  if (next[index]) return null;
  next[index] = true;
  return next;
}

/** Етап стає 2 лише після третього підтвердження. */
export const stageAfter = (stage, pulses) => (stage === 1 && allSent(pulses) ? 2 : stage);

/** Одне підтвердження: або { stage, pulses, count }, або null. Нічого не мутує. */
export function confirmPulse(stage, pulses, index, near) {
  if (!canConfirm(stage, pulses, index, near)) return null;
  const next = sendPulse(pulses, index);
  if (!next) return null;
  return { stage: stageAfter(stage, next), pulses: next, count: sentCount(next) };
}
