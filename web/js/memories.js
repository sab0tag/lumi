// Книга спогадів: чесний перегляд того, що світ уже пам'ятає. Доступ до місцевості йде через canEnter(),
// а не з того, що про неї взагалі є запис у каталозі — зачинене місце не показує навіть "ще не записано".
import * as Save from './save.js';
import { MEMORIES } from './world.js';
import { MEMORIES as FOREST_MEMORIES } from './forest-world.js';
import { MEMORIES as LAKE_MEMORIES } from './lake-world.js';
import { MEMORIES as VILLAGE_MEMORIES } from './village-world.js';
import { MEMORIES as ISLES_MEMORIES } from './isles-world.js';
import { MEMORIES as NIGHT_MEMORIES } from './night-world.js';
import { nightState } from './night.js';
import { islesState } from './isles.js';
import { villageState } from './village.js';
import { lakeState } from './lake.js';
import { PLACES } from './catalog.js';
import { placeState } from './site-access.js';

const $ = (id) => document.getElementById(id), esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const LABEL = { valley: 'Відкрито', locked: 'Зачинено', seen: 'Бачили', done: 'Пройдено', 'next-in-order': 'Відкрито', 'guest-locked': 'Зачинено на прогулянці' };

/** Де вже є справжні записані спогади: долина (world.js), ліс (forest-world.js), озеро, селище, архіпелаг і ніч. Решта мап — ще
 * макети, без записаних спогадів. Чесно про це кажемо. found() читає прапорець саме з того сховища,
 * де мапа тримає свій прогрес — у долини це спільний профіль, у озера — власний lumi.lake.v1. */
const RECORDED = {
  valley: { list: MEMORIES, found: () => { const ids = Save.load().memories; return (i) => ids.includes(i); } },
  forest: { list: FOREST_MEMORIES, found: () => { const flags = Save.loadForest().memories; return (i) => flags[i] === 1; } },
  night: { list: NIGHT_MEMORIES, found: () => { const flags = Save.loadMap('night', nightState).memories; return (i) => flags[i] === 1; } },
  isles: { list: ISLES_MEMORIES, found: () => { const flags = Save.loadMap('isles', islesState).memories; return (i) => flags[i] === 1; } },
  village: { list: VILLAGE_MEMORIES, found: () => { const flags = Save.loadMap('village', villageState).memories; return (i) => flags[i] === 1; } },
  lake: { list: LAKE_MEMORIES, found: () => { const flags = Save.loadMap('lake', lakeState).memories; return (i) => flags[i] === 1; } },
};
function body(id) {
  if (id === 'heart') return placeState(id).reason === 'done'
    ? '<div class="mem"><b>Фінал Книги I</b><p>Шість голосів стали піснею. Іскра згадала, що вона — голос Великого Дерева.</p></div>'
    : '<p class="mem empty">Збери шість голосів і заспівай у Серці світу.</p>';
  const rec = RECORDED[id];
  if (!rec) return `<p class="mem empty">У цьому місці спогади ще не записані: тут поки лише чернетка мапи.</p>`;
  const found = rec.found();
  return rec.list.map((m, i) => (found(i) ? `<div class="mem"><b>${esc(m.title)}</b><p>${esc(m.text)}</p></div>` : `<div class="mem empty">Спогад №${i + 1} ще не знайдено.</div>`)).join('');
}

const only = new URLSearchParams(location.search).get('place'), filtered = PLACES.some((p) => p.id === only), list = filtered ? PLACES.filter((p) => p.id === only) : PLACES;
const intro = filtered ? '<p class="note"><a href="memories.html">← Уся книга спогадів</a></p>' : '';

$('places').innerHTML = intro + list.map((p) => {
  const { allowed, reason } = placeState(p.id);
  return `<div class="place${allowed ? '' : ' locked'}"><h2>${esc(p.name)}<span class="state">${LABEL[reason] ?? reason}</span></h2>${allowed ? body(p.id) : '<p class="note">Спершу туди треба дійти дорогою зі світу.</p>'}</div>`;
}).join('');
