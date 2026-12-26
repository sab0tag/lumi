// Книга спогадів: чесний перегляд того, що світ уже пам'ятає. Доступ до місцевості йде через canEnter(),
// а не з того, що про неї взагалі є запис у каталозі — зачинене місце не показує навіть "ще не записано".
import * as Save from './save.js';
import { MEMORIES } from './world.js';
import { PLACES } from './catalog.js';
import { placeState } from './site-access.js';

const $ = (id) => document.getElementById(id), esc = (s) => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
const LABEL = { valley: 'Відкрито', locked: 'Зачинено', seen: 'Бачили', done: 'Пройдено', 'next-in-order': 'Відкрито', 'guest-locked': 'Зачинено на прогулянці' };

/** Долина має справжні спогади (world.js); решта мап — ще макети, без записаних спогадів. Чесно про це кажемо. */
function body(id) {
  if (id !== 'valley') return `<p class="mem empty">У цьому місці спогади ще не записані: тут поки лише чернетка мапи.</p>`;
  const S = Save.load();
  return MEMORIES.map((m, i) => (S.memories.includes(i) ? `<div class="mem"><b>${esc(m.title)}</b><p>${esc(m.text)}</p></div>` : `<div class="mem empty">Спогад №${i + 1} ще не знайдено.</div>`)).join('');
}

const only = new URLSearchParams(location.search).get('place'), filtered = PLACES.some((p) => p.id === only), list = filtered ? PLACES.filter((p) => p.id === only) : PLACES;
const intro = filtered ? '<p class="note"><a href="memories.html">← Уся книга спогадів</a></p>' : '';

$('places').innerHTML = intro + list.map((p) => {
  const { allowed, reason } = placeState(p.id);
  return `<div class="place${allowed ? '' : ' locked'}"><h2>${esc(p.name)}<span class="state">${LABEL[reason] ?? reason}</span></h2>${allowed ? body(p.id) : '<p class="note">Спершу туди треба дійти дорогою зі світу.</p>'}</div>`;
}).join('');
