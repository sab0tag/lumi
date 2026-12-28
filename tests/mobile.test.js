import test from 'node:test';
import assert from 'node:assert/strict';
import { runInNewContext } from 'node:vm';
import { readFileSync } from 'node:fs';
import { prepareOffline, VERSION } from '../web/js/offline.js';

const page = (name) => readFileSync(new URL('../web/' + name + '.html', import.meta.url), 'utf8');
const browser = (serviceWorker) => ({ isSecureContext: true, navigator: { serviceWorker }, document: { readyState: 'complete' } });

test('Без захищеного контексту, підтримки чи реєстрації не обіцяємо офлайн', async () => {
  let called = false;
  assert.equal(await prepareOffline({ ...browser({ register() { called = true; } }), isSecureContext: false }), false);
  assert.equal(called, false);
  assert.equal(await prepareOffline(browser()), false);
  assert.equal(await prepareOffline(browser({ register() { throw Error(); } })), false);
  assert.equal(await prepareOffline(browser({ async register() { throw Error(); } })), false);
  assert.doesNotMatch(page('site').split('<footer>')[1].split('</footer>')[0], /офлайн|без мережі/);
});

test('Чекаємо на підтвердження кешу від активного worker', async () => {
  for (const [answer, ok] of [
    [{ version: VERSION, complete: true }, true],
    [{ version: VERSION, complete: false }, false],
    [{ version: 'previous', complete: true }, false],
    [true, false], [false, false],
  ]) {
    let reply;
    const active = { postMessage(type, [port]) {
      assert.equal(type, 'offline-ready');
      reply = () => { port.postMessage(answer); port.close(); };
    } };
    const ready = prepareOffline(browser({ register() {}, ready: Promise.resolve({ active }) }));
    assert.equal(await Promise.race([ready, new Promise((resolve) => setImmediate(resolve, 'pending'))]), 'pending');
    reply();
    assert.equal(await ready, ok);
  }
});

test('Зони дотику та вихід за межами прокручуваної частини меню', () => {
  for (const [name, selector] of [['atlas', '#site'], ['atlas', '.mem'], ['memories', 'header a']]) {
    assert.match(page(name).split(selector + '{')[1].split('}')[0], /min-height:44px/);
  }
  assert.match(page('index'), /id="resume".*<div id="menuBody">/);
  assert.match(page('index'), /#menuBody\{[^}]*overflow:auto/);
});

test('сервіс-воркер відповідає на offline-ready за фактичним вмістом кешу', async () => {
  const handlers = {}, scope = 'https://example.org/game/';
  const self = { registration: { scope }, addEventListener(type, fn) { handlers[type] = fn; } };
  const entries = new Map();
  const cache = {
    async match(url) {
      const bytes = entries.get(url);
      return bytes && new Response(bytes);
    },
    async addAll() {}, // Навіть успішний виклик не гарантує, що кеш став повним.
  };
  const files = runInNewContext(readFileSync(new URL('../web/sw.js', import.meta.url), 'utf8') + '\nFILES.slice()', {
    self, URL, Request, Response, crypto, btoa, caches: { open: async () => cache },
  });
  for (const f of files) entries.set(new URL(f, scope).href, readFileSync(new URL('../web/' + f, import.meta.url)));
  async function check(expected) {
    let reply, pending;
    handlers.message({ data: 'offline-ready', ports: [{ postMessage(value) { reply = value; } }], waitUntil(p) { pending = p; } });
    await pending;
    assert.equal(reply.version, VERSION);
    assert.equal(reply.complete, expected);
  }
  await check(true);
  for (const file of ['js/main.js', 'site.html', files.at(-1)]) {
    const url = new URL(file, scope).href, original = entries.get(url);
    entries.delete(url);
    await check(false);
    entries.set(url, new Uint8Array());
    await check(false);
    entries.set(url, original);
  }
  await check(true);
});
