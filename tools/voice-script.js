// Сценарій озвучення: усі репліки, які варто записати, з кодом файлу й настроєм.
// node tools/voice-script.js            — оновити docs/1.2/voice-script.md
// node tools/voice-script.js --collect  — знайти записи <код>.mp3 у web/assets/voice і скласти lines.json
import fs from 'node:fs';
import { FRIENDS } from '../web/js/chapter.js';
import { INTRO, MEMORIES } from '../web/js/world.js';
import { stoneWoke, STONE_GOAL, GATE_GOAL, GATE_OPEN } from '../web/js/texts.js';
import { spoken, lineId } from '../web/js/voice.js';
const MOOD = { Рося: ['ніжно, трохи розгублено', 'лагідна підказка', 'щире здивування й радість'], Сплюша: ['жваво, по-дитячому, «угу» як совеня', 'пошепки, як таємницю', 'захват: уперше летить'], Клен: ['бадьоро, запрошує на свято', 'приязно, просто', 'тепло; після «заплющ очі» пауза'] };
export function voiceLines() {
  const out = [], add = (who, title, text, mood) => { const t = spoken(who ? '' : title, text); out.push({ id: lineId(who, t), who, text: t, mood }); };
  for (const F of FRIENDS) [F.ask, F.remind, F.thanks].forEach((x, i) => add(F.name, '', x, MOOD[F.name][i]));
  for (const F of FRIENDS) { add('', '', F.meet, 'спокійно, запрошує'); for (const n of [0, 1, 2]) add('', '', F.find(n), 'спокійно, підбадьорює'); add('', '', F.back, 'радісно'); }
  add('', INTRO.title, INTRO.text, 'початок казки, тихо й таємничо'); out.at(-1).say = `${INTRO.title}. ${INTRO.text}`; // тире лишаємо: воно дає паузу перед «ні»
  for (const m of MEMORIES) add('', m.title, m.text, 'казка на ніч, повільно');
  add('', 'Світ пам\'ятає', 'Зорі почули твою пісню', 'урочисто й тихо'); add('', 'Долина прокинулась', 'Кінець першого розділу. Твоя доброта лишилася тут назавжди', 'тепло, з усмішкою'); add('', 'Долина згадала все', 'Світлячки оселилися в кроні Великого Дерева. Дякую, що нікого не забуто', 'вдячно, тихо');
  // камінь може прокинутись і останнім, а підказка про крила різна для клавіш і дотику; тире лишаємо в записі заради паузи
  const keep = (title, text, mood) => { add('', title, text, mood); if (/[—–]/.test(text)) out.at(-1).say = title ? `${title}. ${text}` : text; };
  keep(...stoneWoke(0, false, false), 'диво щойно сталося'); keep(...stoneWoke(0, false, true), 'диво щойно сталося'); for (const i of [1, 2]) keep(...stoneWoke(i, false), 'диво щойно сталося'); for (const i of [0, 1, 2]) keep(...stoneWoke(i, true), 'урочисто, кличе вперед');
  for (const g of STONE_GOAL) keep('', g, 'спокійно, запрошує'); keep('', GATE_GOAL, 'таємничо, запрошує'); keep(...GATE_OPEN, 'тепло, з усмішкою');
  return out;
}
if (process.argv[1]?.endsWith('voice-script.js')) {
  const dir = new URL('../web/assets/voice/', import.meta.url), rows = voiceLines();
  if (process.argv.includes('--collect')) { const map = {}; for (const r of rows) if (fs.existsSync(new URL(r.id + '.mp3', dir))) map[r.id] = `assets/voice/${r.id}.mp3`; fs.writeFileSync(new URL('lines.json', dir), JSON.stringify(map, null, 1) + '\n'); console.log(`Записано ${Object.keys(map).length} з ${rows.length}`); for (const f of fs.readdirSync(dir)) if (f.endsWith('.mp3') && !map[f.slice(0, -4)]) console.log('Немає такої репліки, запис зайвий:', f); }
  else { const md = `# Сценарій озвучення\n\nФайл складає \`node tools/voice-script.js\`; тексти правимо в коді, не тут. Реплік: ${rows.length}, символів: ${rows.reduce((a, r) => a + r.text.length, 0)}.\n\n## Ролі\n\n- **Рося** — маленька, ніжна, говорить неквапом.\n- **Сплюша** — совеня, найменша й найжвавіша.\n- **Клен** — старший приятель, теплий і веселий.\n- **Оповідач** — спокійний голос, що читає казку на ніч.\n\n## Технічні вимоги\n\nУкраїнська, моно, MP3 96–128 кбіт/с, 44,1 або 48 кГц, без музики й реверберації, тиша на краях до 0,1 с, гучність близько −18 LUFS. Ім'я файлу — код репліки, наприклад \`${rows[0].id}.mp3\`. Файли покласти в \`web/assets/voice\` і виконати \`node tools/voice-script.js --collect\`.\n\nПрава: потрібна письмова згода актора або ліцензія сервісу на комерційне використання в грі.\n\n| Код | Хто | Настрій | Текст |\n|---|---|---|---|\n${rows.map((r) => `| ${r.id} | ${r.who || 'Оповідач'} | ${r.mood} | ${r.text} |`).join('\n')}\n`; fs.writeFileSync(new URL('../docs/1.2/voice-script.md', import.meta.url), md); console.log(`Реплік: ${rows.length}`); }
}
