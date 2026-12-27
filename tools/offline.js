// Перелік файлів гри для роботи без мережі: node tools/offline.js — оновити web/sw.js; --check — лише перевірити.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const WEB = fileURLToPath(new URL('../web/', import.meta.url)), SW = path.join(WEB, 'sw.js');
const SKIP = /(^|\/)\.|^sw\.js$|^(lab|models)\.html$|^js\/(lab|bench)\.js$|^assets\/proto-(?!(oak|trees|cliff)(-lo)?\.glb)/; // лабораторія й проби гравцеві не потрібні
const CLIENT = 'js/offline.js', stamp = /export const VERSION = '[a-f0-9]{12}';/;
function client(version) {
  const source = fs.readFileSync(WEB + CLIENT, 'utf8');
  if (!stamp.test(source)) throw new Error('Не знайдено мітки версії в ' + CLIENT);
  return source.replace(stamp, `export const VERSION = '${version}';`);
}
function build() {
  const files = fs.readdirSync(WEB, { recursive: true }).map((f) => f.split(path.sep).join('/')).filter((f) => !SKIP.test(f) && fs.statSync(WEB + f).isFile()).sort(), h = createHash('sha256');
  // Рахуємо версію з порожньою міткою, а цілісність — з остаточними байтами.
  const bytes = new Map(files.map((f) => [f, f === CLIENT ? client('000000000000') : fs.readFileSync(WEB + f)]));
  // Зміна самого worker також отримує окремий кеш, без циклу через згенерований блок.
  h.update(fs.readFileSync(SW, 'utf8').replace(RE, ''));
  for (const [f, data] of bytes) h.update(f).update(data);
  const version = h.digest('hex').slice(0, 12);
  bytes.set(CLIENT, client(version));
  const integrity = {};
  for (const [f, data] of bytes) integrity[f] = 'sha256-' + createHash('sha256').update(data).digest('base64');
  const block = `/* files:start */\nconst VERSION = '${version}';\nconst INTEGRITY = ${JSON.stringify(integrity, null, 1)};\n/* files:end */`;
  return { block, source: bytes.get(CLIENT) };
}
export const block = () => build().block;
const RE = /\/\* files:start \*\/[\s\S]*?\/\* files:end \*\//;
export const fresh = () => {
  const { block, source } = build();
  return fs.readFileSync(SW, 'utf8').match(RE)[0] === block && fs.readFileSync(WEB + CLIENT, 'utf8') === source;
};
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--check')) { if (!fresh()) { console.error('Перелік застарів: npm run offline'); process.exit(1); } }
  else { const { block: b, source } = build(); fs.writeFileSync(WEB + CLIENT, source); fs.writeFileSync(SW, fs.readFileSync(SW, 'utf8').replace(RE, () => b)); console.log(b.split('\n')[1]); }
}
