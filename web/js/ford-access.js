import { isGuest, loadMap, stale, cleanupPending } from './save.js';
import { heartState } from './heart.js';

export function fordOpen() {
  if (isGuest() || cleanupPending()) return false;
  const heart = loadMap('heart', heartState);
  return heart.stage === 7 && !stale(heart);
}
