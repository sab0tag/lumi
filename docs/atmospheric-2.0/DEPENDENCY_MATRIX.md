# LUMI dependency and handoff-stack matrix

**Repository:** `/Users/christinapetrenko/Documents/lumi`
**Branch / commit:** `feat/atmospheric-2-audit` at `906f22e36c6f94b92e14e16f6f27f475dcf23d11` (same commit as `origin/main`)
**Audit date:** 2026-12-30
**Method:** read-only inspection of manifests, lockfiles, installed modules, source references and documentation. `npm ls --depth=0` was run; no tests or installs were run. No repository files were modified.

## 0. Headline findings

- The root package has **no runtime `dependencies`**. `three@0.170.0` and `gltfpack@1.3.0` are pinned exact **devDependencies** (`package.json:13`); the browser still uses Three.js because it is vendored under `web/vendor/three`.
- `package-lock.json` is **lockfileVersion 3** and lists only `node_modules/gltfpack` and `node_modules/three` (`package-lock.json:3`, `:13-32`).
- Installed top-level modules are `three@0.170.0`, `gltfpack@1.3.0`, and **undeclared `playwright@1.66.1` + `playwright-core@1.66.1`**. `npm ls --depth=0` explicitly marks both Playwright packages `extraneous`. They are absent from the manifest and root lockfile; `.gitignore:2` ignores `node_modules/`, and `git ls-files node_modules` returns zero tracked files.
- Node browser tests require `playwright` (`tests/heart-browser.cjs:1`, and other `.cjs` browser scripts), but `npm test` is only `node --test tests/*.test.js` (`package.json:6`). The local checkout documents installing Playwright 1.66.1 with `--no-save --package-lock=false` (`docs/1.2/book-route.md:11-12`). The CI evidence workflow separately installs **Python Playwright 1.55.0** (`.github/workflows/lumi-evidence.yml:33`).
- **Rapier was evaluated and rejected**, not adopted (`docs/tech-spike.md:3`, `:13`, `:22`); Jolt was deferred. `gltfpack`/meshoptimizer was the one technology adopted (`docs/tech-spike.md:11`).
- The current renderer is **Three.js WebGL2** (`web/js/main.js:39`, `web/vendor/three`); the installed Three 0.170.0 package includes WebGPU/TSL builds, but they are not vendored into `web/` or used by game code.
- No candidate dependency in the handoff list is currently installed as a new runtime dependency. The candidate table below records what is actually present, what is only described, and a recommendation for each.
- Asset-rights risks from the companion audit still apply: LumiFactory GLBs are pending/unassigned and voice recordings lack a recorded consent/service-license artifact (see `ASSET_INVENTORY.md`, sections 5.2–5.3).

## 1. Current dependencies and verification

| Dependency | Manifest / lock evidence | Installed / verified | Version | License | Role | Notes |
|---|---|---|---|---|---|---|
| Game runtime npm dependencies | `package.json` has no `dependencies` field (`:1-14`) | None | — | — | Browser game | Runtime uses local vendor files, not an npm install at play time. |
| Three.js | devDependency in `package.json:13`; root lock `package-lock.json:26-32` | `node_modules/three` present; vendor files hash-match | 0.170.0 | MIT (`package-lock.json:31`; `web/vendor/three/LICENSE:1-21`) | Build import for `pack-assets.js` and runtime library vendored in `web/vendor/three` | Not a runtime npm dependency; it is shipped as committed vendor code. |
| gltfpack | devDependency in `package.json:13`; root lock `package-lock.json:13-24` | `node_modules/gltfpack` present | 1.3.0 | MIT (`package-lock.json:18`; `docs/tech-spike.md:21`) | Build-time GLB packing / simplification | Invoked by `tools/pack-assets.js:29-31`. |
| Playwright (Node) | **Not in** `package.json` or `package-lock.json` | `node_modules/playwright` and `playwright-core` present; `npm ls --depth=0` marks both extraneous | 1.66.1 | Apache-2.0 (`node_modules/playwright/package.json:46`, `node_modules/playwright-core/package.json:16`) | Local browser tests / evidence tooling only | Root `package-lock` has no entry; `node_modules` is ignored (`.gitignore:2`). A fresh `npm ci` cannot install it from this lockfile. |
| Playwright (Python, CI) | Not declared in a repo dependency file; installed by workflow | CI-only command; local presence not verified | 1.55.0 | Not recorded in repository | CI screenshot/evidence workflow | `.github/workflows/lumi-evidence.yml:33` runs `pip install playwright==1.55.0 pillow ...`. This differs from local Node Playwright 1.66.1. |
| LumiFactory Python tooling | `LumiFactory/requirements.txt:1-2` | Not verified in current environment | `Pillow>=10,<13`; `jsonschema>=4.18,<5` | Not recorded in repository | Offline asset generator/validator | Separate from root npm manifest; no LumiFactory lockfile found. |
| Blender (LumiFactory) | External executable referenced by README/scripts | Current environment not verified; the Phase 0 audit says Blender was not installed in that environment (`docs/1.2/phase-0-audit.md:61`) | 4.3.2 tested (`LumiFactory/README.md:7`) | Not recorded in repository | Offline LumiFactory mesh generation/export | Not a runtime/browser dependency. |

