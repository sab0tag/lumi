// Чиста логіка, без Three.js.
/** Куди й наскільки гучно чути звук із точки s; yaw — куди дивиться камера. */
export function hear(p, yaw, s) { const dx = s.x - p.x, dz = s.z - p.z, d = Math.hypot(dx, dz) || 1, right = (-Math.cos(yaw) * dx + Math.sin(yaw) * dz) / d; return { gain: 0.03 + 0.2 / (1 + (d / 14) ** 2), pan: Math.max(-0.85, Math.min(0.85, right * 0.85)), d }; }
