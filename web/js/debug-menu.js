// Debug menu (V2): a collapsible right-hand panel with live overrides for hero, world and performance.
// Loaded lazily by map-shell.js only when debug-gate.js says so; without it nothing of this file reaches the DOM.
// All overrides go through one bus (window.__lumiDebug); the render code reads it through a handful of small hooks.
import { PARAMS, TABS, byKey, defOf, effective, landmarks, jump } from './debug-params.js';
import { guess } from './quality.js';

export const PRESET_KEY = 'lumi.debug.preset';
const OPEN_KEY = 'lumi.debug.open';
const FRAME_PARAMS = PARAMS.filter((p) => p.frame);
const sorted = (o) => JSON.stringify(Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1))));

/** The override bus. Pure: no DOM, so Node tests can drive it with a mocked ctx. */
export function createBus(ctx = {}) {
  const over = {}, live = {}, listeners = new Set(), cam = {};
  const run = (p, done) => {
    if (!p?.apply || done?.has(p.apply)) return;
    done?.add(p.apply);
    p.apply(effective(p, bus), ctx);
  };
  const emit = () => listeners.forEach((f) => f(bus));
  const bus = {
    over, live, ctx, version: 1, debugOnly: false, autoDawn: 0,
    on: (f) => (listeners.add(f), () => listeners.delete(f)),
    get(key) {
      const p = byKey.get(key);
      if (key in over) return over[key];
      return p?.toggle === key ? true : p ? defOf(p, ctx) : undefined;
    },
    /** Override a param; undefined/'auto' or the default value removes the override. */
    set(key, v) {
      const p = byKey.get(key);
      if (!p) return;
      const def = p.toggle === key ? true : defOf(p, ctx);
      if (v === undefined || (v === 'auto' && p.auto) || (!p.dyn && v === def)) delete over[key];
      else over[key] = v;
      run(p);
      emit();
    },
    clear(key) {
      const p = byKey.get(key);
      if (!p) return;
      delete over[p.key];
      if (p.toggle) delete over[p.toggle];
      run(p);
      emit();
    },
    /** Drop every override and put every stateful target back on its automatic value. */
    reset() {
      const touched = new Set(Object.keys(over).map((k) => byKey.get(k)).filter(Boolean));
      for (const k of Object.keys(over)) delete over[k];
      const done = new Set();
      touched.forEach((p) => run(p, done));
      emit();
    },
    load(saved) {
      const done = new Set();
      for (const [k, v] of Object.entries(saved ?? {})) if (byKey.has(k)) over[k] = v;
      Object.keys(over).forEach((k) => run(byKey.get(k), done));
      emit();
    },
    snapshot: () => ({ v: 1, map: ctx.id, over: { ...over } }),
    markDebugOnly() {
      bus.debugOnly = true;
      emit();
    },
    persistState() {
      bus.debugOnly = false;
      emit();
      return ctx.X?.persist?.();
    },
    holdSave: () => bus.debugOnly,
    /** A manual profile or DPR pick switches the P95 Adaptive downgrade off (map-shell reads this). */
    get manual() { return (over.profile ?? 'auto') !== 'auto' || 'dpr' in over; },
    // ---- hooks called by map-shell.js ----
    dawn(auto) {
      bus.autoDawn = auto;
      return (live.dawn = 'dawn' in over ? over.dawn : auto);
    },
    fov: (base) => over.fov ?? base,
    camTarget(R) {
      const h = over.camHeight;
      if (!h) return R;
      Object.assign(cam, R);
      cam.y += h;
      return cam;
    },
    /** After Lighting/post set their automatic values and before the frame renders. */
    frame(dt) {
      for (const p of FRAME_PARAMS) {
        if (p.read) live[p.key] = p.read(ctx);
        if (p.key in over || (p.toggle && over[p.toggle] === false)) p.frame(effective(p, bus), ctx);
      }
      ctx.tick?.(dt);
    },
  };
  ctx.bus = bus;
  return bus;
}

