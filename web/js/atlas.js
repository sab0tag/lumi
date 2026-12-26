// Мапа світу: сім місцевостей і дорога між ними. Без рушія, тож відкривається одразу; малюнки — прості SVG.
import * as Save from './save.js';
import { road, atlas, current } from './road.js';
import { placeById } from './catalog.js';
import { ready } from './offline.js';
const $ = (id) => document.getElementById(id), at = new URLSearchParams(location.search).get('at');
// місця у відсотках екрана: [широкий екран, високий екран]
const SPOT = { valley: [[12, 71], [27, 86.5]], forest: [[27, 41], [72, 76.5]], lake: [[43, 73], [28, 66]], village: [[56, 40], [73, 56]], isles: [[71, 73], [28, 45.5]], night: [[82, 39], [72, 35.5]], heart: [[91, 75], [30, 25]] };
const isle = (grass, light, rock = '#6a5a86', dark = '#544672') => `<path fill="${rock}" d="M24 94c14 8 22 26 46 36 16 6 20 14 31 14s14-9 26-16c25-13 38-22 50-34z"/><path fill="${dark}" d="M98 143c11 0 15-8 27-15 25-13 38-22 50-34h-54c-4 22-24 32-23 49z"/><ellipse cx="100" cy="93" rx="78" ry="15" fill="${grass}"/><ellipse cx="100" cy="89.500" rx="71" ry="11" fill="${light}"/>`;
const tree = (x, y, s, c, h, t = '#7a5a4c') => `<g transform="translate(${x} ${y}) scale(${s})"><path fill="${t}" d="M-6 0q4-14 2-30h8q-2 16 2 30z"/><path fill="${c}" d="M0-76c20 0 36 17 35 34C34-24 18-19 0-19S-34-24-35-42c-1-17 15-34 35-34z"/><path fill="${h}" d="M-5-70c13-2 25 7 26 17-10-6-29-6-41 4-1-11 5-19 15-21z"/></g>`;
const house = (x, y, s, roof) => `<g transform="translate(${x} ${y}) scale(${s})"><path fill="#f3dcc0" d="M-15 0q-3-14 1-24h28q4 10 1 24z"/><path fill="${roof}" d="M-27-20Q-20-48 0-50q20 2 27 30-27 9-54 0z"/><path fill="#8a5a3c" d="M-5 0v-11a5 5 0 0 1 10 0V0z"/><circle cx="-9" cy="-33" r="3" fill="#fff6dd"/><circle cx="9" cy="-37" r="4" fill="#fff6dd"/></g>`;
const LAND = {
  valley: isle('#7fb65c', '#a5d877') + tree(104, 92, 1.12, '#f39ac0', '#ffc3da') + '<ellipse cx="60" cy="93" rx="19" ry="5" fill="#7fd6f2"/><path fill="#8b86a6" d="M140 94q-2-20 6-22 8 2 6 22z"/>',
  forest: isle('#4f9468', '#74bb80') + tree(52, 90, 0.72, '#4a9a72', '#78c795') + tree(152, 91, 0.78, '#8f7cc9', '#b9a8ea') + '<g fill="#a9764f"><rect x="84" y="42" width="9" height="50" rx="4.500"/><rect x="95.500" y="24" width="10" height="70" rx="5"/><rect x="108" y="36" width="9" height="56" rx="4.500"/></g><g fill="#ffe3a1"><circle cx="88.500" cy="48" r="2.600"/><circle cx="100.500" cy="31" r="2.800"/><circle cx="112.500" cy="42" r="2.600"/></g>',
  lake: isle('#6fae8b', '#9ad6a4') + '<ellipse cx="100" cy="91" rx="57" ry="9" fill="#63c7e6"/><path fill="none" stroke="#d8cdea" stroke-width="10" d="M72 90a28 34 0 0 1 56 0"/><path fill="none" stroke="#d8cdea" stroke-width="8" opacity=".4" d="M74 93a26 6 0 0 0 52 0"/><g fill="#ff9fc6"><circle cx="56" cy="90" r="4"/><circle cx="145" cy="92" r="4"/></g>',
  village: isle('#8a9f5c', '#b9c878') + house(66, 92, 1.05, '#c9586f') + house(136, 93, 0.9, '#6f63c4') + '<path stroke="#5a4668" stroke-width="4" d="M101 94V50"/><circle cx="101" cy="45" r="15" fill="#ffd778" opacity=".35"/><circle cx="101" cy="45" r="8" fill="#ffe9a8"/>',
  isles: `<g transform="translate(-14 58) scale(.42)">${isle('#7fb65c', '#a5d877')}</g><g transform="translate(130 26) scale(.4)">${isle('#7fb65c', '#a5d877')}</g><g transform="translate(24 16) scale(.76)">${isle('#7fb65c', '#a5d877')}</g><path fill="#f6e8d8" d="M90 86l5-42h12l5 42z"/><path fill="#c9586f" d="M92 46q9-14 18 0z"/><g stroke="#fff7e2" stroke-width="6" stroke-linecap="round"><path d="M101 47 78 32M101 47l15-23M101 47l23 15M101 47 86 70"/></g><path fill="none" stroke="#d9f1ff" stroke-width="3" stroke-linecap="round" d="M18 78q22-26 46-10M140 66q14 0 18-16"/>`,
  night: isle('#3f4f8f', '#5a6db5', '#40386e', '#322b5a') + '<circle cx="146" cy="30" r="13" fill="#fff3c4"/>' + tree(94, 92, 1, '#dfe6ff', '#ffffff', '#8f8ab8') + '<g fill="#7ff0e0"><circle cx="48" cy="88" r="4"/><circle cx="146" cy="90" r="5"/><circle cx="62" cy="94" r="3"/></g>',
  heart: isle('#b98a4a', '#e6c06a') + tree(100, 92, 1.2, '#ffd778', '#fff0b8') + '<path fill="#fff" d="M100 20q2.500 17 20 20-17.500 3-20 20-2.500-17-20-20 17.500-3 20-20z"/>',
};
const LOCK = (c, d) => `<svg class="badge" viewBox="0 0 48 56" aria-hidden="true"><path fill="none" stroke="#fff7e2" stroke-width="6" d="M13 27V18a11 11 0 0 1 22 0v9"/><rect x="4" y="24" width="40" height="30" rx="9" fill="${c}"/><circle cx="24" cy="36" r="4.500" fill="${d}"/><path stroke="${d}" stroke-width="4" stroke-linecap="round" d="M24 38v7"/></svg>`;
const LUMI = '<g transform="translate(34 42) scale(.62)"><g fill="#f6efff"><ellipse cx="21" cy="15" rx="6" ry="16" transform="rotate(-9 21 15)"/><ellipse cx="39" cy="15" rx="6" ry="16" transform="rotate(9 39 15)"/><circle cx="30" cy="38" r="16.500"/><ellipse cx="22" cy="77" rx="7" ry="3.600"/><ellipse cx="38" cy="77" rx="7" ry="3.600"/></g><path fill="#5b49c4" d="M19 50h22l7 26q-18 6-36 0z"/><g fill="#ffc4dc"><ellipse cx="21" cy="15" rx="2.600" ry="10.500" transform="rotate(-9 21 15)"/><ellipse cx="39" cy="15" rx="2.600" ry="10.500" transform="rotate(9 39 15)"/></g><g fill="#33205c"><circle cx="24" cy="38" r="2.600"/><circle cx="36" cy="38" r="2.600"/></g></g>';
const STATE = { done: 'Пройдено', on: 'Триває', open: 'Можна йти', shut: 'Зачинено', soon: 'Скоро' };
const places = atlas(Save.load(), road(), Save.isGuest() ? 'guest' : 'story'), here = places.find((p) => p.id === at && !['shut', 'soon'].includes(p.state)) ?? current(places);
$('isles').innerHTML = places.map((p, i) => `<li class="${p.state}" style="--d:${-i * 0.9}s"><button data-id="${p.id}" aria-label="${p.name}: ${STATE[p.state].toLowerCase()}"><span class="art"><svg class="land" viewBox="0 0 200 146" aria-hidden="true">${LAND[p.id]}${p === here ? LUMI : ''}</svg>${p.state === 'shut' ? LOCK('#ffc95f', '#6b4a1c') : p.state === 'soon' ? LOCK('#b9b3d6', '#4a4270') : ''}</span><span class="nm">${p.name}</span><span class="st">${STATE[p.state]}</span></button>${placeById(p.id) ? `<a class="mem" href="memories.html?place=${p.id}&from=atlas" aria-label="Спогади: ${p.name}">Спогади</a>` : ''}</li>`).join('');
const tip = (t) => { $('tip').textContent = t; }, li = [...$('isles').children]; tip('Торкнися острова, куди хочеш піти.');
/** Дорога: золота там, де вже можна йти, бліда — далі. */
function lay() {
  const w = innerWidth, h = innerHeight, k = w > h ? 0 : 1, c = places.map((p, i) => { const [x, y] = SPOT[p.id][k]; li[i].style.setProperty('--x', x + '%'); li[i].style.setProperty('--y', y + '%'); return [x * w / 100, y * h / 100]; });
  $('way').innerHTML = c.slice(1).map(([x, y], i) => { const [a, b] = c[i], on = !['shut', 'soon'].includes(places[i + 1].state), m = (a + x) / 2; return `<path d="M${a} ${b}C${k ? `${a} ${(b + y) / 2} ${x} ${(b + y) / 2}` : `${m} ${b} ${m} ${y}`} ${x} ${y}" fill="none" stroke="${on ? '#ffe08a' : '#ffffff'}" stroke-opacity="${on ? 1 : 0.4}" stroke-width="${on ? 7 : 5}" stroke-linecap="round" stroke-dasharray="1 17"/>`; }).join('');
}
lay(); addEventListener('resize', lay); addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
$('isles').onclick = (e) => {
  const b = e.target.closest('button'), p = places.find((q) => q.id === b?.dataset.id); if (!p) return; if (p.url && p.state !== 'shut') { location.href = p.url; return; }
  tip(p.state === 'soon' ? `Цей острів ще малюємо. ${p.tease}` : `Спершу пройди: ${p.after}.`); const l = b.parentElement; l.classList.remove('no'); void l.offsetWidth; l.classList.add('no');
};
$('back').onclick = () => { location.href = here.url; };
ready.then((ok) => { if (ok) $('off').textContent = 'Гру збережено на пристрої: працює і без мережі'; });
