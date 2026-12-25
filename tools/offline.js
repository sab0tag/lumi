// Перелік файлів гри для роботи без мережі: node tools/offline.js — оновити web/sw.js; --check — лише перевірити.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
const WEB = fileURLToPath(new URL('../web/', import.meta.url)), SW = path.join(WEB, 'sw.js');
const SKIP = /(^|\/)\.|^sw\.js$|^(lab|models)\.html$|^js\/(lab|bench)\.js$|^assets\/proto-(?!(oak|trees|cliff)(-lo)?\.glb)/; // лабораторія й проби гравцеві не потрібні
export function block() {
  const files = fs.readdirSync(WEB, { recursive: true }).map((f) => f.split(path.sep).join('/')).filter((f) => !SKIP.test(f) && fs.statSync(WEB + f).isFile()).sort(), h = createHash('sha256');
  for (const f of files) h.update(f).update(fs.readFileSync(WEB + f));
  return `/* files:start */\nconst VERSION = '${h.digest('hex').slice(0, 12)}';\nconst FILES = ${JSON.stringify(files, null, 1)};\n/* files:end */`;
}
const RE = /\/\* files:start \*\/[\s\S]*?\/\* files:end \*\//;
export const fresh = () => fs.readFileSync(SW, 'utf8').match(RE)[0] === block();
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--check')) { if (!fresh()) { console.error('Перелік застарів: npm run offline'); process.exit(1); } }
  else { const b = block(); fs.writeFileSync(SW, fs.readFileSync(SW, 'utf8').replace(RE, () => b)); console.log(b.split('\n')[1]); }
}
