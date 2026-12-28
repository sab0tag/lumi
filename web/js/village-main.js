// Четверта мапа: Селище згаслих ліхтарів. Правила — у village.js, вигляд — у village-view.js, решта — спільна обв'язка map-shell.js.
import { VILLAGE } from './mission.js';
import * as W from './village-world.js';
import { createVillage, villageState, FLAME, FLOWERS } from './village.js';
import { buildVillage } from './village-view.js';
import { runMap } from './map-shell.js';
import { withKits } from './lush.js';
import { VALE } from './lighting.js';
import * as A from './audio.js';
const FOUND = ['Кругле віконце! Десь на стіні є такий самий обрис.', 'Зірка-ліхтарик! Котрій хатинці бракує зірки?', 'Квітник зовсім засох. Спершу напій його з криниці.', 'Теплий вогник! Неси його до великого ліхтаря.'];
const LIT = ['У віконці світло! Їжачки вдома.', 'Зірка сяє над дверима. Білченята вдома!', 'Квіти розцвіли під вікном. Лисенята вдома!', 'Великий ліхтар прокинувся! Світло біжить вулицею.'];
/** Не туди — це жарт хатинки, а не помилка: [річ][хатинка]. */
const FUNNY = [['', 'Віконце замість зірки? Хатинці лоскотно!', 'Віконце під віконцем? Хатинка сміється.'], ['Зірка вислизає з круглого віконця. Хи-хи!', '', 'Зірки в квітнику не ростуть. Хатинка сміється.'], ['Квіти лоскочуть хатинку. Апчхи!', 'Квітник над дверима? Хатинка аж гойдається.', '']];
const NOTES = [62, 66, 69, 74], warm = (i) => NOTES.map((n) => n + [0, 2, 4, 0][i]);
/** Хмаринка біля стіни показує форму, якої бракує. */
const wish = (X, i, form, sec = 3.4) => { const h = W.HOUSES[i], s = Math.sin(h.yaw), c = Math.cos(h.yaw); X.view.bubble(form, sec, { x: h.slot.x + c * 1.15, y: h.y + 2, z: h.slot.z - s * 1.15 }); };
function react(X, e) {
  const { P, G, view, say, after } = X, p = { x: P.x, y: P.y, z: P.z };
  if (e.kind === 'take' || e.kind === 'swap') { A.bell(NOTES[e.i] + 12, 0.18, 0, 1.2); A.bell(NOTES[e.i] + 19, 0.09, 0.08, 1); view.ring(p.x, p.y, p.z, '#fff3c4', 2.4); X.once('take' + e.i + (e.i === FLOWERS && G.wet), e.i === FLOWERS && G.wet ? 'Квіти вже напоєні. Під котрим вікном порожньо?' : FOUND[e.i], 5); if (e.i === FLOWERS && !G.wet) { view.bubble(4, 4, FLOWERS); X.aim({ x: W.WELL.x, y: p.y + 2.6, z: W.WELL.z }, 1.2); } }
  if (e.kind === 'drop') { A.landing('path', 6); const q = G.parts[e.i]; view.ring(q.x, W.terrainRaw(q.x, q.z), q.z, '#cfd8ff', 1.8); X.once('drop', 'Річ почекає тут. Нічого не загубиться.', 4); }
  if (e.kind === 'fill') { A.sfx.splash(); [0.15, 0.4, 0.65].forEach((s, k) => after(s, () => { view.burst(P.x, P.y + 3.1, P.z, '#8fdcff', 9, 2.2, 1.1); A.bell(78 + k * 3, 0.1, 0, 0.8); })); say('Буль-буль! Квіти ожили. Тепер неси їх до віконця.', 5); }
  if (e.kind === 'wrong' || e.kind === 'dry') {
    view.attempt(e.i, e.slot); view.shiver(e.slot); after(0.35, () => { A.sfx.babble(74); }); after(0.6, () => { A.sfx.babble(78); }); after(0.95, () => { A.miss(74); const h = W.HOUSES[e.slot]; view.burst(h.slot.x, h.slot.y, h.slot.z, '#e8ddff', 12, 2.6, 2); });
    say(e.kind === 'dry' ? 'Квіти засохли й сумують. Їм потрібна вода з криниці.' : FUNNY[e.i][e.slot], 5); after(1, () => { if (e.kind === 'dry') { view.bubble(4, 4, FLOWERS); X.aim({ x: W.WELL.x, y: P.y + 2.6, z: W.WELL.z }, 1.2); } else wish(X, e.slot, e.slot); });
  }
  if (e.kind === 'lit') {
    A.sfx.bloom(warm(e.i)); say(LIT[e.i], 6);
    if (e.i < FLAME) { const h = W.HOUSES[e.i]; view.burst(h.slot.x, h.slot.y, h.slot.z, '#ffd98a', 26, 4.5, 2.6); view.ring(h.door.x, h.y, h.door.z, '#ffd98a', 6); after(1.6, () => A.sfx.chirp());
      if (e.homes === 3) after(5.5, () => { A.sfx.memory(); view.call(7); view.ring(W.WELL.x, W.terrainRaw(W.WELL.x, W.WELL.z), W.WELL.z, '#ffd98a', 9); X.aim({ x: W.WELL.x, y: P.y + 4, z: W.WELL.z }, 2.5); say('У криниці щось засяяло! Поглянь, що там.', 6); }); }
    else { view.spread(); const y = W.terrainRaw(0, 0); view.burst(0, y + 5, 0, '#ffd98a', 40, 6, 5); view.ring(0, y, 0, '#ffd98a', 22); after(1, () => view.ring(0, y, 0, '#ffd98a', 40)); after(4.2, () => { A.rustle(2); say('Поглянь на пагорб: млин крутиться! Усі вдома.', 6); X.aim({ x: P.x + (W.MILL.x - P.x) * 0.15, y: P.y + 3, z: P.z + (W.MILL.z - P.z) * 0.15 }, 3); }); X.finish(13); }
  }
  if (e.kind === 'light' || e.kind === 'memory') {
    const memory = e.kind === 'memory', color = memory ? '#d8baff' : '#ffde85';
    view.burst(e.x, e.y + 1, e.z, color);
    view.ring(e.x, e.y, e.z, color, 3);
    if (memory) { A.sfx.memory(); say(`${e.title}. ${e.text}`, 9); }
    else A.sfx.orb(e.i);
  }
  if (e.complete) after(e.kind === 'lit' ? 10.3 : e.kind === 'memory' ? 9 : 0.5, () => {
    A.sfx.memory();
    view.ring(P.x, P.y, P.z, '#ffde85', 8);
    say('Усе знайдено.', 6);
  });
  if (!X.persist()) say('Не вдалося зберегти гру. Спробую ще раз за мить.', 5);
}
const FIRST = 'У селищі згасло світло. Хатинкам чогось бракує. Допоможеш?';
const LOST = ['Одній хатинці бракує круглого віконця. Пошукай біля стежки', 'Над дверима бракує зірки. Вона десь у саду за площею', 'Під вікном порожньо. Пошукай квітник за криницею', 'У криниці прокинувся вогник. Візьми його'];
const LABEL = { take: 'Взяти', swap: 'Поміняти', put: 'Поставити', fill: 'Напоїти', drop: 'Покласти' };
await runMap({
  id: 'village', W, beats: 1, read: villageState, create: createVillage, build: buildVillage, models: withKits('homes', 'beasts'), day: VALE,
  text: { first: FIRST, back: 'Селище чекає на тебе. Усе, що світилося, світиться й далі.', full: 'Вікна світяться. Селище тебе пам\'ятає.', forget: 'Справді погасити селище?', end: 'Селище світиться', endNote: 'Усі вдома. Нижче — для дорослого, який спостерігав.', head: ['Місце', 'Секунд', 'Не туди', 'Брали'] },
  goal({ G }) {
    const tail = G.full ? 'Усе знайдено' : VILLAGE.extra.map((r) => `${r.label} ${r.have(G)}/${r.need}`).join(' · ');
    return `${objective(G)} · ${tail}`;
  },
  step(X, dt) { for (const e of X.G.step(X.P, dt)) react(X, e); },
  action: ({ P, G }) => LABEL[G.can(P)?.kind] ?? '', act(X) { const e = X.G.act(X.P); if (e) react(X, e); },
  reset(X) { if (X.t > 0) X.once('go', FIRST, 7); },
  look: ({ G }) => G.goal, dawn: (G) => (G.done ? 0.34 : 0.2 + G.homes * 0.03), vitality: (G) => G.homes / 4 + (G.done ? 0.25 : 0),
  rest: (G) => [...W.HOUSES.map((h, i) => ({ x: h.x, z: h.z, to: G.lit[i] ? 17 : 0, sec: 3 })), { x: W.LANTERN.x, z: W.LANTERN.z, to: G.done ? 90 : 0, sec: 7 }],
});
function objective(G) { const g = G.goal; if (!g) return 'Селище світиться. Гуляй вулицями'; if (g.kind === 'well') return 'Квіти хочуть пити. Неси їх до криниці'; if (g.kind === 'slot') return g.i === FLAME ? 'Неси вогник до великого ліхтаря на площі' : 'Знайди на хатинці такий самий обрис'; return LOST[g.i]; }