const CSS = `
#lumi-debug,#lumi-debug *{box-sizing:border-box}
#lumi-debug{position:fixed;z-index:62;right:max(8px,env(safe-area-inset-right));top:max(8px,env(safe-area-inset-top));bottom:max(8px,env(safe-area-inset-bottom));width:min(304px,calc(100vw - 16px));display:flex;flex-direction:column;background:#0d0c20ee;color:#e9e6ff;border:1px solid #ffffff2a;border-radius:14px;font:600 12px/1.3 ui-monospace,SFMono-Regular,Menlo,monospace;overflow:hidden;-webkit-user-select:none;user-select:none;touch-action:manipulation}
#lumi-debug button{font:inherit;min-height:0;padding:5px 8px;border-radius:8px;background:#2b2858;color:#e9e6ff;border:1px solid #ffffff22;cursor:pointer}
#lumi-debug button:focus-visible,#lumi-debug .trk:focus-visible{outline:2px solid #ffd778;outline-offset:1px}
#lumi-debug button[aria-pressed=true],#lumi-debug button.on{background:#ffd778;color:#2a1c55;border-color:#ffd778}
#lumi-debug header{display:flex;align-items:center;gap:6px;padding:8px 10px 4px}
#lumi-debug header b{flex:1;font-size:13px;letter-spacing:.04em}
#lumi-debug .tabs{display:flex;gap:6px;padding:2px 10px 6px}
#lumi-debug .tabs button{flex:1;border-radius:14px}
#lumi-debug .body{flex:1;overflow:auto;padding:0 10px 6px;min-height:60px;-webkit-overflow-scrolling:touch}
#lumi-debug h3{margin:10px 0 4px;font-size:10px;letter-spacing:.12em;text-transform:uppercase;color:#9d96d8}
#lumi-debug .row{display:grid;grid-template-columns:112px 1fr 54px;gap:6px;align-items:center;min-height:28px;padding:1px 0}
#lumi-debug .row.wide{grid-template-columns:1fr}
#lumi-debug .n{display:flex;align-items:center;gap:4px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis;font-weight:600}
#lumi-debug .n .tg{width:14px;height:14px;padding:0;border-radius:4px;flex:none}
#lumi-debug .row.chg .n{color:#ffd778}
#lumi-debug .trk{position:relative;height:22px;touch-action:none;cursor:ew-resize}
#lumi-debug .trk::before{content:"";position:absolute;left:0;right:0;top:9px;height:4px;border-radius:2px;background:#ffffff26}
#lumi-debug .trk i{position:absolute;left:0;top:9px;height:4px;border-radius:2px;background:#8f84ff}
#lumi-debug .row.chg .trk i{background:#ffd778}
#lumi-debug .trk b{position:absolute;top:4px;width:14px;height:14px;margin-left:-7px;border-radius:50%;background:#fff;box-shadow:0 1px 4px #0008}
#lumi-debug .val{text-align:right;padding:3px 2px;background:none!important;border:0!important;color:#fff!important;font-variant-numeric:tabular-nums}
#lumi-debug input[type=number]{width:100%;font:inherit;padding:3px 2px;border-radius:6px;border:1px solid #ffd778;background:#15133a;color:#fff;text-align:right}
#lumi-debug .row.auto .val{color:#9d96d8!important}
#lumi-debug .row.off .trk{opacity:.35}
#lumi-debug .row.dis{opacity:.45}
#lumi-debug .row.dis .trk,#lumi-debug .row.dis button{pointer-events:none}
#lumi-debug small{grid-column:1/-1;color:#c9a5a5;font-weight:500;font-size:10px}
#lumi-debug .segs{display:flex;flex-wrap:wrap;gap:4px}
#lumi-debug .segs button{flex:1 1 auto;padding:4px 6px}
#lumi-debug .jumps{display:grid;grid-template-columns:repeat(3,1fr);gap:4px}
#lumi-debug .jumps button:disabled{opacity:.4}
#lumi-debug .info{color:#b9b3ee;font-weight:500;padding:2px 0}
#lumi-debug .hint{min-height:42px;max-height:60px;overflow:auto;padding:6px 10px;border-top:1px solid #ffffff1c;color:#c9c4f5;font-weight:500}
#lumi-debug .tele{font-size:11px;display:grid;grid-template-columns:auto 1fr auto 1fr;gap:1px 8px;padding:6px 10px;border-top:1px solid #ffffff1c;font-variant-numeric:tabular-nums}
#lumi-debug .tele span{color:#9d96d8}#lumi-debug .tele em{font-style:normal;color:#fff;text-align:right;white-space:nowrap}
#lumi-debug footer{padding:6px 10px 8px;border-top:1px solid #ffffff1c}
#lumi-debug .btns{display:grid;grid-template-columns:repeat(4,1fr);gap:4px}
#lumi-debug .stat{margin:4px 0 0;display:flex;justify-content:space-between;gap:6px;color:#b9b3ee;font-weight:500}
#lumi-debug .stat .hold{color:#ffb06a}
#lumi-debug .keys{margin:4px 0 0;color:#8d86c8;font-size:10px;font-weight:500}
#lumi-debug-btn{position:fixed;z-index:62;right:max(8px,env(safe-area-inset-right));top:50%;transform:translateY(-50%);min-height:36px;padding:6px 12px;border-radius:18px;border:1px solid #ffffff3a;background:#0d0c20e6;color:#ffd778;font:700 12px ui-monospace,Menlo,monospace;cursor:pointer}
`;

