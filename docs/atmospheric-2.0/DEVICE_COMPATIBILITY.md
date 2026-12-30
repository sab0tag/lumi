# LUMI — Platform, Browser and Device Compatibility

**Target:** `906f22e36c6f94b92e14e16f6f27f475dcf23d11` (`origin/main`).
**Rule:** per `AGENTS.md:4`, missing evidence is **BLOCKED**, not PASS. A performance claim must name the physical device, browser and quality (`CLAUDE.md:8`). Browser emulation and headless runs are useful for appearance/controls, but they are not target-device proof.

## 1. Platform requirements and claims found in code/docs

| Area | Claim / implementation | Where |
|---|---|---|
| Renderer | **WebGL 2 is required.** The game constructs `THREE.WebGLRenderer`; the load-error copy explicitly says “Для гри потрібен WebGL 2.” There is no WebGL 1 fallback and no WebGPU renderer path. | `web/index.html:59`; `web/js/main.js:39`; `web/js/map-shell.js:41`; Three r170 vendored at `web/vendor/three/` (`web/index.html:40`) |
| Delivery | Static files under `web/`, ES modules, import map, **no bundler**. Local server must add module versioning/no-cache; plain `http.server` can mix old/new modules. | `web/js/main.js` / `web/js/map-shell.js` imports; `tools/serve.py:1-6`, `16-37`; `README.md:11` |
| Desktop browsers | Chrome is the primary browser in the documented workflow. `tests/browser.py` uses a Firefox build; many Node CJS harnesses use Chromium via Playwright; `tools/chrome.js` launches system Chrome. | `README.md:57-69`; `tests/browser.py:4`, `10`; `tools/chrome.js:8` |
| Firefox special case | On a MacBookPro11,3 (OpenCore Patcher, macOS 15), the README says Chrome 159 and the Safari engine do **not** provide WebGL from that GPU, while Firefox runs the game. `docs/review-1.1.md:87` reports the full story passes in Firefox on that card. | `README.md:13`; `docs/review-1.1.md:87` |
| Safari / WebKit | `audio.js` has a `webkitAudioContext` fallback. `docs/review-1.1.md:89-90` reports WebKit 26 on Linux (iPhone 13 profile, no GPU) loaded and accepted touch but did not produce a full frame in 5+ minutes; Safari 18.6 on the unsupported-GPU Mac did not start. Real Safari with a supported GPU remains **unverified** (`:91`). | `web/js/audio.js:48`; `docs/review-1.1.md:89-91` |
| iPhone / iOS | iOS is a first-class target in the audio code: `navigator.audioSession.type = 'playback'`, a silent looping `<audio>` fallback on iPhone/iPad/iPod, gesture/tap re-unlock, suspended/interrupted-context recovery, verification that `currentTime` actually advances. Manual test steps and the “emulation does not replace a real iPhone” rule are documented. | `web/js/audio.js:6-14`, `19-35`, `43-49`; `docs/preview.md:33-57`; `tests/audio.py:1-2`; `docs/1.2/known-issues.md:14` |
| iPhone / PWA | Safari “Share → Add to Home Screen” is the documented install path; the PWA's progress is **separate** from the Safari tab. Manifest/apple-touch meta are present. | `docs/1.2/offline-atlas.md:17`; `web/index.html:10`; `web/manifest.webmanifest` |
| Android | No physical Android evidence. `docs/review-1.1.md:88` reports Chromium 140 with a Pixel 7 profile and software rendering: launch, touch movement, jump button and a frame worked; speed is not meaningful. The budget’s Pixel 7 target is marked unverified (`docs/PERFORMANCE_BUDGET.md:8`). | `docs/review-1.1.md:88`; `docs/PERFORMANCE_BUDGET.md:8` |
| Offline / SW | Offline precache requires a **secure context** (`isSecureContext`) and `navigator.serviceWorker`. Works on localhost/HTTPS; an `http://192.168…` LAN address runs the game only while the server is up. Install is all-or-nothing: the worker validates every file and answers `offline-ready` with a version and `complete` flag. | `web/js/offline.js:14-30`; `web/sw.js:187-260`; `docs/1.2/offline-atlas.md:13-17` |
| Offline / network | The game has no external URLs; Three.js, fonts and other runtime files are local. `tests/atlas.test.js:18` asserts no `http(s)` resource refs. README’s “Three.js and fonts load from CDN” sentence is stale. | `web/index.html:9`, `40`; `web/sw.js:3-186`; `tests/atlas.test.js:16-18` |
| Storage | Progress is in `localStorage`; writes are serialized by an IndexedDB queue (`lumi.save.queue`) with generation snapshots and conflict handling. No server-side progress. Session guest flag is in `sessionStorage`. | `web/js/save.js:85-139`, `241-249`; `docs/ARCHITECTURE.md:4` |
| Touch controls | Pointer events: left 45% (`STICK.zone`) is a virtual stick, the rest looks around; the `#jump` button is wings/jump; dragging down from wings while airborne triggers dive. Touch cancellation/visibility/blur clear held actions. `pointer: coarse` reveals touch hints/buttons. | `web/js/input.js:20`, `39-63`; `web/index.html:31-35`; `web/map.html:8`, `10` |
| Safe area | `viewport-fit=cover` and `env(safe-area-inset-*)` are used for title, HUD, menu, wings, jump and dialogs on both valley and map pages. | `web/index.html:2`, `16`, `22-25`, `31-35`; `web/map.html:1`, `6`, `8`, `10` |
| Reduced motion | `prefers-reduced-motion` is checked in CSS (loader, page transitions) and in JS (`calm`) for camera and some scene animation. It is not a universal “freeze all gameplay motion” switch. | `web/index.html:38`; `web/js/loader.js:12`; `web/js/main.js:35`; `web/js/map-shell.js:26`; `web/js/heart-view.js:123` |
| Fonts | Nunito and Philosopher woff2 files are vendored under `web/vendor/fonts` and included in the service-worker manifest; no CDN needed. | `web/index.html:9`; `web/sw.js:172-179`; `web/vendor/fonts/fonts.css` |
| Accessibility | DOM HUD with `aria-live`, `role`, labels, focusable native buttons; minimum 44 px targets in valley CSS; 46 px on map pages; menu uses `role="dialog"`. This is a solid base, not evidence of a formal WCAG audit. | `web/index.html:14`, `41-48`; `web/map.html:4`, `12`; `web/js/hud.js:8-40`; `docs/1.2/access-roadmap.md` |
| CI rendering | `lumi-evidence.yml` uses software Chromium for screenshots (comment: suitable for appearance, not speed); `lumi-game.yml` runs Node tests on Node 24. Neither is a physical-device performance proof. | `.github/workflows/lumi-evidence.yml:23-35`; `.github/workflows/lumi-game.yml:16-33` |