### Manifest details

- `package.json:5-11` scripts: `test` uses Node's built-in test runner; `models`, `heights`, `pack`, `offline`, and `pack:check` cover generation/packaging/offline manifests.
- `README.md:60` describes `npm ci --ignore-scripts` as being for model building only and says the game has no dependencies. That is accurate for **npm runtime dependencies**, but Three.js is still required as vendored runtime code.
- Browser tests are separate from the npm test command: `.cjs` files such as `tests/heart-browser.cjs:1` require `playwright`, while `tests/browser.py` and `tools/evidence.py` use Python Playwright. The CI Python pin (1.55.0) and the local Node install (1.66.1) are not the same integration path.
- `node_modules/.package-lock.json` does contain Playwright entries, but that is an untracked install artifact; the root `package-lock.json` does not. `npm ls --depth=0` output:
  - `gltfpack@1.3.0`
  - `playwright-core@1.66.1 extraneous`
  - `playwright@1.66.1 extraneous`
  - `three@0.170.0`

### Other manifests (not the browser game runtime)

- `spike/package.json:2` has separate experiment dependencies `@dimforge/rapier3d-compat@0.21.0`, `gltfpack@1.3.0`, `jolt-physics@1.1.2`, and `meshoptimizer@1.3.0`. `spike/node_modules` is not present. The spike README says the game does not depend on this directory (`spike/README.md:3`).
- `orchestration/package.json:11-12` is separate review tooling: `@anthropic-ai/sdk@1.25.0`, `openai@7.82.1`, `@types/node@26.6.12`, and `typescript@7.1.2`. It is not imported by the game.
- LumiFactory’s Blender/Python toolchain is described in the current-dependency table and section 3 below. `spike/README.md:3` and `docs/tech-spike.md:5` keep the spike separate; `docs/LUMI_1_2.md:6` mandates integrating gltfpack/meshoptimizer and says no new physics engine without measured need.

## 2. Evidence conventions for the candidate table

“Present” means a manifest entry, vendored file, installed package, or source reference exists in the repository/checkout at this commit. “Absent” means no matching package entry and no matching source/doc reference in the searched paths (`web/js`, `tools`, `docs`, `spike`, `LumiFactory`, root manifests and `.github`). Recommendations are technical recommendations only; adding a new dependency still requires owner consent under the repository rules.

## 3. Renderer and asset-pipeline candidates

| Candidate | Present in repo? Evidence | Version / license | Compatibility and risk | Recommendation |
|---|---|---|---|---|
| **Three.js / WebGL2** | Yes. `package.json:13`; vendored `web/vendor/three/*`; local import map `web/index.html:40`; `new THREE.WebGLRenderer` at `web/js/main.js:39` and `web/js/lab.js:130` | 0.170.0 / MIT | Current base stack. Risk is maintaining the committed vendor subset and matching it to `pack-assets.js` and GLTFLoader. | **Use now** |
| **WebGPU / TSL** | Available in installed Three 0.170.0 (`node_modules/three/build/three.webgpu.js`, `package.json` exports `./webgpu` and `./tsl`), but not vendored into `web/vendor` and no `WebGPURenderer`/TSL use in `web/js` | 0.170.0 / MIT (installed Three package) | Would require a renderer/TSL spike, shader/post/rig compatibility work, vendor changes, and browser/device testing. Current docs preserve the Three.js stack and do not authorize a renderer migration. | **Evaluate later** |
| **pmndrs/postprocessing** | Absent: no manifest entry or reference in `web/js`, `tools`, `docs`; current effects are custom in `web/js/post.js` | Not pinned in repo | Replacing the custom post chain may be possible, but r170/WebGPU compatibility and pass behavior are unverified. Adds a dependency and delivered JS weight. | **Evaluate later** |
| **Spector.js** | Absent: no manifest entry or source/doc reference | Not pinned in repo | Developer debugging only; no runtime value. Useful only if GPU state/draw-call diagnosis is needed. | **Evaluate later** (dev-only) |
| **Blender** | Yes, as an offline LumiFactory toolchain, not an npm/game dependency: `LumiFactory/README.md:7`, `LumiFactory/generate.py:1`; 10-asset pilot described in `LumiFactory/REPORT.md` | 4.3.2 tested / license not recorded in repo | Version-sensitive (scripts use Blender 4.x API); CPU-only tested in LumiFactory; current environment not verified; generated assets still need review/licensing and packing. | **Use now** for offline LumiFactory rebuilds only; not runtime |
| **glTF Transform** | Absent: no manifest entry or source/doc reference | Not pinned in repo | Would duplicate the existing gltfpack pipeline. Any migration needs parity checks against `pack-assets.js` and its geometry comparison thresholds. | **Not needed now** |
| **meshoptimizer** | Present as the encoder bundled with `gltfpack@1.3.0` and as the runtime decoder `web/vendor/three/addons/libs/meshopt_decoder.module.js`; spike also declares `meshoptimizer@1.3.0` (`spike/package.json:2`) | 1.3.0 / MIT (`docs/tech-spike.md:21`; gltfpack lock) | Already adopted; keep encoder/decoder expectations aligned. The root does not list `meshoptimizer` as a standalone dependency. | **Use now** |
| **KTX2 / Basis** | Absent: no `.ktx2`, KTX2 loader, or dependency; docs only discuss future adoption (`docs/1.2/brief.md:133`; `docs/1.2/phase-0-audit.md:62`). `gltfpack` supports `-tc`/`-tu` options but `tools/pack-assets.js` does not use them. | Not pinned in repo | All current GLBs have 0 images/textures, so there is no current texture payload to compress. Adoption later requires a KTX2Loader/transcoder, GPU format fallback testing, and pack flags; it would add a new asset stage. | **Evaluate later** |

