# LUMI — Atmospheric 2.0 Migration Plan

**Current commit:** `906f22e36c6f94b92e14e16f6f27f475dcf23d11` (`origin/main`), branch baseline `feat/atmospheric-2-audit`.
**First slice proposed:** **A2.0-01 — The Great Tree Clearing: golden-hour atmosphere in Awakening Valley.**
**Delivery rule:** one task = one branch = one PR, no merge to `main`, no self-approval, owner approval for merge, scope/budget changes and new dependencies (`AGENTS.md:2`, `CLAUDE.md:5`, `10`). Evidence is tied to one exact SHA; a new commit invalidates it (`CLAUDE.md:6`). Evidence belongs in artifacts/PR links, not large binaries in git (`docs/ORCHESTRATION.md:34`, `40`).

This plan does **not** include PR #54. PR #54 (`feat/lumi-book2-pulse`, head `e467497`) is open, not an ancestor of `906f22e`; Book II stage 3 (pulses, HUD, save v2) is pending there. A2.0-01 must not absorb it.

## 1. Problem statement

The valley already has a capable atmosphere pipeline — fog, hemisphere/sun lighting, post-processing rays, bloom, AO, ground mist, and a procedural Great Tree and clearing — but it is driven by a **single global daylight profile** (`VALE`) and global post settings:

- `web/js/lighting.js:8` defines one `VALE` profile; `Lighting.update(e, t, c, wide, free, rest)` (`16-21`) changes color/fog/mist/ray strength only with dawn/time/player state.
- `web/js/main.js:347` calls `lighting.update(dawn, t, …, far, …)` with no location/state atmosphere argument.
- `web/js/post.js:11` creates one set of mist/ray/bloom/AO uniforms; `render()` (`40-50`) runs the same passes.
- The final Great Tree sequence is the emotional and visual peak of the valley, but it gets the same atmosphere as the pond, houses and cliffs. There is no bounded way to give the **clearing at the Great Tree** its own golden-hour language, and no fixed-camera/performance gate specific to that hero moment.

The 1.2 brief asks for improved atmospheric perspective, soft diffuse light and controlled bloom/exposure while explicitly forbidding post-processing as a mask for weak models (`docs/1.2/brief.md:82-92`). The valley’s high profile is already above the handoff-proposed triangle/draw-call caps recorded in the audit baseline (`docs/atmospheric-2.0/PERFORMANCE_BASELINE.json`, added by this audit PR, `commit` field `906f22e`), so any visual step must be tested for cost before it is scaled.

**This slice is an atmosphere/lighting pass, not an asset-quality pass.** It must not claim to replace crowns, terrain, hero geometry or water meshes.

## 2. Hypothesis

A single **deterministic, state-gated, location-scoped atmosphere profile** for the Great Tree clearing — implemented as pure data plus optional values consumed by the existing `Lighting` and `Post` classes, using only existing uniforms, no new post passes and no new geometry/textures/assets — will:

1. make the clearing at dawn/finale read as a distinct, warm golden-hour focal space from three fixed cameras (owner blind comparison);
2. leave the off-flag render within the repository’s **0.2% pixel-difference tolerance** (`docs/review-1.1.md:81`) at the same camera/quality/browser;
3. preserve gameplay, narrative, HUD, controls, accessibility and all save keys; and
4. leave draw calls, triangles, and P95 frame time unchanged within noise on the same named device/harness (the high profile is already above proposed caps; this slice must not add cost).

The profile applies only when the opt-in `?atmo=tree` flag is present **and** the game is in the resolved finale state near the Great Tree. Its activation therefore does not change ordinary exploration or any pre-finale screenshot.

## 3. Falsification criterion

Reject or redesign the slice if any of these is observed:

