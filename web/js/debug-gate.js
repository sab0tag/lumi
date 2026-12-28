// Debug menu gate. Kept tiny and free of imports: the menu itself (debug-menu.js) is only fetched when this says yes.
const LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/;

/** ?debug, localStorage lumi.debug.enabled=1, or a local dev server. ?debug=0 forces the menu off. */
export function debugWanted(loc = globalThis.location, store = null) {
  if (!loc) return false;
  const q = new URLSearchParams(loc.search).get('debug');
  if (q === '0' || q === 'off') return false;
  if (q !== null) return true;
  try {
    if ((store ?? globalThis.localStorage)?.getItem('lumi.debug.enabled') === '1') return true;
  } catch {
    /* storage unavailable */
  }
  return LOCAL.test(loc.hostname);
}