## 2. Verification status at `906f22e`

### 2.1 Runs performed for this audit (local Apple M5, macOS 26.5.2 arm64, Chrome 159.0.8154.113, Node v24.24.0)

| Check | Result |
|---|---|
| `npm test` | **256/256 pass**, 27 test files, Node duration 4.04 s. Includes the Chrome-backed `site-guest` test (3.15 s). |
| `npm run offline -- --check` | **pass** (exit 0; current SW version `12206979dbd8`). |
| `node tools/story.js story` | **34 ok / 0 FAIL**, no console errors; full valley story script in Chrome. Does not include the post-reload assertion of `tests/browser.py story`. |
| `node tools/story.js walk` | **fails** with `SyntaxError: "undefined" is not valid JSON` at `JSON.parse(localStorage['lumi.walk.v1'])`-based assertion. The game writes `lumi.walk.v2`; this is a stale harness assertion (`tests/browser.py:73`, `82`; current `web/js/save.js:35`, `44`; `tests/site-guest.test.js:52`). |
| `node tools/perf.js high` | Local comparison probe: 1920×1080, Chrome high; median 25.4–32.9 ms, P95 41.9–105.2 ms, 188–333 calls, 1.57–2.63 M tris across six valley scenes. This is a draw+readPixels probe, not a smoothness claim. |
| Python browser tests | **not run**: Python Playwright is not installed in this environment. |
| Firefox tests | **not run**: Firefox.app is not installed here. |
| Blender-related asset tests | N/A / **blocked**: no Blender locally. |