## 4. Gameplay, simulation, and audio candidates

| Candidate | Present in repo? Evidence | Version / license | Compatibility and risk | Recommendation |
|---|---|---|---|---|
| **Rapier** | Only in the spike manifest/demo, not the game: `spike/package.json:2`; rejected in `docs/tech-spike.md:13`; no `spike/node_modules` present | 0.21.0 / Apache-2.0 (`docs/tech-spike.md:22`) | Independent of Three.js, but WASM payload/init cost and slower measured steps than Jolt/current simplified physics. Existing player controller is custom and tuned; no current measured need or stacking requirement. | **Not needed** |
| **three-mesh-bvh** | Absent: no manifest entry or source/doc reference | Not pinned in repo | Could help raycasting/broadphase, but the game currently uses analytical terrain/world checks and a custom controller. Adding BVH structures means memory/update maintenance and parity testing. | **Evaluate later** |
| **simplex noise** | No package/reference. Procedural generators use in-project value noise `n3`/`fbm3` (`tools/sdf.js:5`, `:7`); runtime terrain/foliage also uses project code. | Not pinned in repo | Replacing noise changes generated geometry and placements, invalidating visual baselines and possibly saved-position assumptions. | **Not needed now** |
| **Poisson** | Absent: no manifest entry or source/doc reference; placements currently use project code | Not pinned in repo | Only a scatter-quality improvement candidate; could change deterministic foliage/placements and visual baselines. No measured defect requiring it. | **Not needed now** |
| **Yuka** | Absent: no manifest entry or source/doc reference; behavior is deterministic project logic | Not pinned in repo | Adds AI/steering runtime and another update loop. Current story/NPC logic is tested in Node; Phase 4 NPC routines may eventually justify a behavior system. | **Evaluate later** |
| **Recast** | Absent: no manifest entry or source/doc reference; maps use authored paths/terrain rules | Not pinned in repo | Adds navmesh build/query and WASM load. Useful only if general agent navigation/crowds become a requirement; no current navmesh data or measured pathfinding bottleneck. | **Evaluate later** |
| **AnimationMixer** | Present and already used: vendored Three export; `web/js/factory.js:25` samples the lotus GLB clip | Three.js 0.170.0 / MIT | No separate dependency. Current character movement/rig is procedural shader/JS logic; adopting clips elsewhere would require rig/export changes. | **Use now** (already used via Three) |
| **GSAP** | Absent: no manifest entry or reference; project interpolation helpers exist (`web/js/world.js:5-6`) | Not pinned in repo | Tween timelines can fight the deterministic game loop and tests; adds delivered JS weight for functionality currently covered by project easing. | **Not needed now** |
| **springs / Verlet** | Absent as a dependency; motion uses custom `damp`/`smooth` and shader rigs (`web/js/world.js:5-6`, `web/js/rig.js`) | Not pinned in repo | Library integration would change secondary-motion feel and require re-tuning/visual checks. Current custom approach is lightweight. | **Not needed now** |
| **Howler** | Absent: no manifest entry or reference; audio is native Web Audio in `web/js/audio.js:1`, `:48-55` | Not pinned in repo | Would duplicate context unlock/resume handling, synthesis, and mute/duck logic already implemented for iOS/browser quirks. | **Not needed** |
| **Tone** | Absent: no manifest entry or reference; `web/js/audio.js` uses native AudioContext oscillators/buffers/filters | Not pinned in repo | Adds an audio framework on top of an already tuned native graph; migration risk for synthesis, reverb, panning, and diagnostics. | **Not needed** |
| **AudioWorklet** | Absent: no reference in `web/js`; current graph uses AudioBufferSource/Oscillator/Biquad/Convolver/Analyser nodes | Not pinned in repo | Could reduce latency or enable custom DSP, but requires module/async loading, device/browser testing, and cannot simply replace existing node graph without performance evidence. | **Evaluate later** |
| **HRTF** | No HRTF/PannerNode use in game code; current spatialization is `createStereoPanner` (`web/js/audio.js:75`). Three’s vendored `PositionalAudio` contains HRTF support but is not used | Not an added dependency; Three’s support is MIT | Binaural rendering costs CPU and may sound inconsistent on small speakers/phones; current audio direction is tuned around stereo pan. Requires a deliberate spatial-audio design. | **Evaluate later** |