1. **Off-flag drift:** at the three fixed cameras, with the same browser/GPU/quality and HUD hidden, the off-flag image differs from the `906f22e` baseline in more than 0.2% of pixels (the repo’s existing visual comparison tolerance).
2. **No owner preference:** the owner (or delegated art reviewer not involved in implementation) does not prefer the `?atmo=tree` image in at least 2 of 3 blind fixed-camera pairs.
3. **Behavior change:** with the flag on, the scripted valley story, player state, controls, HUD DOM/layout, focus order, or any save key/value changes relative to the same run with the flag off. The profile must not write storage.
4. **Added render cost:** draw calls or triangles increase versus baseline; or P95 frame time regresses more than 5% on the same named-device/harness (use `tools/perf.js` for A/B and a named device for budget claims).
5. **Accessibility regression:** reduced-motion mode animates/flickers, HUD contrast fails the existing readability checks, or any new interactive element appears.
6. **Hidden dependency:** the implementation requires a new post pass, shader/material change, texture/model, Blender asset, WebGPU path, or new npm dependency. Those are separate, owner-approved tasks.

If the profile only looks better by adding passes or geometry, the hypothesis is false for this slice (even if the image is prettier).

## 4. Scope

### In scope

- `web/js/atmosphere.js` **new, pure module** (no Three.js, DOM or storage): the tree-clearing profile data and a resolver/gating function. Inputs: flag, `S.finale`, dawn, distance to the Great Tree, quality level and reduced-motion state. Output: either `null` (use current values) or a small plain object of atmosphere overrides.
- `web/js/config.js`: the few tunable numbers for this profile (all numbers stay in `config.js` per that file’s convention).
- `web/js/lighting.js`: accept the optional profile object in `update()`; apply only the existing fog/sun/hemi/mist/ray properties when it is present. Default path unchanged.
- `web/js/post.js`: expose/accept the profile’s values for **existing** uniforms (`bloomP`, `mistK`, `rayK`, `aoK` if needed). **No shader edits and no new render passes.**
- `web/js/main.js`: parse the exact query flag once and pass the resolved profile to the existing lighting/post calls near `main.js:347`/`351`. Do not touch `sim()` gameplay/quest/save logic, HUD, input, player, `enter()`/`begin()` or the public `window.__lumi` contract.
- Generated `web/js/offline.js` and `web/sw.js` via `npm run offline` (new module must be precached).
- New tests: unit test for the pure resolver; Playwright browser scenario for fixed-camera screenshots/off-on/save/HUD; perf comparison using existing tools.

### Explicitly out of scope