const h = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'text') e.textContent = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat().filter(Boolean));
  return e;
};
const decimals = (step) => (String(step).split('.')[1] ?? '').length;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Frame statistics and last-jump tracking, fed by bus.frame(). */
export function meter(ctx, clock = () => performance.now()) {
  const N = 300, buf = new Float64Array(N), m = { n: 0, last: NaN, y0: 0, max: 0, jump: 0, air: false };
  return {
    tick() {
      const now = clock(), d = now - m.last;
      m.last = now;
      if (d > 0 && d < 1000) buf[m.n++ % N] = d;
      const P = ctx.P;
      if (!P) return;
      if (P.grounded) {
        if (m.air) m.jump = m.max;
        m.air = false;
        m.y0 = P.y;
        m.max = 0;
      } else {
        m.air = true;
        m.max = Math.max(m.max, P.y - m.y0);
      }
    },
    intervals() {
      const k = Math.min(m.n, N);
      return Array.from({ length: k }, (_, i) => buf[(m.n - k + i) % N]);
    },
    read() {
      const k = Math.min(m.n, N), a = Array.from(buf.subarray(0, k)).sort((x, y) => x - y), mean = k ? a.reduce((s, v) => s + v, 0) / k : 0;
      const share = (ms) => (k ? a.filter((v) => v > ms).length / k : 0);
      return { fps: mean ? 1000 / mean : 0, p95: k ? a[Math.floor(k * 0.95)] : 0, over16: share(16.7), over33: share(33.4), frames: k, lastJump: m.jump };
    },
  };
}

/** Isolation / Grid floor: hide the map, keep the hero, light and a dark coordinate floor under the feet. */
function makeGrid(ctx) {
  const T = ctx.THREE, hidden = new Map();
  let mesh = null, bg = null, on = false, y = 0;
  const keep = (o) => o === mesh || o === ctx.bunny.root || o === ctx.bunny.cape || o === ctx.spark || o === ctx.contact || o.isLight || o.type === 'Object3D';
  const build = () => {
    mesh = new T.Mesh(
      new T.PlaneGeometry(600, 600).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        vertexShader: 'varying vec2 w;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xz;gl_Position=projectionMatrix*viewMatrix*p;}',
        fragmentShader: `varying vec2 w;
        float ln(vec2 p){vec2 g=abs(fract(p-.5)-.5)/max(fwidth(p),vec2(1e-4));return 1.-min(min(g.x,g.y),1.);}
        void main(){float d=length(w-cameraPosition.xz),a=ln(w),b=ln(w/10.);
          vec3 c=vec3(.025,.028,.05)+vec3(.1,.14,.26)*a*(1.-smoothstep(10.,45.,d))+vec3(.28,.42,.8)*b*(1.-smoothstep(60.,200.,d));
          float lx=1.-min(abs(w.y)/max(fwidth(w.y),1e-4),1.),lz=1.-min(abs(w.x)/max(fwidth(w.x),1e-4),1.);
          c=mix(c,vec3(.9,.25,.3),lx);c=mix(c,vec3(.3,.5,1.),lz);gl_FragColor=vec4(c*(1.-smoothstep(120.,280.,d)*.8),1.);}`,
      }),
    );
    mesh.frustumCulled = false;
    mesh.receiveShadow = false;
  };
  const sweep = () => {
    for (const o of ctx.scene.children) if (!hidden.has(o) && !keep(o)) {
      hidden.set(o, o.visible);
      o.visible = false;
    }
  };
  return {
    get on() { return on; },
    set(v) {
      if (v === on) return;
      on = v;
      if (v) {
        if (!mesh) build();
        ctx.scene.add(mesh);
        bg = ctx.scene.background;
        ctx.scene.background = new T.Color(0x04050c);
        y = ctx.P?.y ?? 0;
        sweep();
      } else {
        for (const [o, vis] of hidden) o.visible = vis;
        hidden.clear();
        ctx.scene.remove(mesh);
        ctx.scene.background = bg;
      }
    },
    update() {
      if (!on) return;
      sweep();
      const P = ctx.P;
      if (P.grounded) y += (P.y - y) * 0.2;
      mesh.position.set(P.x, y, P.z);
    },
  };
}

