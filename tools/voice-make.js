// Записує репліки через ElevenLabs. Ключ беремо лише зі змінної середовища; у файли й журнал він не потрапляє.
// node tools/voice-make.js --key                                   — спитати ключ (на екрані його не видно), перевірити й зберегти в ~/.lumi.env, поза репозиторієм
// node tools/voice-make.js --check                                 — чи ключ робочий, який тариф і скільки лишилося
// ELEVENLABS_API_KEY=… node tools/voice-make.js --voices           — які голоси є в акаунті
// ELEVENLABS_API_KEY=… node tools/voice-make.js --try              — по одній репліці на роль, щоб послухати
// ELEVENLABS_API_KEY=… node tools/voice-make.js                    — усі, яких іще немає; --only=код,код — перезаписати вибрані
// node tools/voice-make.js --level                                 — вирівняти гучність усіх записів (потрібен ffmpeg)
// Голоси ролей: tools/voice-cast.json — { "Рося": "voice_id", "Сплюша": …, "Клен": …, "Оповідач": … }
import fs from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { voiceLines } from './voice-script.js';
const API = 'https://api.elevenlabs.io', MODEL = 'eleven_v4', DIR = new URL('../web/assets/voice/', import.meta.url), CAST = new URL('voice-cast.json', import.meta.url);
/** Тон задають теги моделі; вони не вимовляються. */
export const tag = (r) => ({ 'ніжно, трохи розгублено': '[softly]', 'лагідна підказка': '[gently]', 'щире здивування й радість': '[delighted]', 'жваво, по-дитячому, «угу» як совеня': '[playful]', 'пошепки, як таємницю': '[whispering]', 'захват: уперше летить': '[excited]', 'бадьоро, запрошує на свято': '[cheerful]', 'приязно, просто': '[warmly]', 'тепло; після «заплющ очі» пауза': '[warmly]', 'казка на ніч, повільно': '[storytelling, slowly]', 'радісно': '[happy]', 'диво щойно сталося': '[amazed, softly]', 'урочисто, кличе вперед': '[warmly, inspiring]', 'таємничо, запрошує': '[mysteriously, gently]', 'початок казки, тихо й таємничо': '[storytelling, softly]' }[r.mood] ?? '[calm, warm]');
export const request = (r, voice) => ({ url: `${API}/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, body: { text: `${tag(r)} ${r.say ?? r.text}`, model_id: MODEL, language_code: 'uk', voice_settings: { stability: r.who ? 0.4 : 0.55, similarity_boost: 0.75 }, seed: parseInt(r.id, 36) % 4294967295 } });
export const plan = (rows, { have = () => false, only = [], sample = false } = {}) => { const seen = new Set(); return rows.filter((r) => (only.length ? only.includes(r.id) : sample ? !seen.has(r.who) && seen.add(r.who) : !have(r.id))); };
/** Ключ зі змінної або з файлу на зразок .env. */
export const parseKey = (text) => /^\s*(?:export\s+)?ELEVENLABS_API_KEY\s*=\s*["']?([^\s"']+)/m.exec(text ?? '')?.[1] ?? '';
const HOME_ENV = path.join(os.homedir(), '.lumi.env');
const findKey = () => { if (process.env.ELEVENLABS_API_KEY) return process.env.ELEVENLABS_API_KEY.trim(); try { return parseKey(fs.readFileSync(HOME_ENV, 'utf8')); } catch { return ''; } };
/** Прибирає з вставленого тексту службові коди термінала, лапки, пробіли й назву змінної. */
export const cleanKey = (text) => { const t = String(text ?? '').replace(/\x1b\[[0-9;?]*[~A-Za-z]/g, '').trim(); return parseKey(t) || t.replace(/[\s"']/g, ''); };
/** Чи придатний ключ: false лише коли сервіс його не прийняв. */
async function check(headers) {
  const q = await fetch(`${API}/v1/user/subscription`, { headers }), b = await q.json().catch(() => ({})); if (q.ok) { console.log(`Ключ робочий. Тариф: ${b.tier}, стан: ${b.status}, лишилося символів: ${b.character_limit - b.character_count}`); return true; }
  const why = String(b.detail?.status ?? b.detail?.code ?? q.status), scoped = /permission/.test(why); console.log(scoped ? 'Ключ справжній, але не має дозволу читати тариф. Для запису потрібні дозволи Text to Speech і Voices (read).' : `Ключ не прийнято: ${why}`); if (!scoped) process.exitCode = 1; return scoped;
}
/** Читає рядок, не показуючи його; працює і в терміналі, і через конвеєр. */
const secret = (ask) => new Promise((done) => {
  const i = process.stdin; let t = ''; process.stdout.write(ask); if (i.isTTY) i.setRawMode(true); i.setEncoding('utf8');
  const end = () => { if (i.isTTY) i.setRawMode(false); i.pause(); i.removeAllListeners('data'); process.stdout.write('\n'); done(t); };
  i.on('data', (d) => { for (const c of d) { if (c === '\x03') { t = ''; return end(); } if (c === '\r' || c === '\n') { if (t.trim()) return end(); } else if (c === '\x7f') t = t.slice(0, -1); else t += c; } }); i.on('end', end);
});
async function askKey() {
  const key = cleanKey(await secret('Встав ключ ElevenLabs і натисни Enter (на екрані нічого не з\'явиться): ')); if (!/^[\x21-\x7e]+$/.test(key)) { console.error('Ключ порожній або з зайвими символами, нічого не збережено'); process.exitCode = 1; return; }
  if (!(await check({ 'xi-api-key': key }))) { console.error('Не збережено.'); return; } fs.writeFileSync(HOME_ENV, `ELEVENLABS_API_KEY=${key}\n`, { mode: 0o600 }); fs.chmodSync(HOME_ENV, 0o600); console.log('Збережено в ~/.lumi.env');
}
/** Голоси різняться гучністю до 19 дБ: зводимо кожен запис до −18 LUFS, моно. Без ffmpeg лишаємо як є. */
export const gain = (log, to = -18) => { const m = [...String(log).matchAll(/^\s+I:\s+(-?[\d.]+) LUFS/gm)].at(-1); return m && +m[1] > -60 ? Math.round((to - m[1]) * 100) / 100 : null; };
function level(file) {
  const m = spawnSync('ffmpeg', ['-hide_banner', '-i', file, '-af', 'ebur128', '-f', 'null', '-'], { encoding: 'utf8' }); if (m.error) return '(немає ffmpeg, гучність не вирівняно)'; const g = gain(m.stderr); if (g === null) return '(гучність не виміряно)';
  const tmp = file + '.tmp.mp3', q = spawnSync('ffmpeg', ['-v', 'error', '-y', '-i', file, '-af', `volume=${g}dB,alimiter=limit=0.84:level=false`, '-ac', '1', '-ar', '44100', '-b:a', '96k', tmp]); if (q.status !== 0) { fs.rmSync(tmp, { force: true }); return '(гучність не вирівняно)'; } fs.renameSync(tmp, file); return `${g > 0 ? '+' : ''}${g} дБ`;
}
if (process.argv[1]?.endsWith('voice-make.js') && process.argv.includes('--level')) { for (const f of fs.readdirSync(DIR)) if (f.endsWith('.mp3')) console.log(f, level(fileURLToPath(new URL(f, DIR)))); process.exit(); }
async function main() {
  if (process.argv.includes('--key')) return askKey();
  const key = findKey(); if (!key) { console.error('Ключа немає: ні змінної ELEVENLABS_API_KEY, ні файлу ~/.lumi.env. Додати: node tools/voice-make.js --key'); process.exit(1); } const headers = { 'xi-api-key': key };
  if (process.argv.includes('--check')) { await check(headers); return; }
  if (process.argv.includes('--voices')) { const q = await fetch(`${API}/v2/voices?page_size=100`, { headers }); if (!q.ok) throw Error(`Список голосів: ${q.status}`); for (const v of (await q.json()).voices) console.log(v.voice_id, v.name, Object.values(v.labels ?? {}).join(', ')); return; }
  if (!fs.existsSync(CAST)) { console.error('Немає tools/voice-cast.json: вкажи голос для кожної ролі'); process.exit(1); } const cast = JSON.parse(fs.readFileSync(CAST, 'utf8'));
  const only = (process.argv.find((a) => a.startsWith('--only=')) ?? '').slice(7).split(',').filter(Boolean), rows = plan(voiceLines(), { have: (id) => fs.existsSync(new URL(id + '.mp3', DIR)), only, sample: process.argv.includes('--try') });
  const lost = [...new Set(rows.map((r) => r.who || 'Оповідач'))].filter((w) => !cast[w]); if (lost.length) { console.error('Немає голосу для:', lost.join(', ')); process.exit(1); }
  console.log(`Записую ${rows.length} реплік, символів: ${rows.reduce((a, r) => a + request(r, 'x').body.text.length, 0)}`);
  let stop = false; const queue = [...rows], one = async (r) => {
    const { url, body } = request(r, cast[r.who || 'Оповідач']), q = await fetch(url, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    if (!q.ok) { stop = true; console.error(`${r.id}: ${q.status} ${(await q.text()).slice(0, 300)}`); process.exitCode = 1; return; } const out = fileURLToPath(new URL(r.id + '.mp3', DIR)); fs.writeFileSync(out, Buffer.from(await q.arrayBuffer())); console.log('✓', r.id, r.who || 'Оповідач', level(out));
  };
  await Promise.all([0, 1].map(async () => { while (queue.length && !stop) await one(queue.shift()); }));
  execFileSync(process.execPath, [fileURLToPath(new URL('voice-script.js', import.meta.url)), '--collect'], { stdio: 'inherit' });
}
if (process.argv[1]?.endsWith('voice-make.js')) await main();