### 2.2 Existing evidence from docs (not re-run now; dates/devices are in the source)

| Evidence | What it supports | Limits |
|---|---|---|
| `docs/review-1.1.md:87-91` | Firefox full story on the GT 750M Mac; Chromium 140 Pixel 7 profile with software rendering; WebKit 26 iPhone profile partial load; Safari 18.6 fails on that Mac; **real iPhone/Android/Safari-with-GPU not checked**. | Older version (1.1) and older browsers; not evidence for current commit. |
| `docs/1.2/known-issues.md:14-18` | Owner iPhone reports (24.12.2026): jump/flight fixed and convenient; audio launch/return/recovery partly reported; **silent-mode audio still open** with the new quiet track untested on a phone; shader warm-up not checked on iPhone. | Mixed dates/versions; silent-mode audio is explicitly open. |
| `docs/book2/ford/README.md:26`, `37`, `66-88` | Book II route/browser checks were run at the time with Playwright 1.66.1/Chromium 161/macOS/Apple M5/ANGLE Metal; tests exclude phones/other browsers; performance is **BLOCKED** for target hardware, measured only on an M5. | Not the current commit; no physical target devices. |
| `docs/1.2/phase-0-audit.md:70-72` | Device matrix: Medium/High/Phone test devices **absent**. | Explicitly no hardware. |
| `docs/PERFORMANCE_BUDGET.md:7-12` | Budget classes and targets; Medium/High/Mobile are “не перевірено”; CI/headless is not proof. | The doc has no draw-call/triangle caps. |
| `docs/1.2/book-route.md:7-12` | Browser harness prerequisites: Node 24, WebGL2, install Playwright 1.66.1 with `--no-save --package-lock=false` and `npx playwright install chromium`. | Shows Playwright is intentionally not a manifest dependency. |

### 2.3 Audit baseline JSON (this PR: `docs/atmospheric-2.0/PERFORMANCE_BASELINE.json`)

`docs/atmospheric-2.0/PERFORMANCE_BASELINE.json` (added by this audit PR; measurements were taken on `906f22e` before any doc changes) records a more complete local matrix on Apple M5:

- 1280×720 valley high: P95 10.3–15.7 ms, 265–333 calls, 1.80–2.62 M tris. Low: P95 3.7–5.7 ms, 141–215 calls, 0.92–1.10 M tris. Mobile 844×390 DPR2: P95 5.3–7.3 ms, 190–229 calls, 1.15–1.26 M tris.
- 1920×1080 via `tools/perf.js` high: P95 12.8–23.5 ms; start/pond/tree/cliff above 16.7 ms.
- Ford 960×600 high 300 frames: 60.00 fps, P95 17.4 ms, 53% frames >16.7 ms.
- Recorded gaps: no physical target devices, no GPU timer queries, no texture-memory/heap/thermal/repeated-transition measurements, no human motion review; measured high draw calls/triangles exceed the handoff’s proposed Medium/Ultra budgets.

Use that JSON as a **baseline to compare against**, not as a device claim.

## 3. Test scripts available and how to run them

### 3.1 Fast suite

```sh
npm test                         # node --test tests/*.test.js; 256 tests on 906f22e
npm run offline -- --check       # generated SW manifest freshness
python3 tools/serve.py           # http://localhost:8123; add --lan for LAN
```

`tests/device-check.py` **does not exist** in this checkout. The device report collector is `tools/device-check.py`.

### 3.2 Python Playwright harnesses (Python Playwright is not installed here)

