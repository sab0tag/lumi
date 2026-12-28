// Версію підставляє npm run offline. Старий worker не може підтвердити нову сторінку.
export const VERSION = '45b7e00c063a';

function hasFiles(worker) {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    const finish = (ok) => { clearTimeout(timer); port1.close(); resolve(ok); };
    const timer = setTimeout(() => finish(false), 15000);
    port1.onmessage = ({ data }) => finish(data?.version === VERSION && data.complete === true);
    worker.postMessage('offline-ready', [port2]);
  });
}

export async function prepareOffline(env) {
  try {
    const sw = env.isSecureContext && env.navigator.serviceWorker;
    if (!sw) return false;
    if (env.document.readyState !== 'complete') {
      await new Promise((resolve) => env.addEventListener('load', resolve, { once: true }));
    }
    await sw.register('sw.js');
    const registration = await sw.ready;
    const { active } = registration;
    if (!active || !await hasFiles(active) || registration.active !== active) return false;
    Promise.resolve().then(() => env.navigator.storage?.persist?.()).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

let attempt = 0;
function showStatus(ok) {
  if (globalThis.document) {
    const site = document.getElementById('offline'), atlas = document.getElementById('off');
    if (site) site.textContent = ok ? 'Працює офлайн, без мережі.' : '';
    if (atlas) atlas.textContent = ok ? 'Гру збережено на пристрої: працює і без мережі' : '';
  }
}
async function check() {
  const id = ++attempt;
  showStatus(false);
  const ok = await prepareOffline(globalThis);
  if (id === attempt) showStatus(ok);
  return ok;
}
globalThis.addEventListener?.('online', check);
globalThis.navigator?.serviceWorker?.addEventListener('controllerchange', check);
export const ready = check();
