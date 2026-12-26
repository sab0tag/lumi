// Справжній Chrome без вікна через DevTools: знімки, заміри, перевірки. Без залежностей (Node 22+).
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, extname, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
const BIN = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const TYPE = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/json', '.glb': 'model/gltf-binary', '.mp3': 'audio/mpeg', '.woff2': 'font/woff2', '.png': 'image/png' };
const WEB = fileURLToPath(new URL('../web', import.meta.url));
/** Роздає теку гри на вільному порту. */
export async function serve(dir = WEB) {
  const s = createServer(async (q, r) => { try { let p = normalize(decodeURIComponent(new URL(q.url, 'http://x').pathname)); if (p.endsWith('/')) p += 'index.html'; const b = await readFile(join(dir, p)); r.writeHead(200, { 'content-type': TYPE[extname(p)] || 'application/octet-stream', 'cache-control': 'no-store' }); r.end(b); } catch { r.writeHead(404); r.end(); } });
  await new Promise((k) => s.listen(0, '127.0.0.1', k)); return { url: `http://127.0.0.1:${s.address().port}/`, close: () => s.close() };
}
/** visible: true — справжнє вікно з вертикальною синхронізацією, для замірів частоти кадрів. */
export async function launch({ visible = false, uncapped = false } = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'lumi-chrome-')), args = [`--user-data-dir=${dir}`, '--remote-debugging-port=0', '--no-first-run', '--no-default-browser-check', '--mute-audio', ...(process.platform === 'darwin' ? ['--use-angle=metal'] : ['--use-angle=swiftshader']), '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=1280,800', '--autoplay-policy=no-user-gesture-required', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'];
  if (!visible) args.push('--headless=new'); if (uncapped) args.push('--disable-gpu-vsync', '--disable-frame-rate-limit');
  const proc = spawn(BIN, [...args, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const ws = await new Promise((ok, no) => { let b = ''; const t = setTimeout(() => no(new Error('Chrome не запустився\n' + b)), 20000); proc.stderr.on('data', (d) => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) { clearTimeout(t); ok(m[0]); } }); proc.on('error', no); });
  const sock = new WebSocket(ws); await new Promise((k) => { sock.onopen = k; }); let id = 0; const wait = new Map(), subs = [];
  sock.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id) { const w = wait.get(m.id); wait.delete(m.id); m.error ? w.no(new Error(m.error.message)) : w.ok(m.result); } else subs.forEach((f) => f(m)); };
  const send = (method, params = {}, sessionId) => new Promise((ok, no) => { wait.set(++id, { ok, no }); sock.send(JSON.stringify({ id, method, params, sessionId })); });
  return {
    async page(url, { w = 1280, h = 720, dpr = 1, touch = false, init = '' } = {}) {
      const { browserContextId } = await send('Target.createBrowserContext'), { targetId } = await send('Target.createTarget', { url: 'about:blank', browserContextId }), { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true }), S = (m, p) => send(m, p, sessionId), errors = [];
      subs.push((m) => { if (m.sessionId !== sessionId) return; if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails.exception?.description ?? m.params.exceptionDetails.text); if (m.method === 'Runtime.consoleAPICalled' && m.params.type === 'error') errors.push(m.params.args.map((a) => a.value ?? a.description).join(' ')); });
      await S('Runtime.enable'); await S('Page.enable'); await S('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: dpr, mobile: touch }); if (touch) await S('Emulation.setTouchEmulationEnabled', { enabled: true });
      if (init) await S('Page.addScriptToEvaluateOnNewDocument', { source: init }); await S('Page.navigate', { url });
      const P = {
        errors, async eval(code) { const r = await S('Runtime.evaluate', { expression: `(async()=>{${code}})()`, awaitPromise: true, returnByValue: true }); if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text); return r.result.value; },
        async until(code, ms = 60000) { const t = Date.now(); for (;;) { if (await P.eval(`return !!(${code})`).catch(() => false)) return; if (Date.now() - t > (errors.length ? 5000 : ms)) throw new Error('не дочекались: ' + code + '\n' + errors.join('\n')); await new Promise((k) => setTimeout(k, 150)); } },
        async shot(file) { const { writeFile } = await import('node:fs/promises'), jpg = file.endsWith('.jpg'), r = await S('Page.captureScreenshot', { format: jpg ? 'jpeg' : 'png', ...(jpg ? { quality: 88 } : {}) }); await writeFile(file, Buffer.from(r.data, 'base64')); },
        close: () => send('Target.disposeBrowserContext', { browserContextId }), send: S,
      }; return P;
    },
    async close() { sock.close(); proc.kill(); await new Promise((k) => (proc.exitCode !== null || proc.signalCode ? k() : proc.on('exit', k))); await rm(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {}); },
  };
}
