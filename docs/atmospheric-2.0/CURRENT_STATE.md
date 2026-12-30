# LUMI — Current State

**Audit target:** `feat/atmospheric-2-audit` at commit `906f22e36c6f94b92e14e16f6f27f475dcf23d11` (`906f22e`), same commit as `origin/main`.
**Audit date:** 2026-12-30. **Method:** read-only inspection plus the read-only test runs listed below.

## 1. Snapshot

| Fact | Value |
|---|---|
| Branch / HEAD | `feat/atmospheric-2-audit` / `906f22e36c6f94b92e14e16f6f27f475dcf23d11` |
| `origin/main` | `906f22e36c6f94b92e14e16f6f27f475dcf23d11` (HEAD is not ahead of it) |
| Local `main` ref | `a2a1da2` (behind `origin/main`; use `origin/main` as the comparison base) |
| Node / npm | `v24.24.0` / `11.21.3` |
| Python | `3.9.6`; Python `playwright` is **not installed** in this environment |
| Host used for probes | macOS 26.5.2, arm64, Apple M5; Chrome `159.0.8154.113` |
| Firefox.app | not installed locally |
| Blender | not on `PATH`, `/Applications/Blender.app` absent |
| Working tree | Audit-only: this PR adds `docs/atmospheric-2.0/` (these artifacts, a copy of the supplied handoff, `PERFORMANCE_BASELINE.json` and JPEG evidence). No runtime code changed. All runtime evidence in these documents refers to `906f22e`. |

### Open PR #54 (known pending change, not merged)

- PR **#54**, `feat/lumi-book2-pulse`, is **OPEN**, base `main`, mergeable, head `e467497f6b95f529394e069024f7749b19cd8c97`; commits `64e7f09`, `63e4481`, `e467497`. It is **not** an ancestor of `906f22e` (`git merge-base --is-ancestor` returns false). `fix/ford-pulse-54` also points at `e467497`.
- The branch is 3 commits ahead: `web/js/book2-hud.js` and `web/js/ford-pulse.js` are new; `web/js/ford.js`, `ford-view.js`, `book2-save.js`, `save.js`, `input.js`, `map-shell.js`, `offline.js`, `sw.js`, `map.html` and tests change.
- Its README updates Book II from stages 1–2 to **stages 1–3**: impulses at the golden tree, pulse HUD, Book II save content v2 `{ v: 2, ford: { stage, visits, pulses } }` with v1→v2 migration. It still does **not** add `book2-route.js`, `book2-wind.js`, `book2-companion.js`, `book2-wardrobe.js`, or `book2-audio.js`; those remain listed as next stages (`docs/book2/ford/README.md:28-33` on `906f22e`; PR head lines 46-50).
- Therefore: Book II stage 3 is **pending in PR #54**, not available on `main`; the later Book II modules are **not started**.

## 2. Dependencies

`package.json` has no runtime dependencies. Its only devDependencies are pinned exact versions:

| Dependency | Version | Role | Evidence |
|---|---:|---|---|
| `three` | `0.170.0` | DevDependency for the asset/test tooling; the browser loads the vendored copy via import map | `package.json:13`; `web/index.html:40`; `web/vendor/three/three.module.min.js` |
| `gltfpack` | `1.3.0` | Meshopt compression in `npm run models` / `npm run pack` | `package.json:13`; `tools/pack-assets.js` |
| Playwright (Node) | `1.66.1` | Required by many `tests/*-browser.cjs` scripts. Present in this checkout’s `node_modules` but **not declared** in `package.json` or `package-lock.json` | `package-lock.json` lists only `gltfpack` and `three`; `tests/heart-browser.cjs:1` |
| Playwright (Python) | CI installs `1.55.0` | CI screenshots and offline browser checks | `.github/workflows/lumi-evidence.yml:33`; not installed here |