| Command | Covers | Notes |
|---|---|---|
| `python3 tests/browser.py story /tmp/out` | Full valley story then reload; scenario names `story`, `walk`, `shots`, `perf` | Uses Python Playwright Firefox; finds Firefox at a hard-coded `~/Library/Caches/ms-playwright/firefox-*/firefox/Nightly.app/...` (`tests/browser.py:4`, `10`). The `walk` scenario is stale (v1 keys). |
| `python3 tests/browser.py shots /tmp/out desktop high` | Fixed-camera valley screenshots | Optional `phone`, `low|medium|high`, and shot names. |
| `python3 tests/browser.py walk /tmp/out` | Walk mode | Expected to hit the stale `lumi.walk.v1` assertion on this commit. |
| `python3 tests/browser.py perf /tmp/out desktop high` | rAF timing in live movement | Use a real Firefox/GPU for meaningful numbers; headless not target proof. |
| `python3 tests/offline_browser.py` | Service-worker/offline behavior, legacy worker and broken-cache cases | Requires Python Playwright Chromium. |
| `python3 tests/touch.py lab` / `game [outdir]` | Real keyboard vs multi-touch events in Chromium phone emulation | Docstring: emulation does not replace an iPhone. |
| `python3 tests/audio.py [chromium webkit firefox iphone]` | Audio unlock, background, suspended context, silent track | iPhone mode is UA emulation, not a real iOS device (`tests/audio.py:1-2`). |
| `python3 tools/audit.py [file.json]` | Measurements for audits | Python Playwright; see `docs/1.2/phase-0-audit.md:11`. |
| `python3 tools/evidence.py all /tmp/ev` | Evidence bundle (shots, before/after, motion, video, perf, meta) | Parts: `shots`, `before`, `motion`, `video`, `perf`, `meta`, `ci`, `all`; needs Python Playwright/Pillow/ffmpeg as applicable (`tools/evidence.py:1-6`). |
| `python3 tools/device-check.py` | Serves the game on the LAN and collects JSON reports from a laptop/phone | Open the printed address and `/?bench`; this is the intended physical-device workflow. |
| `python3 tools/device-check.py firefox [name]` | Headless Firefox measurement on this machine | Requires Firefox at `/Applications/Firefox.app` or `FIREFOX=...` (`tools/device-check.py:29`). Not available in this audit env. |

### 3.3 Node Playwright harnesses (`tests/*.cjs`)

These use `require('playwright')` and Chromium. In this checkout Playwright 1.66.1 is present in `node_modules` but is **not declared** in `package.json`/`package-lock.json`; a fresh `npm ci` will not install it. Some scripts honor `CHROME` / `FIREFOX`; several use `tools/chrome.js` or `tools/chrome`-style servers. Follow the repo’s documented no-save setup (`docs/1.2/book-route.md:7-12`) rather than adding a dependency.

| Command | Covers |
|---|---|
| `node tests/book.cjs` | Book browser scenario (Playwright, Chromium). |
| `node tests/heart-browser.cjs [--legacy] [--touch]` | Heart of the World; `--touch` for mobile viewport/touch; `--legacy` for old save. |
| `node tests/ford-route.cjs` | Book II route, access, save/reset/pagehide and reload. |
| `node tests/ford-browser.cjs [low|medium|high|mobile]` | Ford browser/perf run; env `VIDEO=1`, `MOTION=1`, `UNCAPPED=1`, `OUT=...`; `CHROME` optional. |
| `node tests/night-browser.cjs [--full] [--touch]` | Night map; `--full`/`--touch` variants. |
| `node tests/isles-browser.cjs` | Isles route, offline, save, guest, replay. |
| `node tests/isles-touch.cjs` | Isles touch/controls in Chromium. |
| `node tests/village-walk.cjs` | Village walk route. |
| `node tests/save-race.cjs [--http]` | Multi-tab save race; `--http` uses a host-mapped HTTP origin. |
| `node tests/save-recovery.cjs` | Save recovery after crash/pagehide. |
| `node tests/save-upgrade.cjs /path/to/old/web` | Upgrade from an older `web` directory. |

`tests/site-guest.test.js` is the only Chrome-backed test inside `npm test` and uses `tools/chrome.js` directly (no Playwright); it is skipped when Chrome is unavailable.

### 3.4 Node + Chrome DevTools tools (no Playwright)

