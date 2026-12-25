// Гра без мережі: після першого відкриття всі файли лишаються на пристрої (sw.js). Працює на localhost і через HTTPS.
export const ready = !('serviceWorker' in navigator) ? Promise.resolve(false) : new Promise((done) => {
  const go = () => navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => { navigator.storage?.persist?.().catch(() => {}); done(true); }).catch(() => done(false));
  if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true });
});
