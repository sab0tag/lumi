// Озвучення реплік. Головне — записи з assets/voice (сценарій: tools/voice-script.js). Голос самого пристрою (Web Speech API) звучить механічно,
// тому він вимкнений, доки його не ввімкнуть у меню. Немає ні запису, ні голосу — мешканці щебечуть складами.
const KEY = 'lumi.voice', LATE = 4000; // за скільки мс голос мусить почати, інакше вважаємо, що він мовчить
/** Висота й темп: репліки мешканців, а решту читає спокійний оповідач. */
export const CAST = { Рося: [1.3, 0.92], Сплюша: [1.5, 0.98], Клен: [1.08, 1], '': [1, 0.92] };
/** Лише український голос: чужою вимовою не читаємо. Перевага — голосам самого пристрою та поліпшеним. */
export function pick(list) {
  const score = (v) => (v.localService ? 4 : 0) + (/enhanced|premium|покращ|natural|online/i.test(v.name + ' ' + v.voiceURI) ? 2 : 0) + (v.default ? 1 : 0); let best = null;
  for (const v of list || []) if (/^uk([-_]|$)/i.test(v.lang) && (!best || score(v) > score(best))) best = v; return best;
}
const FROM = ['нуль', 'один', 'два', 'три'];
/** Текст з екрана → текст для вуха. Підказки про клавіші вголос не читаємо. */
export function spoken(title = '', text = '') {
  if (/WASD/.test(text)) return ''; const b = text.replace(/\u00a0/g, ' ').replace(/([0-3]) з 3(?!\d)/g, (_, n) => `${FROM[n]} з трьох`).replace(/,?\s*[—–]\s*/g, ', ').trim(), a = title.trim();
  if (!a || !b) return a || b; return /^[а-яіїєґ]/.test(b) ? `${a} ${b}` : `${a}${/[.!?…]$/.test(a) ? '' : '.'} ${b}`;
}
/** Ім'я запису залежить від тексту: щойно репліку переписано, старий запис більше не звучить. */
export function lineId(who, text) { let h = 2166136261; for (const c of `${who}|${text}`) h = Math.imul(h ^ c.codePointAt(0), 16777619) >>> 0; return h.toString(36).padStart(7, '0'); }
const longest = (s) => 5000 + s.length * 170; // деякі браузери не повідомляють про кінець мовлення
const recall = () => { try { return localStorage.getItem(KEY) === '1'; } catch { return false; } };
const keep = (v) => { try { localStorage.setItem(KEY, v ? '1' : '0'); } catch { /* сховище недоступне */ } };

export function createVoice({ synth = globalThis.speechSynthesis, Say = globalThis.SpeechSynthesisUtterance, now = () => performance.now(), play = null, on = recall(), change = () => {} } = {}) {
  let voice = null, cur = null, fails = 0, muted = false, clips = {};
  const find = () => { try { voice = Say && synth ? pick(synth.getVoices()) : null; } catch { voice = null; } change(V); };
  const end = (c) => { if (cur === c) { cur = null; change(V); } };
  const V = {
    /** Записи: { код репліки: адреса файлу }. */
    use(map) { clips = map && typeof map === 'object' ? map : {}; change(V); }, has: (title, text, who = '') => !!play && lineId(who, spoken(who ? '' : title, text)) in clips,
    /** Чи є чим говорити на цьому пристрої. */
    get can() { return !!voice && fails < 2; }, get on() { return on; }, get ready() { return V.can && on && !muted; },
    /** Чи лунає зараз голос; заразом відпускає репліку, яка так і не почалася або не скінчилася. */
    get busy() { if (!cur) return false; const c = cur, t = now() - c.t; if (!c.began && t > LATE) { if (!c.halt) fails++; V.stop(); } else if (t > c.max) V.stop(); return !!cur; },
    get who() { return cur ? cur.who : ''; },
    read(title, text, who = '') {
      V.stop(); const s = spoken(who ? '' : title, text); if (!s || muted) return false;
      if (V.has(title, text, who)) { const c = { who, t: now(), max: 60000, began: false }; cur = c; c.halt = play(clips[lineId(who, s)], () => { c.began = true; }, () => end(c)); change(V); return true; }
      if (!V.ready) return false;
      const u = new Say(s), [pitch, rate] = CAST[who] ?? CAST[''], c = { u, who, t: now(), max: longest(s), began: false }; Object.assign(u, { voice, lang: voice.lang, pitch, rate }); cur = c;
      u.onstart = () => { c.began = true; fails = 0; }; u.onend = () => end(c); u.onerror = () => end(c); try { synth.speak(u); } catch { end(c); return false; } change(V); return true;
    },
    stop() { if (!cur) return; const c = cur; cur = null; try { if (c.halt) c.halt(); else synth.cancel(); } catch { /* уже мовчить */ } change(V); },
    /** iOS дозволяє мовлення лише після дотику: зсередини кнопки «Прокинутися» вимовляємо порожнечу. */
    prime() { find(); if (!V.ready) return; try { const u = new Say(' '); u.volume = 0; synth.speak(u); } catch { /* обійдемося без голосу */ } },
    mute(m) { muted = m; if (m) V.stop(); change(V); }, toggle() { on = !on; keep(on); if (!on) V.stop(); fails = 0; change(V); },
  };
  find(); try { synth?.addEventListener?.('voiceschanged', find); } catch { /* список голосів сталий */ } return V;
}
