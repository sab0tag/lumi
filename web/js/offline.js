// Активний worker може залишитися навіть після очищення кешу.
function hasFiles(worker) {
  return new Promise((resolve) => {
    const { port1, port2 } = new MessageChannel();
    const finish = (ok) => { clearTimeout(timer); port1.close(); resolve(ok); };
    const timer = setTimeout(() => finish(false), 5000);
    port1.onmessage = (e) => finish(e.data === true);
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
    const { active } = await sw.ready;
    if (!active || !await hasFiles(active)) return false;
    Promise.resolve().then(() => env.navigator.storage?.persist?.()).catch(() => {});
    return true;
  } catch {
    return false;
  }
}

export const ready = prepareOffline(globalThis);