`tools/chrome.js` launches system Chrome at `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome` (or `CHROME=...`) with an ephemeral profile (`tools/chrome.js:8`, `17-20`). The tools below are runnable here and are the least fragile way to capture current-commit evidence:

```sh
node tools/story.js story        # full valley story, 34 checks on 906f22e
node tools/story.js walk         # stale v1 assertion; expected to fail on 906f22e
node tools/perf.js high          # valley draw-cost comparison probe; add old-web dir for A/B
node tools/perf-maps.js high     # map perf, maps via comma list
node tools/world-audit.js /tmp/lumi-shots   # map screenshots (fixed cameras)
```

- `tools/perf.js`/`perf-maps.js` use uncapped headless Chrome and full-frame reads; compare before/after on the same machine, do not interpret as user-visible FPS.
- `tools/story.js` reads the scenario code from `tests/browser.py`, which is why `walk` inherits the stale v1 assertion.
- `node tools/story.js story` passed for this audit; it does not run the story replay/reload check.

### 3.5 CI

- `.github/workflows/lumi-game.yml`: Node 24, `npm test`; `main`-based PRs also run `npm run pack:check` and `npm run offline -- --check`.
- `.github/workflows/lumi-evidence.yml`: installs Python Playwright 1.55.0 + Chromium, runs `tools/evidence.py ci out` and `tests/offline_browser.py`, uploads evidence. Comment at lines 23-24: software rendering is for appearance, not speed.

## 4. Known unverified / blocked

1. **Physical target devices:** iPhone 13 / 13 Pro, Pixel 7, Android generally, M1/Iris Xe, M3 Pro/RTX 4060, GT 750M current runs. `docs/PERFORMANCE_BUDGET.md:7-10` marks Medium/High/Mobile unverified; `docs/review-1.1.md:91` lists real iPhone/Android/Safari-GPU unverified. Performance claims are **BLOCKED**.
2. **Safari with a supported GPU:** WebKit Linux emulation and Safari-on-unsupported-GPU only; no completed full-frame Safari run. Chrome/Firefox/WebKit differences in WebGL2 shader compilation or Web Audio remain unverified.
3. **iPhone audio, silent mode:** the owner reported launch/return/recovery; silent-mode audio was still open and the added quiet track was not checked on a phone (`docs/1.2/known-issues.md:14`). Real interruption scenarios (call/Siri/lock) need the manual steps in `docs/preview.md:33-44`.
4. **iPhone shader warm-up/startup:** shader batching reduced the longest test-section pause, but the iPhone start was not re-verified (`docs/1.2/known-issues.md:18`).
5. **Full touch playthrough:** `tests/touch.py` compares controls; there is no evidence of a complete story on touch on a real device. `docs/1.2/night-greybox.md:34` says touch playthrough was not checked.
6. **Offline on real phones/PWA:** the offline browser harness is Chromium desktop/emulation; iPhone PWA install/offline behavior (separate storage) is documented but not proven here. `docs/1.2/offline-atlas.md:17` only gives instructions.
7. **Long-run/thermal/memory:** not measured. The audit baseline explicitly lacks GPU timers, heap/texture memory, repeated-transition (20×) and thermal measurements.
8. **Python/browser tooling gaps:** Python Playwright absent, Firefox absent, Node Playwright undeclared, and `tests/device-check.py` absent. Do not silently skip these and report PASS.
9. **Blender/WebGPU:** neither is part of the runtime; Blender is absent locally and WebGPU is unused. They are not device-compatibility claims for this slice, but they block asset/renderer expansion paths unless separately approved.

## 5. What would close a claim

For a browser/device claim, attach a JSON report from the **named physical device** (or the owner-approved emulator if the claim is only about controls/appearance), with: commit SHA, device/GPU/OS/browser/version, viewport/DPR, selected quality, scene/route, P50/P95 frame time, long-frame share, draw calls, triangles, memory if available, and missing checks. For iPhone audio, close only after the manual steps on a physical iPhone. For offline, include a cold start with the network disabled and the installed service worker version. For Safari, a full frame plus a story segment on a supported GPU.
