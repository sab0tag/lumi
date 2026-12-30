// Спільна обв'язка мап: рух, камера, Лумі, Іскра, звук, меню, збереження, брама додому. Мапа дає лише свій світ, правила й вигляд.
// Як зробити мапу: docs/1.2/map-kit.md
import * as THREE from 'three';
import { U, LOOK, HALOS } from './gfx.js';
import { loadModels } from './nature.js';
import { createBunny, createSpark } from './bunny.js';
import { contactShadow } from './environment.js';
import { createPlayer, stepPlayer } from './player.js';
import { CameraRig } from './camera.js';
import { createInput } from './input.js';
import { Post } from './post.js';
import { Lighting } from './lighting.js';
import * as Save from './save.js';
import { createGate } from './gate.js';
import { inGate, lerp, clamp } from './world.js';
import { PROFILES, readChoice, guess } from './quality.js';
import { Adaptive } from './adaptive.js';
import * as A from './audio.js';
import { soundUi } from './sound-ui.js';
import { hear } from './hear.js';
import * as Road from './road.js';
import { debugWanted } from './debug-gate.js';
import { fordOpen } from './ford-access.js';
import * as Book2 from './book2-save.js';
import { createPulseHud } from './book2-hud.js';
export async function runMap(M) {
  let { W, id, text: T } = M; const $ = (n) => document.getElementById(n), STEP = 1 / 60, calm = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(pointer: coarse)').matches;
  // Гостьова прогулянка — лише долина: прямий вхід на будь-яку іншу мапу не пускає й нічого не записує в збереження.
  const guarded = id === 'night' || id === 'heart' || id === 'ford';
  function admitted(redirect = true) {
    const guest = Save.isGuest();
    if (!guest && !guarded) return true;
    if (id === 'ford' ? fordOpen() : Road.canEnter(id, { valley: Save.load(), stops: Road.road() }, guest ? 'guest' : 'story').allowed) return true;
    if (redirect) location.replace(guest ? 'index.html?from=atlas' : 'atlas.html');
    return false;
  }
  if (!admitted()) return;
  const wantDebug = debugWanted(location); let DBG = null; // debug-menu: лише за ?debug / lumi.debug.enabled / localhost; інакше файл навіть не завантажується
  const assets = names => loadModels(() => {}, names, 'bunny', f => f.endsWith('-lo') ? '_lo' : '');
  const models = await assets(M.models?.(touch) ?? ['bunny']);
  if (!admitted()) return;
  const canvas = $('view'), gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' }); gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, 0.12, 900), post = new Post(gl), light = new Lighting(scene, post, M.day), rig = new CameraRig(cam, calm, W); scene.background = scene.fog.color;
  const dbg = gl.getContext().getExtension('WEBGL_debug_renderer_info'), choice = readChoice(), gpu = dbg ? String(gl.getContext().getParameter(dbg.UNMASKED_RENDERER_WEBGL)) : '', level = choice === 'auto' ? guess(gpu, touch) : choice, Q = { ...PROFILES[level] }; LOOK.lite = !!Q.lite; light.size(Q.shadow);
  const bunny = createBunny(models.bunny), spark = createSpark(); let contact = contactShadow(W), gate = createGate(W.GATE, '#ffd98a'); bunny.furLayers = Q.fur; scene.add(gate.root, bunny.root, bunny.cape, spark, contact); const heartRoot = id === 'heart' ? new THREE.Group() : null;
  if (heartRoot) scene.add(heartRoot);
  let view = M.build(heartRoot ?? scene, { level, Q, calm, touch, G: models.geo }); let fov = 50, res = 1; const adapt = new Adaptive({ levels: [level], level }); // auto: роздільність знижується за фактичним часом кадру, а не лише за назвою GPU
  const resize = () => { const w = innerWidth, h = innerHeight; gl.setPixelRatio(Math.max(0.5, Math.min(Q.dpr, (devicePixelRatio || 1) * Math.min(1, Q.dpr)) * res)); gl.setSize(w, h, false); post.configure(Q, gl.domElement.width, gl.domElement.height); cam.aspect = w / h; fov = w < h ? 66 : 50; cam.updateProjectionMatrix(); }; resize(); addEventListener('resize', resize);

  const from = Road.internalEntry(location.search); let source, leaving = false, saveT = 0, rusT = 0, P, G, t = 0, on = false, started = false, sure = false, acc = 0, dawn = 0.76, sayT = 0, muted = Save.load().mute, told = new Set(), prev = { x: 0, y: 0, z: 0 }, aim = null, ended = -1, rest = []; const later = []; let pulseHud = null, pendingStores = Promise.resolve();
  // Одна черга для всіх збережень сцени: підтвердження, пауза, автосейв і вихід не можуть обігнати один одного.
  const queueStore = (run) => { const p = pendingStores.then(run, run); pendingStores = p.then(() => {}, () => {}); return p; };
  /** Усе, що мапа може використати у своїх функціях. */
  const X = { W, A, view, rig, cam, scene, spark, gate, calm, touch, STEP, get P() { return P; }, get G() { return G; }, get t() { return t; }, get leaving() { return leaving; },
    after: (s, f) => later.push({ t: t + s, f }), say: (s, sec = 6) => { if (id === 'ford') { $('say').setAttribute('aria-live', 'off'); pulseHud?.announce(s); } $('say').textContent = s; $('say').className = 'on'; sayT = sec; }, once: (k, s, sec) => { if (!told.has(k)) { told.add(k); X.say(s, sec); } },
    hear: (s) => hear(P, rig.yaw, s), aim: (p, sec = 0.7) => { aim = { ...p, t: sec }; }, stale: () => Save.stale(source), nest: pos => id === 'lake' && Save.storeLakeNest(pos, source),
    store: (next, failure = 'Не вдалося зберегти гру. Спробуй ще раз.', onSaved) => {
      if (DBG?.holdSave()) { onSaved?.(); return Promise.resolve(true); } // debug-телепорт: не пишемо в збереження, поки не натиснуто Persist state
      return queueStore(() => saveNow(next, failure, onSaved));
    }, persist: (failure = 'Не вдалося зберегти гру. Спробуй ще раз.') => {
      if (DBG?.holdSave()) return Promise.resolve(true);
      return queueStore(() => saveNow(() => G.state(P.safe), failure));
    }, flush: () => pendingStores, finish: (sec = 9) => { if (ended > 0 || leaving) return; ended = sec; refreshHud(); } };
  async function saveNow(nextOrMake, failure, onSaved) {
    if (guarded && !admitted(false)) {
      X.say('Доступ змінився. Повернися на мапу світу.', 12);
      return false;
    }
    const saved = source,
      next = typeof nextOrMake === 'function' ? nextOrMake() : nextOrMake,
      ok = id === 'ford' ? await Book2.storeBook2(next, saved) : await Save.storeMap(id, next, saved);
    if (!ok && saved === source && !X.stale()) X.say(failure, 12);
    if (ok && guarded && !admitted(false)) {
      X.say('Доступ змінився. Повернися на мапу світу.', 12);
      return false;
    }
    if (ok) await onSaved?.();
    return ok;
  }
  const live = () => started && on && !leaving && $('pause').hidden,
    text = (v) => (typeof v === 'function' ? v(G) : v);
  /** HUD мапи оновлюється лише на подіях/змінах стану, не щокадру. */
  function refreshHud() {
    if (!pulseHud) return;
    const entering = pulseHud.root.hidden;
    pulseHud.render({
      stage: G?.S?.stage,
      pulses: G?.S?.pulses,
      selected: G?.selected ?? -1,
      visible: live() && $('intro').hidden && G?.near?.(P) === true && ended <= 0 && !$('veil').classList.contains('on'),
    });
    // The note picker replaces the approach prompt. Keep save errors and results.
    if (entering && !pulseHud.root.hidden && [T.first, text(T.back)].includes($('say').textContent)) {
      sayT = 0;
      $('say').className = '';
    }
  }
  function makeHud() {
    if (!pulseHud && id === 'ford') pulseHud = createPulseHud({ onSelect: (i) => choosePulse(i) });
  }
  function choosePulse(i) {
    if (!live() || id !== 'ford' || !G || G.confirming || G.S.stage !== 1 || G.pulseDone || !G.near(P)) return;
    const was = G.selected,
      picked = G.select(i);
    refreshHud();
    if (picked === false) {
      A.miss(69);
      pulseHud?.announce('Цей імпульс уже надіслано.');
    } else if (G.selected !== was) pulseHud?.announce(`Імпульс ${G.selected + 1} обрано.`);
  }
  X.hud = refreshHud;
  X.status = (s) => pulseHud?.announce(s);
  /** saved — збережена мапа; atGate — щойно прийшли, тож стаємо біля брами. */
  function reset(saved = null, atGate = true) {
    source = saved;
    sayT = 0; $('say').className = ''; $('say').textContent = '';
    P = createPlayer(W); const at = !atGate && saved?.pos, h = at ? W.groundAt(at[0], at[1]).h : NaN; if (Number.isFinite(h)) { Object.assign(P, { x: at[0], y: h, z: at[1], safe: { x: at[0], y: h, z: at[1] } }); P.yaw = Math.atan2(-P.x, -P.z); } P.maxBeats = P.beats = M.beats ?? 1;
    G = M.create(saved); if (id === 'ford') makeHud(); else if (pulseHud) { pulseHud.destroy(); pulseHud = null; } told = new Set(); later.length = 0; aim = null; ended = -1; rest = M.rest(G).slice(0, 4).map((r) => ({ r: r.to, wave: 0 })); U.uRest.value.forEach((v, i) => { const r = M.rest(G)[i]; v.set(r?.x ?? 0, r?.z ?? 0, 0, r?.to ?? 0); }); dawn = M.dawn(G); prev = { x: P.x, y: P.y, z: P.z }; rig.yaw = P.yaw; rig.pitch = 0.2; rig.cut = true; M.reset?.(X); refreshHud();
  }
  const act = () => { if (!live() || !M.action?.(X)) return; M.act(X); refreshHud(); }, I = createInput(canvas, { playing: () => on, escape: () => pause(on), act, note(i) { if (live()) choosePulse(i); }, mute: () => mute() });
  function sim() {
    t += STEP; I.read(); if (sim.fake) Object.assign(I, sim.fake); const fw = -I.my, rt = I.mx, sy = Math.sin(rig.yaw), cy = Math.cos(rig.yaw), drive = sim.drive?.(P);
    const events = stepPlayer(P, drive ?? { x: sy * fw - cy * rt, z: cy * fw + sy * rt, jump: I.jump, hold: I.hold, sprint: I.sprint, dive: I.dive }, STEP, M.awake ?? 0, W);
    for (const e of events) { A.sfx[e]?.(); if (e === 'land') { A.landing(P.surf, P.landV); rig.land(P.landV); } if (e === 'caught') { rig.yaw = P.yaw; rig.cut = true; } }
    if (view.lush) { rusT -= STEP; const r = view.lush.step(P, STEP); if (r > 0.15 && rusT < 0) { rusT = 0.24; A.rustle(clamp(r, 0.2, 1.2)); } }
    M.step(X, STEP, events); for (let i = later.length - 1; i >= 0; i--) if (later[i].t <= t) later.splice(i, 1)[0].f();
    M.rest(G).slice(0, 4).forEach((q, i) => { const r = rest[i] ??= { r: 0, wave: 0 }; if (calm && id === 'ford') r.r = q.to; else if (r.r < q.to) r.r = Math.min(q.to, r.r + q.to / (q.sec ?? 4) * STEP); else if (r.r > q.to) r.r = q.to; r.wave = lerp(r.wave, r.r < q.to ? 1 : 0, 0.03); U.uRest.value[i].set(q.x, q.z, r.wave, r.r); }); dawn = lerp(dawn, M.dawn(G), 0.006);
    saveT += STEP; if (saveT > 8) { saveT = 0; X.persist(); } if (!leaving && inGate(W.GATE, P)) home();
    sayT -= STEP; if (sayT <= 0) $('say').className = ''; const g = M.goal(X); if ($('goal').textContent !== g) $('goal').textContent = g; const a0 = M.action?.(X) || ''; if ($('act')) { $('act').hidden = !a0 || !on; if ($('actL').textContent !== a0) $('actL').textContent = a0; } if (ended > 0) { ended -= STEP; if (ended <= 0) pause(true, true); }
    if (aim) { aim.t -= STEP; if (aim.t <= 0) aim = null; } const k = aim ? 9 : 4, near = M.look?.(X), a = near ? Math.atan2(near.x - P.x, near.z - P.z) : P.yaw + 0.8, to = aim ?? { x: P.x + Math.sin(rig.yaw + 0.9) * 1.6, y: P.y + 1.7 + Math.sin(t * 2.2) * 0.15, z: P.z + Math.cos(rig.yaw + 0.9) * 1.6 };
    for (const c of ['x', 'y', 'z']) spark.position[c] = Math.abs(to[c] - spark.position[c]) > 25 ? to[c] : lerp(spark.position[c], to[c], 1 - Math.exp(-k * STEP)); spark.rotation.y = a;
  }
  const R = {};
  function draw(dt, k = 1) {
    Object.assign(R, P); if (Math.hypot(P.x - prev.x, P.z - prev.z) < 3) for (const c of ['x', 'y', 'z']) R[c] = lerp(prev[c], P[c], k); U.uTime.value = t; const dw = DBG ? DBG.dawn(dawn) : dawn; U.uDawn.value = dw; U.uPlayer.value.set(R.x, R.y, R.z);
    rig.follow(dt, DBG ? DBG.camTarget(R) : R, { input: I, duet: null, wake: 0, focus: null }); rig.apply(dt, DBG ? DBG.fov(fov) : fov, false); U.uCam.value.copy(cam.position); const n = bunny.update(R, dt, { play: false, sleep: 0, look: spark.position }); contact.userData.update(R, bunny.st.wing); gate.draw(t, dt, true); if (n && P.grounded && on) view.footstep?.(P,t); if (n && P.grounded && on) A.step(P.surf, clamp(Math.hypot(P.vx, P.vz) / 8, 0.3, 1.2));
    view.lush?.draw(cam, rig); view.draw(G, cam, t, dt, X); light.update(dw, t, R, false, 0); DBG?.frame(dt); const sp = Math.hypot(P.vx, P.vz); if (on) A.tick(M.vitality(G), clamp(sp / 30), M.quiet?.(G) ?? false, P.gliding ? 0.4 : 0, 0);
    gl.shadowMap.autoUpdate = Q.shadowEvery === 1 || rig.cut || (draw.n = (draw.n || 0) + 1) % Q.shadowEvery === 0; cam.updateMatrixWorld(); view.reflect?.(gl,cam); post.render(scene, cam);
  }
  /** Додому крізь браму або, якщо мапу пройдено, просто далі. */
  async function home(stop = null) { if (leaving) return; leaving = true; refreshHud(); if (!await X.persist() && !Save.leaveAnyway()) { leaving = false; pause(true); return; } $('veil').className = 'on'; [81, 74, 69, 62].forEach((m, k) => A.bell(m, 0.14, k * 0.16, 3)); setTimeout(() => { home.to = stop ? Road.link(stop, id) : 'index.html?from=' + (id === 'ford' ? 'heart' : id); if (!home.hold) location.href = home.to; }, 1100); }
  addEventListener('pageshow', (e) => { if (e.persisted) location.reload(); });
  addEventListener('pagehide', () => {
    // Until the confirmation callback runs, G can lag the published slot.
    // The pulse write already owns the full snapshot, including visits.
    if (id === 'ford' && G?.confirming) return;
    if (started && !DBG?.holdSave() && (!guarded || admitted(false))) Save.saveExit(source, G.state(P.safe));
  });
  const onward = document.createElement('button'); onward.id = 'onward'; onward.hidden = true; $('back').after(' ', onward); onward.onclick = () => { const n = onward.stop; pause(false); home(n); };
  const world = document.createElement('button'); world.id = 'world'; world.className = 'b'; world.textContent = 'Мапа світу'; $('home').after(' ', world); world.onclick = async () => { if (leaving || !await X.persist() && !Save.leaveAnyway()) return; location.href = 'atlas.html?at=' + (id === 'ford' ? 'heart' : id); };
  const toSite = document.createElement('button'); toSite.id = 'site'; toSite.className = 'b'; toSite.textContent = 'На сайт'; world.after(' ', toSite); toSite.onclick = async () => { if (leaving || !await X.persist() && !Save.leaveAnyway()) return; location.href = 'site.html'; };
  const cells = (tag, row) => `<tr>${row.map((c) => `<${tag}>${c}</${tag}>`).join('')}</tr>`;
  function refreshOnward() { const n = Road.after(Road.road(), id); onward.hidden = !n; onward.stop = n; onward.textContent = n ? 'Далі: ' + n.name : ''; return n; }
  let pauseVersion = 0;
  const cross = document.createElement('button');
  if (id === 'heart') {
    cross.id = 'ford'; cross.hidden = true; cross.textContent = 'Книга II · Скляний брід';
    onward.after(' ', cross);
    cross.onclick = async () => {
      if (cross.hidden || cross.disabled || leaving || !G.done || X.stale() || !fordOpen()) return;
      const version = pauseVersion;
      cross.disabled = true;
      try {
        const { ford } = await import('./ford.js');
        const { geo } = await assets(ford.models(touch).filter(n => n !== 'bunny'));
        if (version !== pauseVersion || leaving || X.stale() || !fordOpen()) return;
        const next = ford.build(scene, {level, Q, calm, touch, G: geo});
        view.detach();
        heartRoot.add(contact, gate.root);
        heartRoot.removeFromParent();
        heartRoot.traverse(o => {
          HALOS.delete(o);
          if (!o.isSprite) o.geometry?.dispose();
          for (const m of [].concat(o.material ?? [])) m.dispose();
        });
        heartRoot.clear();
        M = ford; ({ W, id, text: T } = M);
        view = next;
        rig.W = W;
        contact = contactShadow(W);
        gate = createGate(W.GATE, '#ffd98a'); gate.open.value = 1;
        scene.add(contact, gate.root);
        Object.assign(X, { W, view, gate });
        Object.assign(window.__lumi, { W, view, gate });
        DBG?.changeMap({ W, view, contact, id });
        cross.remove(); cross.onclick = null;
        document.body.classList.remove('heart');
        document.title = 'LUMI: Скляний брід';
        history.replaceState(null,'','?m=ford');
        reset(Book2.enterBook2()); pause(false); X.say(text(G.done ? T.full : G.begun ? T.back : T.first));
      } catch (error) {
        $('pP').textContent = 'Не вдалося відкрити брід. Спробуй ще раз.';
        console.error(error);
      } finally { cross.disabled = false; }
    };
  }
  const recheck = () => {
    if (id === 'ford') admitted();
    else if (id === 'heart' && (X.stale() || !fordOpen())) cross.hidden = true;
  };
  if (id === 'heart' || id === 'ford') {
    addEventListener('storage', recheck);
    addEventListener('focus', recheck);
  }
  function pause(v, end = false) {
    const version = ++pauseVersion; cross.hidden = true;
    if (v && started) X.persist().then((ok) => {
      // Арка могла ще чекати на запис, коли відкрили меню.
      if (ok && version === pauseVersion && !X.stale()) {
        refreshOnward();
        if (id === 'heart' && G.done && fordOpen()) cross.hidden = false;
      }
    });
    sure = false; $('again').textContent = 'Почати знову'; on = !v; I.clear(); A.pause(v); $('pause').hidden = !v; $('goal').hidden = $('menu').hidden = $('jump').hidden = v; if (v && $('act')) $('act').hidden = true; refreshHud(); if (!v) { canvas.focus(); return; } $('pT').textContent = end ? text(T.end) : 'Перепочинок'; $('pP').textContent = end ? text(T.endNote) : ''; $('head').innerHTML = cells('th', text(T.head)); $('rep').innerHTML = G.report().map((r) => cells('td', r)).join(''); const n = refreshOnward(); (end && n ? onward : $('back')).focus(); }
  const label = () => { $('mute').textContent = muted ? 'Увімкнути звук' : 'Вимкнути звук'; }; label();
  function mute() { muted = !muted; A.mute(muted); label(); if (id === 'ford' || X.stale() || (guarded && !admitted(false))) return; const s = Save.load(); s.mute = muted; Save.store(s); }
  $('go').onclick = () => { if (guarded && !admitted()) return; $('intro').hidden = true; started = true; A.start(muted); pause(false); $('veil').className = ''; if (G.done) X.say(text(T.full), 5); else if (G.begun) X.say(text(T.back), 6); else X.once('go', text(T.first), 7); }; $('menu').onclick = () => pause(true); $('back').onclick = () => pause(false); $('home').onclick = () => { pause(false); home(); }; $('mute').onclick = mute;
  $('again').onclick = async () => {
    if (!sure) { sure = true; $('again').textContent = text(T.forget); return; }
    $('again').disabled = true;
    try {
      if (guarded && !admitted()) return;
      await X.flush();
      const fresh = await (id === 'ford' ? Book2.wipeBook2(source, Book2.book2State) : Save.wipeMap(id, source, M.read));
      if (!fresh || Save.stale(fresh)) {
        checkSave();
        $('pP').textContent = X.stale() ? 'Гру змінено в іншій вкладці. Завантаж останню версію.' : id === 'ford' ? 'Не вдалося скинути Книгу II. Спробуй ще раз.' : 'Не вдалося скинути главу. Спробуй ще раз.';
        return;
      }
      if (id === 'ford') {
        reset(Book2.enterBook2(fresh));
        pause(false);
        checkSave();
        await X.persist();
        checkSave();
        return;
      }
      if (guarded) fresh.visits = 1;
      reset(fresh);
      pause(false);
      checkSave();
      await X.persist();
      checkSave();
    } finally { $('again').disabled = false; }
  };
  addEventListener('visibilitychange', () => { if (document.hidden && on) pause(true); });
  if (!admitted()) return;
  if (id === 'ford') reset(Book2.enterBook2()); else { const s = Save.loadMap(id, M.read); s.visits++; reset(s, from || !s.visits); } if (from) history.replaceState(null, '', location.pathname + (new URLSearchParams(location.search).has('m') ? '?m=' + id : '')); gate.open.value = 1; view.warm?.(); draw(0.001); await new Promise((r) => setTimeout(r)); $('go').disabled = false; $('go').textContent = G.begun ? 'Повернутися' : 'Почати'; soundUi(); if (from) $('go').click();
  const checkSave = Save.watchSave(() => source);
  if (wantDebug) try { DBG = (await import('./debug-menu.js')).mount({ THREE, id, W, gl, scene, cam, post, light, rig, bunny, contact, spark, X, view, Q, level, choice, gpu, touch, resize, adapt, setRes: (v) => { res = v; }, U, LOOK, HALOS, baseFov: () => fov, refreshMaterials: () => scene.traverse((o) => { for (const m of [].concat(o.material ?? [])) m.needsUpdate = true; }), get P() { return P; }, get G() { return G; } }); } catch (e) { console.warn('debug-menu', e); }
  let last = performance.now(); function frame(now) { requestAnimationFrame(frame); const dt = Math.min((now - last) / 1000, 0.1); last = now; frame.ms = lerp(frame.ms ?? 16, dt * 1000, 0.05); if (on) { if (choice === 'auto' && !DBG?.manual) { const a = adapt.push(dt * 1000); if (a && a.res !== res) { res = a.res; resize(); } } else if (res !== 1) { res = 1; resize(); } } if (frame.hold || (!on && $('intro').hidden)) return; if (on) { acc += dt; while (acc >= STEP) { prev = { x: P.x, y: P.y, z: P.z }; sim(); acc -= STEP; } } draw(Math.max(dt, 0.001), acc / STEP); } requestAnimationFrame(frame);
  window.__lumi = { get controls() { const { mx, my, hold, dive, sprint } = I; return { mx, my, hold, dive, sprint }; }, W, X, view, home, gate, rig, act, get P() { return P; }, get G() { return G; }, get F() { return G; }, get on() { return on; }, get ms() { return frame.ms; }, get hud() { return pulseHud; }, level, adapt, hold: (v) => { frame.hold = v; }, drive: (f) => { sim.drive = f; }, fake: (f) => { sim.fake = f; }, run: (s, live = false) => { for (let i = 0; i < s * 60 && on; i++) { prev = { x: P.x, y: P.y, z: P.z }; sim(); if (live && i % 6 === 0) draw(0.1); } }, draw: (n = 30) => { for (let i = 0; i < n; i++) draw(0.05); }, gl };
}