The game itself is static ES modules with no bundler: `web/index.html:40` and `web/map.html:11` use an import map with `three` → `./vendor/three/three.module.min.js`; `web/` is served as-is. Node logic tests import the pure modules directly. Fonts are vendored too (`web/index.html:9`; `web/vendor/fonts/fonts.css`), and `tests/atlas.test.js:18` asserts there are no external `http:`/`https:` resource URLs. The old README sentence saying Three.js and fonts come from a CDN (`README.md:11`) is stale.

## 3. How to run

### Game

```sh
python3 tools/serve.py          # http://localhost:8123
python3 tools/serve.py 8123 --lan
```

`tools/serve.py` serves `web/` with `Cache-Control: no-cache`, and rewrites `js/*.js` URLs in HTML to `?v=<mtime>` through the import map, because a plain `http.server` can mix stale and fresh modules (`tools/serve.py:1-6`, `16-37`, `43-45`). It is a static server; it does not build anything.

### Tests and offline manifest

```sh
npm test                         # node --test tests/*.test.js
npm run offline                  # rewrites web/js/offline.js and web/sw.js
npm run offline -- --check       # verify the generated manifest is fresh
```

- `npm test` on this commit/machine: **27 test files, 256 tests, 256 pass, 0 fail**, Node reported `duration_ms 4039.85`, wall time 4.12 s. One of the 256 is `tests/site-guest.test.js`, which launches real Chrome through `tools/chrome.js` (it took 3.15 s and is skipped when Chrome is unavailable).
- `npm run offline` regenerates the service-worker file list, SHA-256 integrity table and version stamp from all of `web/` except the skip list (`tools/offline.js:7`, `14-36`). On this commit, `npm run offline -- --check` exits 0 and the current version is `12206979dbd8` (`web/sw.js:4`, `web/js/offline.js:2`).
- Freshness is enforced by `tests/atlas.test.js:16-18`, so a changed `web/` file without a regenerated manifest fails `npm test`.

Other documented checks (`python3 tests/browser.py ...`, `python3 tools/device-check.py`, `node tools/story.js`, `node tools/perf.js`) and their exact prerequisites are in `DEVICE_COMPATIBILITY.md`.

### Audit-time probes (read-only, this machine/Chrome 159/M5)

| Probe | Result |
|---|---|
| `npm test` | 256/256 pass, 4.04 s Node duration |
| `npm run offline -- --check` | exit 0 |
| `node tools/story.js story` | **34 `ok`, 0 `FAIL`**, no console errors (full valley story script in Chrome; this Node port does not perform the post-reload assertion that `tests/browser.py`’s story mode performs) |
| `node tools/story.js walk` | **fails** with `SyntaxError: "undefined" is not valid JSON`. This is a stale browser assertion, not a game failure: the script still parses `localStorage['lumi.walk.v1']` (`tests/browser.py:73`, `82`), while the current save layer writes `lumi.walk.v2` (`web/js/save.js:35`, `44`; confirmed by `tests/site-guest.test.js:52`). |
| `node tools/perf.js high` | Draw-cost probe on Apple M5, Chrome 159, 1920×1080 DPR1 high: median 25.4–32.9 ms, P95 41.9–105.2 ms, 188–333 draw calls, 1.57–2.63 M triangles across six scenes. The tool measures draw plus `readPixels` sync in uncapped headless Chrome (`tools/perf.js:3`, `6-9`); it is a comparison metric, not a smoothness/FPS claim. The companion baseline JSON records a separate 1280×720 high run at P95 10.3–15.7 ms. |

## 4. Architecture

### 4.1 Entry points and runtimes