- No new models, textures, terrain, tree crowns, grass/water shaders, particles or props; **no Blender work**; no asset pipeline change.
- No new post-processing passes, no WebGPU, no renderer replacement, no bundler, no new npm dependency.
- No changes to the player, flight, combat-free movement, quests, dialogue, chapters, HUD copy/layout, audio, controls or input.
- No save key/schema/migration change; the flag is not persisted. No change to `lumi.v2`, `lumi.<map>.v2`, `lumi.walk.v2`, nest, book2 or `lumi.quality`.
- No Book II changes (`ford`, `book2-*`, `save.js` Book II branch, PR #54); no `map-shell` changes.
- No profile-default-on switch in this PR. No change to the valley/shell adaptive-quality implementations (follow-up).
- No propagation to pond, houses, forest or other maps; no claim of budget closure on physical target devices.

### Slice's single user-visible change

With `?atmo=tree` on a finale-state visit to the Great Tree clearing, the clearing gets a distinct golden-hour atmosphere from the existing pipeline; with the parameter absent, the game looks and behaves as on `906f22e`.

## 5. Measurable acceptance metrics — baseline vs target

Baseline is the current commit measured on the **same named device / browser / quality / resolution / harness** at the start of the work. Where available, the audit baseline JSON supplies local M5 reference points; those are not a substitute for a named target-device claim.

| Gate | Baseline | Target for A2.0-01 |
|---|---|---|
| **Fixed-camera visual, off flag** | `906f22e` at existing checkpoints `valley`, `dawn`, `treebeam`, `finale` (`tests/browser.py:23`, `33-35`), same camera/time and HUD hidden. | Off-flag images within 0.2% changed pixels of baseline (repo tolerance, `docs/review-1.1.md:81`). |
| **Fixed-camera visual, on flag** | Current `VALE`/Post appearance at those checkpoints. | Owner blind review prefers `?atmo=tree` in ≥2 of 3 pairs; the clearing has readable near/mid/far depth and the Great Tree remains the focal silhouette; no blown highlights or unreadable tree; the `dawn`, `treebeam`, `finale` shots are captured at both 1280×720 high and (at least) 844×390 DPR2 mobile / 390×844 portrait for HUD contrast. |
| **Gameplay / narrative** | `npm test` 256/256; `node tools/story.js story` 34/34 in Chrome; existing scripts pass (except the known stale `walk` harness). | Same with `?atmo=tree` and without; zero console errors; no state/save diff other than rendering; no new DOM/focusable elements. |
| **Save compatibility** | Current v2 envelopes, legacy v1 fallback, Book II v1 payload; 256 tests include multitab/nest/book2. | No new storage keys and no writes from the flag; legacy v1 and active v2 load; refresh/`pagehide` path still works; existing tests pass unchanged. |
| **Accessibility** | DOM HUD, ARIA, focus, 44 px targets, reduced-motion checks; `npm test` includes CSS checks. | No HUD/DOM change; reduced-motion run is static/no flicker; HUD contrast checked at 360×640 and 390×844; focus order unchanged. |
| **Performance (comparison)** | Audit baseline (`docs/atmospheric-2.0/PERFORMANCE_BASELINE.json`, commit `906f22e`): 1280×720 valley high P95 10.3–15.7 ms, 265–333 calls, 1.80–2.62 M tris; low P95 3.7–5.7 ms, 141–215 calls, 0.92–1.10 M tris; mobile 844×390 DPR2 P95 5.3–7.3 ms, 190–229 calls, 1.15–1.26 M tris. At 1920×1080 via `tools/perf.js`, high P95 12.8–23.5 ms. | Draw calls and triangles **equal to baseline** (no geometry/new pass); P95 within +5% of the same-harness baseline; off-flag identical. No budget closure claim: current high already exceeds the handoff-proposed triangle/draw-call caps, and target physical devices remain unmeasured. |
| **Budget (formal)** | Repo budget (`docs/PERFORMANCE_BUDGET.md`): Legacy 30 fps/P95 ≤33.4 ms; Mobile/Medium/High 60 fps/P95 ≤16.7 ms; Medium/High/Mobile unverified. Handoff audit JSON proposes Low/Medium/Ultra with 100/180/300 calls and 150 k/500 k/1.5 M tris but marks these unverified and names differ. | **BLOCKED** for any device claim until the owner approves one budget matrix and a named-device JSON exists. A2.0-01 only carries a no-regression gate. |
| **Offline** | `npm run offline -- --check` passes; SW version `12206979dbd8`; all files integrity-checked. | Check passes after `npm run offline`; exactly one small new JS module in the cache, no new binary assets; no install/offline regression. |
| **Load** | No new assets; current loader stats. | No new network asset/request beyond the new module; no measurable startup regression on the same harness; SW install size increase limited to the module. |

**Do not invent pixels/numbers:** the owner’s blind preference and the 0.2% baseline tolerance are the visual gates; the named-device P95/triangles/draw calls are the performance gates.

## 6. File / module ownership

One implementer owns this bounded file set; the reviewer must be independent (not the implementer). All other files are read-only for this task.

| File / module | Change | Guardrail |
|---|---|---|
| `web/js/atmosphere.js` (new) | Pure profile data / gating / resolver. | No Three.js, DOM, `localStorage`, `sessionStorage`, `window` or network. Unit-testable under Node. |
| `web/js/config.js` | Add the profile’s numeric constants in the existing style. | Numbers only; do not alter unrelated `MOVE`/`WALK`/`TOOLS` etc. |
| `web/js/lighting.js` | Optional profile argument to `update()`; apply only overrides. | Default/no-flag path must produce the same values. Do not redefine global `VALE`. |
| `web/js/post.js` | Accept/apply existing uniform values for the profile. | No new shader, no new render target, no new pass; no change to `configure()` unless strictly needed. |
| `web/js/main.js` | Parse `?atmo=tree` and pass the resolver result into existing lighting/post calls. | No changes to gameplay/quest/save/HUD/input/player; do not change `window.__lumi` shape; keep the flag out of storage. |
| `web/js/offline.js`, `web/sw.js` | Generated by `npm run offline` only. | Do not hand-edit the manifest; re-run after any `web/` change; expect mechanical conflict if PR #54 lands first. |
| `tests/atmosphere.test.js` (new) | Node unit tests (pure). | No browser/DOM. |
| `tests/atmosphere-browser.cjs` (new) | Playwright fixed-camera screenshots, off/on, save/HUD assertions, optional perf sampling. | Use existing Playwright pattern; no dependency added to manifests. If Playwright is unavailable, evidence is BLOCKED. |
| PR description / evidence artifact | Commands, SHA, device/browser/quality, before/after pairs, known limits. | No large binaries committed to git; follow `docs/ORCHESTRATION.md:34`, `40`. |

**Files not touched by A2.0-01:** `web/js/map-shell.js`, `map.html`, `ford*`, `book2*`, `save.js`, `road.js`, `mission.js`, `input.js`, `audio.js`, `player.js`, `world.js`, `environment.js`, `water.js`, `scenery.js`, `nature.js`, `lush.js`, all assets, `index.html` HUD/markup and CSS. If a change to one of these seems necessary, stop and return to the owner/architect rather than widening the PR.

## 7. Feature flag and rollback

- **Flag:** URL query `?atmo=tree` (exact match) read once in `web/js/main.js`; default absent = current rendering. It is not stored in `localStorage`/`sessionStorage` and must not be written by `persist()`. The resolver additionally requires `S.finale` true, dawn at/near 1, player/clearing proximity (as defined by the implementer and documented), and a quality level that supports the requested effects.
- **Off path:** no profile argument is passed; `Lighting`/`Post` use their current values. The off-flag browser comparison must meet the 0.2% tolerance.
- **Rollback:** before default-on, reverting the PR restores the previous behavior; disabling the flag/resolver call is the kill switch. A later default-on PR (owner-approved) must keep an explicit opt-out (e.g. `?atmo=off`) until one release has passed; the flag is not a save-migration.
- **No profile state:** the resolver must be a pure function of frame inputs; no accumulated per-run state that could leak across reset/pause/Book II hot swap.

## 8. Test plan

### 8.1 Unit tests (Node, pure)

Add `tests/atmosphere.test.js` covering at least:

1. no flag / wrong value / whitespace → `null`;
2. flag on but `finale=false` → `null`;
3. finale true but dawn below threshold → `null`;
4. finale true, dawn reached, distance outside clearing radius → `null`;
5. finale true, dawn reached, inside radius → profile with finite, bounded values;
6. `low`/`mobile` never request rays, bloom or AO (quality profile already disables them; `quality.js:3-7`);
7. `calm` (reduced motion) returns a stable profile with no time-dependent animation input;
8. every value is plain data (JSON-serializable), with no Three/DOM/storage imports — keep this a static/source check in the test if possible.

Run the whole existing suite unchanged (`npm test`) and `npm run offline -- --check`. The existing 256 tests are a hard regression gate; no existing test may be weakened.

### 8.2 Playwright fixed-camera screenshots

Use the existing checkpoint names and exact camera/time setup from `tests/browser.py:23`, `33-35` (copy the setup into the new harness; do not rely on the stale `walk` scenario):

- `valley` — wide valley baseline (off/on; on should be unchanged because profile is gated to finale/near tree);
- `dawn` — after three stones, wide dawn;
- `treebeam` — distant Great Tree/beam view (`(-38,-92)` setup);
- `finale` — near-tree finale view.

Procedure:

1. Start at the **same SHA** with a deterministic fixed save/state (use the existing legacy v1 seed pattern or the established story setup; document the seed), the same viewport, DPR, quality and browser. Hide HUD for pixel comparisons; separately capture with HUD visible at 360×640 and 390×844.
2. Capture `?` (off) and `?atmo=tree` (on) for each checkpoint at desktop high (1280×720) and at least mobile low/mobile (844×390 DPR2) and a portrait 390×844 HUD check. Include a reduced-motion run.
3. Compare off-flag images against `906f22e` baseline with the repo’s 0.2% pixel tolerance. On-flag images are for owner blind review, not automated “prettiness” scoring.
4. Assert: no console errors; no new storage keys/value changes; no DOM/focusable HUD changes; save survives reload; no extra network asset requests beyond the new module. Record the Playwright/Chromium version and SHA.
5. Generate the before/after pairs as PR artifacts (not committed binaries). Use `tools/chrome.js`/`tools/perf.js` only if Playwright provisioning is unavailable; do not claim screenshots from an unverified different method as the Playwright evidence.

If Python Playwright is the only available harness, note that Python Playwright was **not installed** in this audit and `tests/browser.py` has a hard-coded macOS Firefox path; a Node Playwright harness is preferred and already matches the repository’s other `*-browser.cjs` files. Either way, missing tooling is BLOCKED, not PASS.

### 8.3 Performance

- **A/B on the same machine:** run `node tools/perf.js high` (and low/medium/mobile as time allows) with the `906f22e` web dir as old and the PR head as new, on the same Chrome/device/profile; record P50/P95, draw calls, triangles, and console errors. The tool writes no repo files; use `/tmp`.
- **Named device:** where the owner has approved a target device/browser, run `?bench` via `tools/device-check.py` (or the CI report flow) against both baseline and PR; require the named-device JSON. `python3 tools/device-check.py firefox` is only a local headless Firefox probe and needs Firefox installed (`/Applications/Firefox.app` or `FIREFOX=`), which was not available here.
- **Gate:** no increase in draw calls/triangles (the slice adds no geometry/pass); P95 within +5% of the same-harness baseline; no target budget claim until the budget matrix/named-device evidence exists.
- **Do not** report uncapped headless/software-CI numbers as user-visible FPS. The audit baseline explicitly records those as non-target evidence.

### 8.4 Save, gameplay and accessibility

- `npm test` (existing 256): save, multitab, nest, book2, story, accessibility/CSS checks.
- `node tools/story.js story` with flag off and on: 34 checks, no console errors; compare player state/storage.
- `?atmo=tree` run with legacy `lumi.v1` and current v2 state; reload/`pagehide`; confirm no new keys.
- Reduced-motion run: profile static, no flicker; HUD contrast screenshots at 360×640/390×844; focus order unchanged (no new focusable nodes).
- `npm run offline` then `npm run offline -- --check`; if available `python3 tests/offline_browser.py`.

## 9. Risks and mitigations

| Risk | Mitigation / stop condition |
|---|---|
| Global `VALE`/post changes leak outside the clearing. | Optional profile argument only; no global constants changed; off-flag must match baseline within 0.2%; test other checkpoints. If a global change is needed, stop and split it out. |
| The clearing profile is judged to be “post-only masking”. | Scope explicitly excludes geometry/asset claims; the slice changes light/fog/air only and is described as an atmosphere pass. Asset quality is a separate follow-up with its own acceptance. |
| Frame cost/regression; high profile already over proposed triangle/call caps. | No new geometry, textures or passes; draw calls/triangles must equal baseline; A/B P95 +5% gate; budget closure is a separate named-device task. |
| Visual direction is subjective or rejected. | Owner blind review (≥2/3) is the falsification criterion; one bounded attempt, no valley-wide expansion until selection. |
| Save/narrative/HUD regression. | No save/schema/quest/HUD edits; run existing tests and story; flag not persisted; keep diff to the listed files. |
| PR #54 touches `sw.js`/`offline.js`/`save.js` and may land first. | Branch from `origin/main` `906f22e`; if PR #54 lands, rebase, regenerate offline manifest and re-baseline evidence. Do not include PR #54 edits in A2.0-01. |
| PR #54’s Book II stage 3/route work is confused with this valley slice. | Separate branch/PR; this plan touches no `ford`/`book2`/`map-shell` files. |
| Playwright/tooling unavailable or undeclared. | Use the existing Node Playwright pattern with an explicitly provisioned test environment; do not add it to package.json without owner approval; missing tooling = BLOCKED. Do not rely on the stale `walk` scenario. |
| iPhone/Safari/Android regressions remain hidden. | Target-device evidence is a separate gate; at minimum test mobile emulation appearance/controls, but never call it iPhone proof. Silent-mode audio/shader warm-up remain open known issues (`docs/1.2/known-issues.md:14`, `18`). |
| No Blender / no WebGPU. | Slice uses only existing procedural assets and WebGL2. New modeled assets/asset pipeline require owner-approved Blender 4.3.2 work; WebGPU is a separate research option, not a dependency. |
| Adaptive-quality divergence makes profile comparisons inconsistent. | Use explicit quality profiles in the slice evidence; record the limitation; schedule the quality-unification follow-up before scaling. Do not “fix” it inside this PR. |
| Service-worker precache grows; new file changes manifest. | Regenerate with `npm run offline`; freshness test; one small module only; track cache size/install cost. |

## 10. Dependencies, tools and gaps

### Needed for A2.0-01

- Node 24.24.0 / npm (current repo toolchain), static ES modules, vendored Three r170, WebGL2.
- A browser for local review: system Chrome 159 is available here; `tools/chrome.js` (no Playwright) can capture evidence. Node Playwright 1.66.1 is present in this checkout but undeclared; a fresh checkout/CI must provision it separately (`docs/1.2/book-route.md:7-12`) or use the CDP tools.
- A **named physical device** (owner-approved) for any budget claim; current local Apple M5 is a reference only. Existing target matrix in `docs/PERFORMANCE_BUDGET.md:7-10` is unverified.
- Owner/art-reviewer availability for blind fixed-camera comparison and scope/budget decisions.
- `npm run offline` / `npm run offline -- --check`; `npm test`; `node tools/story.js story`; `node tools/perf.js` (or `tools/device-check.py` on a named device).

### Not needed / currently absent

- **Blender:** absent locally (`blender` not on PATH; `/Applications/Blender.app` absent). Main valley assets are procedural code + gltfpack (`README.md:49`, `74`; `docs/1.2/phase-0-audit.md:61`); LumiFactory uses Blender 4.3.2 on a separate cloud Linux path (`LumiFactory/README.md:3`, `7`, `12`). No new modeled assets in this slice.
- **WebGPU:** no game path; renderer is `THREE.WebGLRenderer` (`main.js:39`, `map-shell.js:41`), Three r170 vendored, WebGL2 required (`index.html:59`). Do not make WebGPU a dependency.
- **Python Playwright:** not installed here; `tests/browser.py`, `offline_browser.py`, `touch.py`, `audio.py`, `tools/audit.py`/`evidence.py` cannot run in this audit environment. CI uses Python Playwright 1.55.0 for software-rendered evidence.
- **Firefox.app:** absent locally; `tools/device-check.py firefox` and Firefox browser.py cannot run here. The README’s Firefox special case is documented but not re-verified on current code.
- **Blender/asset/dependency approvals:** any future new model pipeline, WebGPU work, or new npm package requires owner approval (`AGENTS.md:2`; `CLAUDE.md:10`); not part of A2.0-01.

### Budget-definition gap to resolve before scaling

The repo budget (`docs/PERFORMANCE_BUDGET.md:5-12`) uses Legacy/Mobile/Medium/High FPS/P95 targets and no draw-call/triangle caps. The audit baseline JSON records handoff-proposed Low/Medium/Ultra caps (100/180/300 draw calls; 150 k/500 k/1.5 M triangles) that are **not** in the repo docs and use different tier names. Current high measurements already exceed the proposed Ultra triangle cap in several scenes. The owner must approve which matrix governs before any A2.0 slice claims budget compliance; A2.0-01 only claims no regression.

## 11. Follow-up PR sequence after A2.0-01

Each step is its own branch/PR; do not stack unrelated work.

| Order | Proposed branch / PR | Depends on | Purpose / exit condition |
|---:|---|---|---|
| 1 | `feat/atmospheric-2-valley-great-tree` — **A2.0-01** (this slice) | `origin/main` `906f22e`; PR #54 not included | Flag-off-by-default Great Tree clearing profile, unit + Playwright fixed-camera + no-regression perf + save/accessibility evidence. Owner accepts/rejects art direction. |
| 2 | `feat/atmospheric-2-quality-ladder` — alignment | A2.0-01 evidence; owner approval | Unify valley and shell adaptive-quality behavior: use one ladder/controller, make `mobile` a real ladder member, add 30 fps floor consistently; tests and perf evidence. This makes later comparison across profiles credible. |
| 3 | `feat/atmospheric-2-device-baseline` — evidence/ops (reports only) | Owner-approved budget matrix and named devices | Capture current baseline per agreed device/browser/quality (M1/Medium, M3 Pro/RTX 4060/High, iPhone 13/Pro, Pixel 7, GT 750M/Legacy); record P95, calls, triangles, memory/thermal where available. No code claim without JSON. |
| 4 | `feat/atmospheric-2-enable-tree` — default-on (owner decision) | 1, 2, 3 pass; owner art approval | Enable the profile by default with an explicit opt-out, or keep it opt-in if evidence is insufficient. Re-run fixed-camera evidence; no save migration. |
| 5 | `feat/atmospheric-2-valley-pond` — pond/water atmosphere | 2, 3, 4 | Local atmosphere/reflection pass for the pond/waterfall; preserve water rules; fixed-camera/perf evidence. One location per PR. |
| 6 | `feat/atmospheric-2-valley-houses` — village/houses dusk | 2, 3; 5 optional | Local atmosphere for houses/lanterns; no new assets; HUD contrast/perf checks. |
| 7 | Book II track (separate): PR #54, then `book2-route.js`, `book2-wind.js`, `book2-companion.js`, `book2-wardrobe.js`, `book2-audio.js` | PR #54 merged/reconciled; shell teardown/resource-release work | Do not mix Book II content with A2.0 valley slice. Each module/route is its own task/PR per `docs/book2/ford/README.md` next stages; `map-shell` transition API/teardown should be addressed before multiple in-shell routes. |
| 8 | `feat/atmospheric-2-assets` / WebGPU research (separate, owner-approved) | 3 budget/ownership decision | Blender 4.3.2 asset workflow or procedural asset upgrade; WebGPU renderer spike. New dependency/toolchain requires owner approval; not a prerequisite for 1–6. |

**Rollback path after each step:** revert that PR or keep the opt-out flag; no save/format migration is involved in the atmosphere series. PR #54 and Book II content have their own rollback and save-version rules; do not couple them to the valley atmosphere flag.

## 12. Start checklist for the implementer

1. Confirm base `origin/main` is `906f22e` (or a later owner-approved main); if PR #54 has landed, rebase and re-baseline rather than branching from `e467497`.
2. Create branch `feat/atmospheric-2-valley-great-tree`; one task/one PR; do not push to `main`.
3. Capture the fresh `906f22e` baseline with the chosen harness/device before editing (especially off-flag images and perf).
4. Implement only the in-scope files; run `npm test` and `npm run offline -- --check`; regenerate `npm run offline` after the new module.
5. Produce evidence tied to the final SHA: unit results, fixed-camera off/on pairs at the existing checkpoints, save/HUD/reduced-motion checks, perf A/B, and known limits. Do not claim a target-device budget without the named-device JSON.
6. Ask the owner for art/scope approval; stop if falsified. No merge.
