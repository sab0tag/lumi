// Записує репліки через ElevenLabs. Ключ беремо лише зі змінної середовища; у файли й журнал він не потрапляє.
// ELEVENLABS_API_KEY=… node tools/voice-make.js --voices           — які голоси є в акаунті
// ELEVENLABS_API_KEY=… node tools/voice-make.js --try              — по одній репліці на роль, щоб послухати
// ELEVENLABS_API_KEY=… node tools/voice-make.js                    — усі, яких іще немає; --only=код,код — перезаписати вибрані
// Голоси ролей: tools/voice-cast.json — { "Рося": "voice_id", "Сплюша": …, "Клен": …, "Оповідач": … }
import fs from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { voiceLines } from './voice-script.js';
const API = 'https://api.elevenlabs.io', MODEL = 'eleven_v4', DIR = new URL('../web/assets/voice/', import.meta.url), CAST = new URL('voice-cast.json', import.meta.url);
/** Тон задають теги моделі; вони не вимовляються. */
export const tag = (r) => ({ 'ніжно, трохи розгублено': '[softly]', 'лагідна підказка': '[gently]', 'щире здивування й радість': '[delighted]', 'жваво, по-дитячому, «угу» як совеня': '[playful]', 'пошепки, як таємницю': '[whispering]', 'захват: уперше летить': '[excited]', 'бадьоро, запрошує на свято': '[cheerful]', 'приязно, просто': '[warmly]', 'тепло; після «заплющ очі» пауза': '[warmly]', 'казка на ніч, повільно': '[storytelling, slowly]', 'радісно': '[happy]' }[r.mood] ?? '[calm, warm]');
export const request = (r, voice) => ({ url: `${API}/v1/text-to-speech/${encodeURIComponent(voice)}?output_format=mp3_44100_128`, body: { text: `${tag(r)} ${r.text}`, model_id: MODEL, language_code: 'uk', voice_settings: { stability: r.who ? 0.4 : 0.55, similarity_boost: 0.75 }, seed: parseInt(r.id, 36) % 4294967295 } });
export const plan = (rows, { have = () => false, only = [], sample = false } = {}) => { const seen = new Set(); return rows.filter((r) => (only.length ? only.includes(r.id) : sample ? !seen.has(r.who) && seen.add(r.who) : !have(r.id))); };
async function main() {
  const key = process.env.ELEVENLABS_API_KEY; if (!key) { console.error('Потрібна змінна ELEVENLABS_API_KEY'); process.exit(1); } const headers = { 'xi-api-key': key };
  if (process.argv.includes('--voices')) { const q = await fetch(`${API}/v2/voices?page_size=100`, { headers }); if (!q.ok) throw Error(`Список голосів: ${q.status}`); for (const v of (await q.json()).voices) console.log(v.voice_id, v.name, Object.values(v.labels ?? {}).join(', ')); return; }
  if (!fs.existsSync(CAST)) { console.error('Немає tools/voice-cast.json: вкажи голос для кожної ролі'); process.exit(1); } const cast = JSON.parse(fs.readFileSync(CAST, 'utf8'));
  const only = (process.argv.find((a) => a.startsWith('--only=')) ?? '').slice(7).split(',').filter(Boolean), rows = plan(voiceLines(), { have: (id) => fs.existsSync(new URL(id + '.mp3', DIR)), only, sample: process.argv.includes('--try') });
  const lost = [...new Set(rows.map((r) => r.who || 'Оповідач'))].filter((w) => !cast[w]); if (lost.length) { console.error('Немає голосу для:', lost.join(', ')); process.exit(1); }
  console.log(`Записую ${rows.length} реплік, символів: ${rows.reduce((a, r) => a + request(r, 'x').body.text.length, 0)}`);
  for (const r of rows) { const { url, body } = request(r, cast[r.who || 'Оповідач']), q = await fetch(url, { method: 'POST', headers: { ...headers, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); if (!q.ok) { console.error(`${r.id}: ${q.status} ${(await q.text()).slice(0, 300)}`); process.exitCode = 1; break; } fs.writeFileSync(new URL(r.id + '.mp3', DIR), Buffer.from(await q.arrayBuffer())); console.log('✓', r.id, r.who || 'Оповідач'); }
  execFileSync(process.execPath, [fileURLToPath(new URL('voice-script.js', import.meta.url)), '--collect'], { stdio: 'inherit' });
}
if (process.argv[1]?.endsWith('voice-make.js')) await main();