/** Build the menu and return the bus. ctx comes from map-shell.js. */
export function mount(shell) {
  const store = (() => { try { return localStorage; } catch { return null; } })();
  const ctx = Object.defineProperties({}, Object.getOwnPropertyDescriptors(shell));
  ctx.level0 = shell.level;
  ctx.camDist0 = shell.rig.dist;
  const stats = meter(ctx);
  ctx.tick = (dt) => { stats.tick(dt); ctx.grid.update(); };
  const bus = createBus(ctx);
  ctx.grid = makeGrid(ctx);
  const isHero = (o) => { for (; o; o = o.parent) if (o === ctx.bunny.root) return true; return false; };
  ctx.setHaloScale = (k) => { for (const s of ctx.HALOS) if (!isHero(s)) s.scale.setScalar((s.userData.base ?? s.scale.x) * k); };
  window.__lumiDebug = bus;

  const saved = (() => { try { return JSON.parse(store?.getItem(PRESET_KEY) ?? 'null'); } catch { return null; } })();
  if (saved?.over) bus.load(saved.over);

  document.head.append(h('style', { id: 'lumi-debug-css', text: CSS }));
  const syncs = [], hint = h('div', { class: 'hint' }), idle = 'Hover or tap a setting for details. Double-click a name to reset it. Click a number to type; hold Shift while dragging for fine steps.';
  const say = (t) => { hint.textContent = t || idle; };
  say();

  const fmt = (p, v) => (v === undefined || Number.isNaN(v) ? '…' : +Number(v).toFixed(Math.max(decimals(p.step), 2)) + (p.unit ?? 'x'));
  const hintOn = (el, p, why) => { el.addEventListener('pointerenter', () => say(why ?? p.hint)); el.addEventListener('focusin', () => say(why ?? p.hint)); el.addEventListener('pointerleave', () => say()); el.addEventListener('click', () => say(why ?? p.hint)); };

  function rangeRow(p) {
    const why = p.needs?.(ctx) ?? null, step = (fine) => (fine ? p.step / 10 : p.step), dec = (fine) => decimals(p.step) + (fine ? 1 : 0);
    const q = (v, fine) => +clamp(Math.round(v / step(fine)) * step(fine), p.min, p.max).toFixed(dec(fine));
    const fill = h('i'), thumb = h('b'), trk = h('div', { class: 'trk', role: 'slider', tabindex: why ? '-1' : '0', 'aria-label': p.label, 'aria-valuemin': p.min, 'aria-valuemax': p.max }, fill, thumb);
    const tg = p.toggle ? h('button', { class: 'tg', type: 'button', 'aria-pressed': 'true', 'aria-label': p.label + ' on/off', onclick: () => bus.set(p.toggle, bus.get(p.toggle) ? false : true) }) : null;
    let val = h('button', { class: 'val', type: 'button', title: 'Click to type a value' });
    const row = h('div', { class: 'row' + (why ? ' dis' : ''), 'data-key': p.key }, h('span', { class: 'n', title: p.label }, tg, p.label), trk, val, why ? h('small', { text: 'n/a: ' + why }) : null);
    const cur = () => { const v = bus.get(p.key); return Number.isFinite(v) ? v : p.min; };
    const put = (v, fine) => bus.set(p.key, q(v, fine));
    let drag = null;
    trk.addEventListener('pointerdown', (e) => {
      trk.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, v: cur(), fine: e.shiftKey };
      if (!e.shiftKey) { const r = trk.getBoundingClientRect(); put(p.min + clamp((e.clientX - r.left) / r.width, 0, 1) * (p.max - p.min)); }
    });
    trk.addEventListener('pointermove', (e) => {
      if (!drag) return;
      const r = trk.getBoundingClientRect();
      if (e.shiftKey !== drag.fine) drag = { x: e.clientX, v: cur(), fine: e.shiftKey };
      put(drag.fine ? drag.v + ((e.clientX - drag.x) / r.width) * (p.max - p.min) * 0.1 : p.min + clamp((e.clientX - r.left) / r.width, 0, 1) * (p.max - p.min), drag.fine);
    });
    const end = () => { drag = null; };
    trk.addEventListener('pointerup', end);
    trk.addEventListener('pointercancel', end);
    trk.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.code];
      if (d) { e.stopPropagation(); e.preventDefault(); put(cur() + d * step(e.shiftKey), e.shiftKey); }
      else if (e.code === 'Home' || e.code === 'End') { e.stopPropagation(); e.preventDefault(); put(e.code === 'Home' ? p.min : p.max); }
    });
    row.querySelector('.n').addEventListener('dblclick', () => bus.clear(p.key));
    val.addEventListener('click', () => {
      const input = h('input', { type: 'number', step: 'any', min: p.min, max: p.max, value: String(+cur().toFixed(4)), 'aria-label': p.label + ' value' });
      let done = false;
      const finish = (ok) => {
        if (done) return;
        done = true;
        if (ok && input.value !== '' && Number.isFinite(+input.value)) bus.set(p.key, +clamp(+input.value, p.min, p.max).toFixed(4));
        input.replaceWith(val);
        sync();
      };
      input.addEventListener('keydown', (e) => { if (e.key === 'Enter') finish(true); else if (e.key === 'Escape') { e.stopPropagation(); finish(false); } else e.stopPropagation(); });
      input.addEventListener('blur', () => finish(true));
      val.replaceWith(input);
      input.focus();
      input.select();
    });
    hintOn(row, p, why ? `n/a: ${why}` : null);
    const sync = () => {
      const v = cur(), over = p.key in bus.over || (p.toggle && p.toggle in bus.over), on = !p.toggle || bus.get(p.toggle);
      const k = clamp((v - p.min) / (p.max - p.min), 0, 1) * 100;
      fill.style.width = k + '%';
      thumb.style.left = k + '%';
      val.textContent = fmt(p, v);
      trk.setAttribute('aria-valuenow', v);
      row.classList.toggle('chg', !!over);
      row.classList.toggle('auto', !!p.dyn && !over);
      row.classList.toggle('off', !on);
      tg?.setAttribute('aria-pressed', String(!!on));
    };
    syncs.push(sync);
    return row;
  }

  function segRow(p) {
    const why = p.needs?.(ctx) ?? null, opts = p.auto ? ['auto', ...p.options] : p.options;
    const btns = opts.map((o) => h('button', { type: 'button', 'data-v': String(o), onclick: () => (p.pick ? p.pick(o, bus) : bus.set(p.key, o)), text: String(o) }));
    const row = h('div', { class: 'row wide' + (why ? ' dis' : ''), 'data-key': p.key }, h('span', { class: 'n', text: p.label }), h('div', { class: 'segs' }, btns), why ? h('small', { text: 'n/a: ' + why }) : null);
    hintOn(row, p, why ? `n/a: ${why}` : null);
    syncs.push(() => {
      const now = p.current ? p.current(bus) : p.auto && !(p.key in bus.over) ? 'auto' : bus.get(p.key);
      btns.forEach((b, i) => { b.classList.toggle('on', String(opts[i]) === String(now)); b.setAttribute('aria-pressed', String(String(opts[i]) === String(now))); });
    });
    return row;
  }

  function toggleRow(p) {
    const b = h('button', { type: 'button', 'aria-pressed': 'false', onclick: () => bus.set(p.key, !bus.get(p.key)), text: 'off' });
    const row = h('div', { class: 'row', 'data-key': p.key }, h('span', { class: 'n', title: p.label, text: p.label }), h('span'), b);
    row.querySelector('.n').addEventListener('dblclick', () => bus.clear(p.key));
    hintOn(row, p);
    syncs.push(() => { const v = !!bus.get(p.key); b.setAttribute('aria-pressed', String(v)); b.textContent = v ? 'on' : 'off'; row.classList.toggle('chg', p.key in bus.over); });
    return row;
  }

  function jumpsRow(p) {
    const list = landmarks(ctx.W), row = h('div', { class: 'row wide', 'data-key': p.key });
    row.append(h('div', { class: 'jumps' }, list.map((l) => h('button', { type: 'button', disabled: !l[1], title: l[1] ? '' : 'not on this map', text: l[0], onclick: () => say(jump(ctx, l) ? `Jumped to ${l[0]} (debug-only, saves paused).` : `No ground at ${l[0]}.`) }))));
    hintOn(row, p);
    return row;
  }

  const build = (p) => {
    if (p.type === 'range') return rangeRow(p);
    if (p.type === 'seg') return segRow(p);
    if (p.type === 'toggle') return toggleRow(p);
    if (p.type === 'jumps') return jumpsRow(p);
    if (p.type === 'info') { const e = h('div', { class: 'info' }); syncs.push(() => { e.textContent = p.text(ctx); }); return e; }
    const row = h('div', { class: 'row wide' }, h('button', { type: 'button', text: p.label, onclick: () => { p.run(ctx); say('Saves enabled again.'); } }));
    hintOn(row, p);
    return row;
  };

  const panes = Object.fromEntries(TABS.map((t) => [t, h('div', { class: 'body', role: 'tabpanel', hidden: true })]));
  for (const t of TABS) {
    let group = null;
    for (const p of PARAMS.filter((q) => q.tab === t)) {
      if (p.group !== group) { group = p.group; panes[t].append(h('h3', { text: group })); }
      panes[t].append(build(p));
    }
  }
  const tabBtns = TABS.map((t) => h('button', { type: 'button', role: 'tab', text: t, onclick: () => show(t) }));
  const show = (t) => { TABS.forEach((n, i) => { panes[n].hidden = n !== t; tabBtns[i].classList.toggle('on', n === t); tabBtns[i].setAttribute('aria-selected', String(n === t)); }); };

  const tele = h('div', { class: 'tele' }), cells = {};
  for (const k of ['Speed', 'Height/jump', 'Tilt / falls', 'Charge', 'FPS', 'P95 ms', '>16.7/>33.4', 'Draws/tris', 'Profile', 'Dawn', 'x, y, z']) {
    cells[k] = h('em');
    tele.append(h('span', { text: k }), cells[k]);
  }
  const status = h('span'), hold = h('span', { class: 'hold' });
  const savedNow = () => { try { return store?.getItem(PRESET_KEY) ?? null; } catch { return null; } };
  const state = () => {
    const s = savedNow(), cur = sorted(bus.over);
    if (!s) return Object.keys(bus.over).length ? 'not saved yet' : 'defaults';
    try { return sorted(JSON.parse(s).over ?? {}) === cur ? 'saved' : 'not saved yet'; } catch { return 'not saved yet'; }
  };
  const metrics = () => ({ ...stats.read(), drawCalls: ctx.post.info?.calls ?? null, triangles: ctx.post.info?.triangles ?? null });
  const profileName = () => (bus.over.profile && bus.over.profile !== 'auto' ? bus.over.profile : ctx.level0);
  const snapshot = () => ({
    kind: 'lumi-debug-snapshot', v: 1, time: new Date().toISOString(), ua: navigator.userAgent, map: ctx.id,
    viewport: { w: innerWidth, h: innerHeight, dpr: devicePixelRatio || 1, canvas: [ctx.gl.domElement.width, ctx.gl.domElement.height] },
    profile: { choice: ctx.choice, started: ctx.level0, active: profileName(), guess: guess(ctx.gpu, ctx.touch), gpu: ctx.gpu, touch: ctx.touch },
    overrides: { ...bus.over }, metrics: metrics(), intervalsMs: stats.intervals(), hero: { x: ctx.P.x, y: ctx.P.y, z: ctx.P.z }, debugOnly: bus.debugOnly,
  });
  const f = (v, d = 1) => (Number.isFinite(v) ? v.toFixed(d) : '–');
  const refresh = () => {
    syncs.forEach((s) => s());
    const P = ctx.P, m = metrics();
    status.textContent = state();
    hold.textContent = bus.debugOnly ? 'saves paused (debug-only)' : '';
    if (!P || root.hidden) return;
    cells.Speed.textContent = f(Math.hypot(P.vx, P.vz)) + ' m/s';
    cells['Height/jump'].textContent = `${f(P.y)} / ${f(m.lastJump)} m`;
    cells['Tilt / falls'].textContent = `${f((Math.atan(Math.hypot(P.tiltX, P.tiltZ)) * 180) / Math.PI, 0)}° / n/a`;
    cells.Charge.textContent = `${P.beats}/${P.maxBeats}`;
    cells.FPS.textContent = f(m.fps, 0);
    cells['P95 ms'].textContent = f(m.p95);
    cells['>16.7/>33.4'].textContent = `${f(m.over16 * 100, 0)}% / ${f(m.over33 * 100, 0)}%`;
    cells['Draws/tris'].textContent = `${m.drawCalls ?? '–'} / ${m.triangles ?? '–'}`;
    cells.Profile.textContent = profileName() + (ctx.LOOK.lite ? ' · lite' : '');
    cells.Dawn.textContent = f(bus.live.dawn, 2);
    cells['x, y, z'].textContent = `${f(P.x)}, ${f(P.y)}, ${f(P.z)}`;
  };

  const flash = (t) => { status.textContent = t; setTimeout(refresh, 1400); };
  const copy = async (text) => {
    try { await navigator.clipboard.writeText(text); return true; } catch { /* fall back to execCommand */ }
    const t = h('textarea', { style: 'position:fixed;opacity:0' });
    t.value = text;
    document.body.append(t);
    t.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch { /* clipboard blocked */ }
    t.remove();
    return ok;
  };
  const actions = [
    ['Save', () => { try { store.setItem(PRESET_KEY, JSON.stringify(bus.snapshot())); refresh(); } catch { flash('storage blocked'); } }, 'Save the current overrides as the preset (localStorage lumi.debug.preset); it is re-applied next time the menu loads.'],
    ['Copy JSON', async () => flash((await copy(JSON.stringify(bus.snapshot(), null, 2))) ? 'copied' : 'copy blocked'), 'Copy the overrides as JSON.'],
    ['Download', () => { const a = h('a', { download: `lumi-debug-${Date.now()}.json`, href: URL.createObjectURL(new Blob([JSON.stringify(snapshot(), null, 2)], { type: 'application/json' })) }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); flash('downloaded'); }, 'Download a snapshot: user agent, viewport, profile, overrides and frame metrics.'],
    ['Reset all', () => { bus.reset(); try { store?.removeItem(PRESET_KEY); } catch { /* storage blocked */ } refresh(); }, 'Clear every override, drop the saved preset and return to the automatic profile.'],
  ];
  const btns = h('div', { class: 'btns' }, actions.map(([t, fn, tip]) => { const b = h('button', { type: 'button', text: t, onclick: fn, title: tip }); hintOn(b, { hint: tip }); return b; }));

  const root = h('aside', { id: 'lumi-debug', 'aria-label': 'Debug menu', hidden: true },
    h('header', {}, h('b', { text: 'Debug menu' }), h('button', { type: 'button', 'aria-label': 'Collapse debug menu', title: 'Collapse (`)', text: '›', onclick: () => open(false) })),
    h('div', { class: 'tabs', role: 'tablist' }, tabBtns),
    Object.values(panes), hint, tele,
    h('footer', {}, btns, h('div', { class: 'stat' }, status, hold), h('div', { class: 'keys', text: 'RMB/drag look · WASD move · E act · 1/2/3 notes · Esc pause · ` debug' })));
  const pill = h('button', { id: 'lumi-debug-btn', type: 'button', text: 'Debug', 'aria-label': 'Open debug menu', onclick: () => open(true) });
  const open = (v) => {
    root.hidden = !v;
    pill.hidden = v;
    try { store?.setItem(OPEN_KEY, v ? '1' : '0'); } catch { /* storage blocked */ }
    if (v) refresh();
  };
  bus.open = open;
  bus.toggle = () => open(root.hidden);
  root.addEventListener('keydown', (e) => { if (e.target.tagName === 'INPUT' && e.code !== 'Backquote') e.stopPropagation(); });
  root.addEventListener('pointerup', () => setTimeout(() => { const a = document.activeElement; if (a && root.contains(a) && a.tagName !== 'INPUT') a.blur(); }));
  addEventListener('keydown', (e) => { if (e.code === 'Backquote' && !e.repeat && !e.ctrlKey && !e.metaKey) { e.preventDefault(); bus.toggle(); } }, true);
  document.body.append(root, pill);
  show('Hero');
  open((store?.getItem(OPEN_KEY) ?? (matchMedia('(pointer: coarse)').matches ? '0' : '1')) === '1');
  setInterval(() => { if (!root.hidden) refresh(); }, 250);
  bus.changeMap = (map) => {
    Object.assign(ctx, map);
    for (const p of PARAMS.filter(p => p.type === 'jumps')) {
      root.querySelector('[data-key="' + p.key + '"]')?.replaceWith(jumpsRow(p));
    }
  };
  bus.snapshotFull = snapshot;
  return bus;
}