| Entry | Loader | Role / notes |
|---|---|---|
| `index.html` | `web/js/main.js` | **Awakening Valley** and the title screen. This is the large adventure runtime: scene, player, quests, HUD, audio, save, adaptive quality. Also serves the “Просто гуляти” walk mode and guest-from-site entry. |
| `map.html?m=<id>` | `web/js/map-shell.js` + dynamically imported `js/<id>-main.js` | Map route for `lake`, `village`, `isles`, `night`, `heart`, `ford` (`web/map.html:18-19`). The shell supplies canvas, renderer, loop, input, audio, save, pause, gate and Book II access. |
| `forest.html` | `web/js/forest-main.js` → `runMap` | The forest map has its own HTML file but uses the shared shell (`web/js/forest-main.js:1-5`, `51`). |
| `atlas.html`, `site.html`, `memories.html` | page scripts | Atlas/site/memories entry pages; outside the 3-D runtime. |
| `lab.html` | lab scripts | Separate 1.2 test section; explicitly skipped by the offline manifest (`tools/offline.js:7`). |

Runtime model: static files, ES modules, no build. Three.js is only imported by rendering/view modules; rules, physics, save and map logic are pure Node-testable modules (`docs/ARCHITECTURE.md:4`). LocalStorage holds user progress; the save layer adds an IndexedDB write queue and generation snapshots (§4.3).

### 4.2 Road and shared `map-shell` lifecycle

- `Road.STOPS` is the fixed Book I order: `forest → lake → village → isles → night → heart` (`web/js/road.js:10-15`). Valley is the implicit first page (`index.html`). `Road.road()` loads each stop’s state through its own reader; `canEnter()` is the single content/progress/guest decision point (`web/js/road.js:17-19`, `36-46`). `mission.js` defines map completion criteria (`web/js/mission.js:11-47`).
- `runMap(M)` (`web/js/map-shell.js:25-199`):
  1. Reads `W`, `id`, `T`; enforces guest/story access for `night`, `heart`, `ford`; redirects to atlas/index when refused (`25-36`).
  2. Decides whether to load the debug menu (only `?debug`, `lumi.debug.enabled`, or localhost; `37`), loads models, creates `WebGLRenderer`, scene, camera, `Post`, `Lighting`, `CameraRig`, player avatar, Spark, contact shadow, gate, and calls `M.build(sceneOrHeartRoot, …)` (`38-46`).
  3. Builds `X`, the object map modules receive. It supplies state, `persist()`, `say()`, `once()`, `after()`, `hear()`, `aim()`, `stale()`, `nest()`, `finish()` (`50-65`). `reset()` recreates the player and `M.create(saved)` and resets HUD/rest state (`67-72`).
  4. Runs a fixed 1/60 s simulation with `createInput`, `stepPlayer`, map `M.step`, `M.awake`, `M.rest`, `M.dawn`, `M.goal`, `M.action`, `M.look`; auto-saves every 8 s; handles the gate, pause/end and the `onward`/world/site buttons (`73-100`, `144-199`).
  5. `home()` persists, plays bells, fades the veil and navigates. For `ford`, home goes to `index.html?from=heart`; for other maps it goes to `index.html?from=<id>` (`94`). `pagehide` calls `Save.saveExit` and `pageshow` reloads a restored page (`95`). Storage/focus events re-check guarded access (`148-151`).
- **Heart → Ford hot swap** is the only in-shell scene replacement (`web/js/map-shell.js:103-143`):
  1. Shows a `#ford` button when the Heart is done, the save is not stale and `fordOpen()`; click awaits `import('./ford.js')`, then loads Ford-only models (`111-113`).
  2. Builds Ford into the existing scene, calls `view.detach()`, moves contact shadow and gate into `heartRoot`, removes `heartRoot`, traverses it to delete `HALOS`, dispose geometries and materials, clears it, then swaps `M`, `W`, `id`, `view`, `rig.W`, contact shadow and gate; updates `X` and `window.__lumi`; notifies the debug menu; removes the button; replaces the URL to `?m=ford`; calls `reset(Book2.enterBook2())` (`114-137`).
  3. Cleanup is a hand-written checklist. It disposes `geometry` and `material` on the Heart root but does not dispose material textures (e.g. `material.map`) in that loop; Book II’s own README says future in-shell routes will need explicit release of **Mirror and Lush** resources (`docs/book2/ford/README.md:30-31`).