## 5. Development, testing, and delivery candidates

| Candidate | Present in repo? Evidence | Version / license | Compatibility and risk | Recommendation |
|---|---|---|---|---|
| **Playwright** | Yes, in practical use but undeclared in manifest/lock: installed 1.66.1, `npm ls` marks it extraneous; Node browser tests require it (`tests/heart-browser.cjs:1`); local setup command in `docs/1.2/book-route.md:11-12`; CI uses Python 1.55.0 (`.github/workflows/lumi-evidence.yml:33`) | Node 1.66.1 / Apache-2.0; Python 1.55.0 / license not recorded | Reproducibility bug: root `npm ci` will not provide Playwright, and local Node vs CI Python versions differ. Requires explicit manifest pin or documented install step and browser download management. | **Use now**, but declare/pin it and reconcile the two runtimes |
| **Vitest** | Absent: no manifest entry or reference; current tests use `node:test` (`package.json:6`) and Node scripts | Not pinned in repo | Migrating existing Node test files to a second test framework adds config/dependencies without addressing an observed gap. | **Not needed now** |
| **DevTools** | Browser-native; not a package. Project debug hooks exist (`window.__lumi`, `web/js/main.js:380`; custom debug menu `web/js/debug-menu.js:1-4`) | Browser-provided | No install/runtime cost, but manual and non-reproducible; profiling should be recorded separately when used as evidence. | **Use now** |
| **Tweakpane** | Absent: no manifest entry or reference; custom debug UI already exists (`web/js/debug-menu.js`, `web/js/debug-params.js`) | Not pinned in repo | Would duplicate the existing collapsible debug menu/debug parameter bus and add UI/runtime weight. | **Not needed now** |
| **Stats.js** | Absent: no manifest entry or reference; custom FPS/percentile reporting is in `web/js/report.js` and `tools/perf.js` | Not pinned in repo | Duplicate overlay would not replace the project’s P95 evidence/reporting; dev-only visual overlay may be nice but is not required. | **Not needed now** |
| **GitHub Actions** | Yes: four workflows under `.github/workflows/` — `lumi-game.yml` (npm ci/test/pack/offline), `lumi-1-2.yml`, `lumi-evidence.yml` (screenshots + Python Playwright), and `lumi-review.yml` (manual review dry-run) | No package version; GitHub-hosted service | Existing automation is useful but has branch filters and two Playwright/Python versions to maintain. `lumi-review.yml` is explicitly a dry-run without model invocation. | **Use now** |
| **Storybook** | Absent: no manifest entry or reference; UI is plain HTML/JS/WebGL, not a component framework | Not pinned in repo | High integration cost for little current benefit; no component library/story pattern to document. | **Not needed** |

## 6. Practical handoff read

**Keep now:** Three.js/WebGL2, glTF Loader with Meshopt decoder, gltfpack + meshoptimizer, AnimationMixer via Three, Blender only for offline LumiFactory work, native Web Audio, Chromium DevTools, GitHub Actions. Make Playwright reproducible and declared.

**Evaluate with a measured need:** WebGPU/TSL, pmndrs/postprocessing, Spector.js, KTX2/Basis (when raster textures appear), three-mesh-bvh, Yuka, Recast, AudioWorklet, HRTF.

**Do not add now:** Rapier (previously rejected; no measured need and no new-physics rule), glTF Transform, simplex noise, Poisson, GSAP, springs/Verlet libraries, Howler, Tone, Vitest, Tweakpane, Stats.js, Storybook.

**Before any external handoff, resolve separately from code dependencies:**

1. LumiFactory's shipped lotus/owl files: review pending, license unassigned, no approved entries (see asset audit).
2. ElevenLabs voice recordings: no recorded consent/service-license artifact in the repository.
3. Cover-image provenance: no tracked source or generator.
4. Playwright: root lockfile does not reproduce the locally installed browser-test dependency; CI pins a different Python version.
