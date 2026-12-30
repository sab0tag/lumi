// HUD імпульсів Скляного броду. Одна розмітка, один стан для клавіш, дотику й читача екрана.
// Життєвий цикл явний: createPulseHud() створює DOM один раз, render() лише оновлює його на змінах стану.
import { cleanPulses, PULSE_COUNT, PULSE_HINT } from './ford-pulse.js';

export { PULSE_HINT };

const STYLE = `
#book2-pulses{position:fixed;left:50%;bottom:calc(74px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);display:grid;grid-template-columns:repeat(3,minmax(44px,auto));justify-items:center;align-items:center;gap:6px 10px;width:max-content;max-width:calc(100vw - 24px);padding:8px 12px;border-radius:18px;background:#241c52c9;color:#fff7e2;font:600 12px/1.25 Nunito,system-ui,sans-serif;text-align:center;pointer-events:none}
#book2-pulses[hidden]{display:none!important}
#book2-pulses>button{pointer-events:auto;min-height:40px;min-width:44px;padding:0 10px;border-radius:22px;background:#ffd778;color:#33205c;font:700 17px/1 Nunito,system-ui,sans-serif;touch-action:manipulation;transition:background .15s,color .15s,box-shadow .15s}
#book2-pulses>button[aria-pressed="true"]{background:#fff7e2;color:#241c4c;box-shadow:0 0 0 3px #ffe08a}
#book2-pulses>button:disabled{background:#5a518c;color:#c9c1ec;cursor:default}
#book2-pulses>button:focus-visible{outline:3px solid #ffe08a;outline-offset:3px}
#book2-hint{grid-column:1/-1;font-size:clamp(14px,3.6vw,15px);font-weight:600;line-height:1.25}
#book2-status{position:absolute!important;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);clip-path:inset(50%);white-space:nowrap;border:0}
body:has(#book2-pulses:not([hidden])) #act{bottom:calc(16px + env(safe-area-inset-bottom,0px))}
body:has(#book2-pulses:not([hidden])) #say{top:94px;bottom:auto;padding:8px 12px;font:600 14px/1.3 Nunito,system-ui,sans-serif}
@media(pointer:coarse),(max-height:480px){
  #book2-pulses{left:14px;transform:none;width:196px;padding:7px 10px}
  #book2-pulses>button{min-height:48px;min-width:48px}
  body:has(#book2-pulses:not([hidden])) #act{left:14px;transform:none;width:196px;padding:0 5px;font-size:15px;min-height:48px}
}
@media(orientation:landscape) and (max-height:480px){
  #book2-pulses{bottom:calc(10px + env(safe-area-inset-bottom,0px))}
  body:has(#book2-pulses:not([hidden])) #act{left:222px;bottom:calc(17px + env(safe-area-inset-bottom,0px))}
  body:has(#book2-pulses:not([hidden])) #say{top:70px;left:auto;right:12px;transform:none;width:30vw}
}
@media(prefers-reduced-motion:reduce){#book2-pulses>button{transition:none!important;animation:none!important}}
`;

/** Створює DOM один раз. onSelect(i) — лише вибір; підтвердження завжди через E/#act. */
export function createPulseHud({ onSelect } = {}) {
  const old = document.getElementById('book2-pulses');
  if (old) old.remove();
  const style = document.getElementById('book2-pulses-style') ?? document.head.appendChild(Object.assign(document.createElement('style'), { id: 'book2-pulses-style' }));
  style.textContent = STYLE;

  let status = document.getElementById('book2-status');
  if (!status) {
    status = document.createElement('div');
    status.id = 'book2-status';
    document.body.append(status);
  }
  status.setAttribute('role', 'status');
  status.setAttribute('aria-live', 'polite');
  status.setAttribute('aria-atomic', 'true');

  const root = document.createElement('div');
  root.id = 'book2-pulses';
  root.setAttribute('role', 'group');
  root.setAttribute('aria-label', 'Імпульси');
  root.setAttribute('aria-describedby', 'book2-hint');
  root.hidden = true;

  const hint = document.createElement('span');
  hint.id = 'book2-hint';
  const coarse = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches,
    baseHint = coarse ? 'Ноти дерева' : PULSE_HINT;
  hint.textContent = baseHint;
  root.append(hint);

  const buttons = Array.from({ length: PULSE_COUNT }, (_, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.id = 'pulse' + i;
    b.dataset.pulse = String(i);
    b.textContent = String(i + 1);
    b.setAttribute('aria-label', 'Імпульс ' + (i + 1));
    b.setAttribute('aria-pressed', 'false');
    // Лише click: він працює для дотику, миші, Enter/Space і programmatic click без подвійного спрацювання.
    b.addEventListener('click', () => {
      if (b.disabled) return;
      onSelect?.(i);
    });
    root.append(b);
    return b;
  });

  const anchor = document.getElementById('jump') || document.getElementById('act'),
    veil = document.getElementById('veil');
  if (anchor) anchor.before(root);
  else if (veil) veil.before(root);
  else document.body.append(root);

  let last = '';
  let lastHint = hint.textContent;

  /** Оновлює існуючий DOM лише коли змінився стан; ніяких таймерів і глобальних слухачів. */
  function render({ stage, pulses, selected, visible } = {}) {
    const active = document.activeElement,
      focused = buttons.find((b) => b === active) || null,
      list = cleanPulses(pulses),
      sent = list.filter(Boolean).length,
      done = sent === PULSE_COUNT,
      show = visible === true && stage === 1 && !done;
    let sel = Number.isInteger(selected) && selected >= 0 && selected < PULSE_COUNT ? selected : -1;
    if (sel >= 0 && list[sel]) sel = -1;
    let text = baseHint;
    if (sel >= 0)
      text = coarse
        ? `Обрано ноту ${sel + 1}`
        : `Імпульс ${sel + 1} обрано. Натисни E`;
    else if (done) text = 'Дерево прокинулося!';
    else if (sent > 0)
      text = coarse
        ? `Ноти дерева`
        : `Лишилося ${PULSE_COUNT - sent} · обери імпульс, E — підтвердити.`;
    const key = `${show ? 1 : 0}|${sel}|${list.map((v) => (v ? 1 : 0)).join('')}|${text}`;
    if (key === last) return;
    last = key;
    if (lastHint !== text) {
      lastHint = text;
      hint.textContent = text;
    }
    root.hidden = !show;
    buttons.forEach((b, i) => {
      const disabled = list[i];
      if (b.disabled !== disabled) b.disabled = disabled;
      const pressed = String(!disabled && sel === i);
      if (b.getAttribute('aria-pressed') !== pressed) b.setAttribute('aria-pressed', pressed);
    });
    // Фокус із щойно надісланої кнопки не лишаємо на body. Вибір цифрою фокус не краде.
    const actNow = document.getElementById('act'),
      lost = (focused && (focused.disabled || root.hidden)) || (root.hidden && active === actNow);
    if (lost) {
      const next = root.hidden ? null : buttons.find((b) => !b.disabled),
        act = root.hidden ? null : actNow,
        target = next || (act && !act.hidden ? act : null) || document.getElementById('view');
      target?.focus?.({ preventScroll: true });
    }
  }

  /** Оголошення для читача екрана; не чіпає видиму підказку й не спрацьовує щокадру. */
  function announce(text) {
    if (!text) return;
    if (status.textContent === text) status.textContent = '';
    status.textContent = text;
  }

  function destroy() {
    root.remove();
    style.remove();
    status.remove();
  }

  return { root, hint, buttons, status, render, announce, destroy };
}