- The shell itself hard-codes map identity in several places: the guarded-id list (`28`), Ford-specific entry (`32`), Book II persistence branch (`62`), Ford home target (`94`), Heart-only cross button (`103`), Ford-only `admitted` recheck and heart cross hiding (`144-147`), Ford-specific pause/`stale`/wipe/reset branches (`158`, `163`, `170`, `176-184`, `194`), and the dynamic `ford.build` call (`114`). `map.html:18` and `save.js:8-10` keep separate map-id lists. This works for the current 7 maps but is not a generic multi-map transition API.

### 4.3 Save slots

The storage layer is more than `lumi.v1`: per-map slots were migrated to **v2 keys** while the payload still uses `v: 1` on `main` (except Book II content under PR #54). This is the actual state on `906f22e`:

| Logical slot | Current active key | Details |
|---|---|---|
| Valley adventure | `lumi.v2` (legacy fallback `lumi.v1`) | `save.js:7`, `35`, `44`. After a profile reset the active key can be `lumi.v2@<profileId>`. |
| Valley walk | `lumi.walk.v2` | Logical `KEYS.walk = 'lumi.walk.v1'` (`26`); `currentKey` rewrites `.v1`→`.v2` (`35`); `profile()` returns no id for walk (`38`). README says `lumi.walk.v1` (`README.md:41`) — stale. |
| Map slot | `lumi.<id>.v2`, legacy `lumi.<id>.v1` | `id ∈ {forest, lake, village, isles, night, heart, book2}`; `MAPS`/`SLOTS` and `slot()` are at `save.js:8-11`, `174-177`. |
| Lake nest | `lumi.lake.nest.v2` | Logical key `lumi.lake.nest.v1` (`192`); written through the same `record`/`publish` helpers so `currentKey` makes it v2. Not in `SLOTS`; explicitly survives `wipeMap('lake')` (`189-199`). Tests refer to `lumi.lake.nest.v2` (`tests/nest.test.js:98`, `120`). |
| Book II | `lumi.book2.v2` | Logical slot `lumi.book2.v1`; registered in `SLOTS` (`save.js:9-10`) and read/written through `book2-save.js:24-27`. Payload on `main` is `{v:1, ford:{stage,visits}}` (`book2-save.js:5-22`); PR #54 changes content to v2. |
| Profile reset marker | `lumi.profile.reset` | `save.js:36-43`, `202-223`; `!` suffix means cleanup is pending. Active keys after reset get `@<profileId>` generation suffixes. |
| Guest flag | `lumi.guest.v1` in **sessionStorage** | `save.js:241-249`; an old localStorage flag is deleted, not adopted. |
| Pending exit | `lumi.exit.<random>` entries | `save.js:112-139`; recovered by other tabs/next open through the serialized queue. |
| Write queue | IndexedDB DB `lumi.save.queue`, object store `writers` | `save.js:85-110`; localStorage stays the data store; a single readwrite transaction serializes writes. |
| Quality choice | `lumi.quality` | `quality.js:9-11`; stores a profile name, not part of save slots. |

Each localStorage slot holds an envelope built by `publish`: `{ raw, legacy, generation }` (plus a one-shot `cleanup` flag after a wipe). `record()` validates the envelope and the payload version, throwing `Unreadable` if corrupt/unknown (`save.js:48-66`). `WeakMap` snapshots detect writes by other tabs (`30-31`, `77-84`). `saveExit` supports `pagehide` even though the async queue may not finish (`112-139`). `watchSave` shows a conflict notice and offers a download of the original bytes (`263-325`).

### 4.4 Game modes

- **Adventure** is the default: `Save.load()` (`lumi.v2`), mission/chapter goals, `Hud` DOM, `lumi.book2` after the Heart, etc. `main.js` state is `S`, `walking=false`; the mode machine uses `'title'`, `'play'`, `'duet'`, `'finale'`, `'leave'`, `'evening'` (`web/js/main.js:59`, `237-244`, `249-298`).
- **Walk** (“Просто гуляти”) is entered through `enter(true)` and `begin()` (`web/js/main.js:233-243`, `$('walk').onclick` at `245`). It loads the separate `Save.load('walk')` slot, sets world to awake via `walkState()` (`save.js:27-28`: stones `[0,1,2]`, finale true, memories `[0,1,2]`), hides quest/counters/text/wings via the `.walk` CSS (`index.html:20`), shows toys, adds the “Час спати” evening flow, and does not offer “Почати спочатку”. Guest walk from the site is the same mode plus a session flag; it only enters the valley and writes nothing to story slots (`save.js:241-249`; `map-shell.js:27-36`).
- **Guest** is a per-tab entry state, not a separate save slot: `Save.isGuest()` uses `sessionStorage`; direct entry to a non-valley map is refused/redirected; guest cannot pass `map-shell` guards (`map-shell.js:28-36`). Adventure and walk both use the same player/world code, but separate slots.

### 4.5 Quality profiles and adaptive quality

`web/js/quality.js:2-8` defines four profiles:

| Profile | DPR | MSAA | Shadow | Shadow cadence | Rays/Bloom/AO | Fur | Grass | Notes |
|---|---:|---:|---:|---:|---|---:|---:|---|
| `low` | 0.8 | 0 | 1024 | every 2 | off/off/off | 0 | 0.45 | `lite`; reflection off |
| `medium` | 1 | 2 | 1536 | every 2 | on/on/off | 5 | 0.75 | reflection 384 |
| `high` | 1.5 | 4 | 2048 | every 1 | on/on/on | 11 | 1 | reflection 512 |
| `mobile` | 1.35 | 0 | 1024 | every 2 | off/off/off | 4 | 0.45 | `lite`; reflection off |

- Choice is `readChoice()` from `lumi.quality`; `saveChoice()` writes it. `guess(gpu, touch)` returns `low` for `SwiftShader/llvmpipe/software`, `mobile` for a coarse pointer, `high` for matching GPU names, otherwise `medium` (`quality.js:10-15`).
- **Valley (`main.js`)** reads `choice` and `level` at setup, sets `res`, then applies profiles in `setQuality()` (shadow size, LOD, foliage density, fur, dust count, resize). Auto mode starts at `guess()`; its **own** `adapt(raw)` loop is at `main.js:354-365`. `LEVELS` there is only `['low','medium','high']` (`44`), and `adapt` lowers resolution first, then steps down a profile when `i>0`, then can lower resolution to 0.62; it has **no 30 fps fallback** and does not handle the `mobile` profile in the ladder.
- **Maps (`map-shell.js`)** construct `new Adaptive({ levels: [level], level })` (`46`). That class lowers resolution to `min` (0.65) and then switches the target to 30 fps when `floor` is set (`adaptive.js:3-24`). Because the shell passes only `[level]`, maps cannot step through a profile ladder, and `mobile`/`low` behavior differs from the valley’s inline controller. `docs/1.2/known-issues.md:13` explicitly says the quality controller and phone profile were only on the test section while the game used the old automatic selection; the code has since gained `mobile` in `quality.js`, but the two controllers remain divergent.

### 4.6 Offline service worker

- `web/sw.js` is generated. It contains `VERSION` and an `INTEGRITY` map of all precached files (`sw.js:3-186`); current version `12206979dbd8`. The generator skips lab/models pages, `js/lab.js`, `js/bench.js`, and non-`oak/trees/cliff` proto assets (`tools/offline.js:7`).
- Install opens cache `lumi-<VERSION>`, fetches/validates every file, skips waiting; activate removes old `lumi-*` caches and claims clients (`sw.js:187-213`). Fetch is network-first for same-origin GETs, with a validated cache fallback; HTML has a Vercel feedback-script strip and SHA-256 validation (`190-233`). A message handler answers `offline-ready` with version + completeness and can refill damaged entries (`235-260`).
- `web/js/offline.js` registers the worker only in a secure context with `navigator.serviceWorker`; it waits for the document, registration, an active worker, and a `complete:true` reply; it requests persistent storage; it reports status into `#offline`/`#off` when present (`offline.js:1-49`). Both `index.html:67` and `map.html:20` load it. On an insecure `http://192.168…` LAN address the game runs but offline caching is not available (`docs/1.2/offline-atlas.md:13-17`; `offline.js:16`).
- The manifest freshness gate is `tests/atlas.test.js:16-18`; no external URLs are allowed. Current check passed.

## 5. Tests and browser harnesses

### Node tests

- `npm test` = `node --test tests/*.test.js` (`package.json:6`): **27 files / 256 tests**, all pass here. Coverage areas include save/sanitization/multitab, route/atlas/access, valley and chapter logic, forest/lake/village/isles/night/heart, physics/ground/slice/adaptive, input, catalog, offline/SW, and one Chrome-backed `site-guest` check.
- Test declarations per file (approx.): `logic.test.js` 52, `lake.test.js` 29, `multitab.test.js` 17, `isles.test.js` 17, `forest.test.js` 15, `access.test.js` 14, `nest.test.js` 13, `village.test.js` 11, `slice.test.js` 11, `valley.test.js` 8, `input.test.js` 8, etc. The authoritative count is the test runner’s 256.

### Browser/device harnesses present on `906f22e`

| Script | Browser/tool | What it covers | How to run (see `DEVICE_COMPATIBILITY.md` for prerequisites) |
|---|---|---|---|
| `tests/browser.py` | Python Playwright + Firefox (hard-coded macOS cache path, `browser.py:10`) | `story`, `walk`, `shots`, `perf` | `python3 tests/browser.py story /tmp/out`; `shots /tmp/out desktop high`; etc. Python Playwright is absent here, so not run. |
| `tests/offline_browser.py` | Python Playwright + Chromium | offline/SW behavior | `python3 tests/offline_browser.py` |
| `tests/touch.py` | Python Playwright + Chromium mobile emulation | two-finger movement vs keyboard, jump/glide/dive | `python3 tests/touch.py lab\|game [outdir]` |
| `tests/audio.py` | Python Playwright + Chromium/WebKit/Firefox; iPhone UA emulation | audio unlock, background, suspended context, silent track | `python3 tests/audio.py [chromium webkit firefox iphone]` |
| `tests/book.cjs` | Node Playwright + Chromium | browser book/story scenario (header/`book-route` workflow) | `node tests/book.cjs` |
| `tests/heart-browser.cjs` | Node Playwright + Chromium | Heart of the World, optional `--legacy`, `--touch` | `node tests/heart-browser.cjs` |
| `tests/ford-route.cjs`, `ford-browser.cjs` | Node Playwright + Chromium (`CHROME` for local Chrome) | Book II route, save/reset/access; `ford-browser` supports quality/`VIDEO`/`MOTION`/`UNCAPPED` | `node tests/ford-route.cjs`; `node tests/ford-browser.cjs high` |
| `tests/night-browser.cjs` | Node Playwright + Chromium | night map; `--full`, `--touch` | `node tests/night-browser.cjs` |
| `tests/isles-browser.cjs`, `isles-touch.cjs` | Node Playwright + Chromium | isles route/offline/save; touch | `node tests/isles-browser.cjs`, `node tests/isles-touch.cjs` |
| `tests/village-walk.cjs` | Node Playwright + Chromium | village walk route | `node tests/village-walk.cjs` |
| `tests/save-race.cjs`, `save-recovery.cjs`, `save-upgrade.cjs` | Node Playwright + Chromium | multi-tab race, recovery, upgrade from an older web dir | `node tests/save-race.cjs [--http]`; `node tests/save-recovery.cjs`; `node tests/save-upgrade.cjs /path/to/old/web` |
| `tools/story.js`, `tools/perf.js`, `tools/perf-maps.js`, `tools/world-audit.js` | Node + Chrome via `tools/chrome.js` (no Playwright) | story/walk, valley/Map perf probes, audit screenshots | `node tools/story.js story`; `node tools/perf.js high`; etc. |
| `tools/device-check.py` | LAN server + report POST; optional headless Firefox | named-device frame-time reports | `python3 tools/device-check.py`; `python3 tools/device-check.py firefox` |
| `tests/site-guest.test.js` | Node test + real Chrome via `tools/chrome.js` | guest entry, walk save v2, no title flash | included in `npm test`; skipped if Chrome missing |

**Important:** `tests/device-check.py` **does not exist** in this checkout. The device-check implementation is `tools/device-check.py` only. Also, `tests/browser.py` is stale in its `walk` scenario (see §3 and `TECHNICAL_DEBT.md`), and many `.cjs` scripts need the undeclared Node Playwright 1.66.1. Details and run commands are in `DEVICE_COMPATIBILITY.md`.

### CI (not a substitute for device evidence)

- `.github/workflows/lumi-evidence.yml` runs `npm test`, installs Python Playwright 1.55.0 + Chromium, runs `tools/evidence.py ci out` and `tests/offline_browser.py`, and uploads screenshot artifacts. Its comment says screenshots are software-rendered and suitable for appearance comparison, not speed (`lumi-evidence.yml:23-35`).
- `.github/workflows/lumi-game.yml` runs `npm test` (and for `main`-based PRs `npm run pack:check` and `npm run offline -- --check`) on Node 24. The `.cjs` Node Playwright harnesses are not part of either workflow.

## 6. What is working / what is not started

| Area | State at `906f22e` | Evidence / caveat |
|---|---|---|
| Awakening Valley Book I story, chapter, duet, flights, HUD, walk/evening | **Working** | `npm test` passes; `node tools/story.js story` = 34/34 in Chrome, no console errors (no post-reload assertion in that Node port). |
| Book I maps: forest, lake, village, isles, night, heart | **Implemented on main** | All use `map-shell` + map modules; Node tests include these maps. Not every map browser harness was re-run in this audit. |
| Book II “Glass Ford” stages 1–2 | **Implemented on main** | `web/js/ford.js` stage 0→1 at the golden tree; own `lumi.book2` slot; access via completed Heart (`ford-access.js:4-8`). Node book2 tests pass. |
| Book II stage 3: impulses, pulse HUD, Book II save v2/migration | **Pending in open PR #54** | `feat/lumi-book2-pulse` up to `e467497`, not merged; adds `ford-pulse.js`, `book2-hud.js`, PR README stages 1–3. |
| Book II `book2-route.js`, `book2-wind.js`, `book2-companion.js`, `book2-wardrobe.js`, `book2-audio.js` | **Not started** | Listed as next stages in `docs/book2/ford/README.md:28-33` (and in PR #54 next steps). |
| Atmospheric 2.0 implementation | **Not started** | This branch is audit-only: `docs/atmospheric-2.0/` holds these artifacts and evidence; no feature code. The first slice (A2.0-01) is specified in `MIGRATION_PLAN.md`, not implemented. |
| Target-device 60 fps / P95, physical iPhone/Android, Safari-with-GPU | **Not verified / BLOCKED** | `docs/PERFORMANCE_BUDGET.md:7-12` marks Medium/High/Mobile unverified; `docs/review-1.1.md:91` says real iPhone/Android/Safari-with-GPU not checked; Book II README says physical targets not checked. |
| WebGPU renderer | **Not started / no code path** | Renderer is `THREE.WebGLRenderer` (`main.js:39`, `map-shell.js:41`); no `navigator.gpu`/WebGPU usage found; `index.html:59` still says WebGL 2 is required. |
| Blender-based asset workflow | **Not available locally** | `blender` is not installed here; main valley models are code-generated (`README.md:49`, `74`), and LumiFactory records Blender 4.3.2 as its tool (`LumiFactory/README.md:3`, `7`). |
