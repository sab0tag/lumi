# LUMI — Rendering Pipeline Audit

**Branch / commit:** `feat/atmospheric-2-audit` @ `906f22e36c6f94b92e14e16f6f27f475dcf23d11` (based on `origin/main`)
**Method:** read-only static inspection of `web/js/*` plus vendored Three.js. **No runtime, GPU, screenshot, or performance measurements were run for this draft.** Everything below is static evidence; items marked “validate” are open.
**Engine:** Three.js **r170** (`web/vendor/three/three.module.min.js`, `REVISION = "170"`; `package.json` `three: 0.170.0`). r170 requires **WebGL2** (vendored `WebGLRenderer` throws `WebGL 1 is not supported since r163`). Only three vendored addons exist: `GLTFLoader`, `MeshoptDecoder`, `BufferGeometryUtils`.

**Supporting files read for the pipeline (outside the assigned 23, used only as context):** `web/js/map-shell.js`, `web/js/adaptive.js`, `tools/build-assets.js`, `tools/pack-assets.js`, `web/js/foliage.js`. Assigned files are the 23 listed in the brief.

> **TECHNICAL_DESIGN availability:** no handoff file was tracked at `906f22e`. The supplied `LUMI_Atmospheric_2.0_Developer_Handoff.zip` (SHA-256 `af4f131a…`) is copied unmodified into `docs/atmospheric-2.0/handoff/` by this audit PR, so the runtime inspection below (of `906f22e`) is aligned against that handoff's `TECHNICAL_DESIGN.md`, `ART_DIRECTION.md` and `QA_AND_ROADMAP.md`. Compliance remains provisional: the handoff itself states that the current code has not been re-audited and that its budgets are proposed.

---

## 1. Renderer setup

| Item | Value | Evidence |
|---|---|---|
| Constructor | `new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' })` | `web/js/main.js:39` (valley), `web/js/map-shell.js:41` (all maps using the shell) |
| AA | canvas MSAA **off**; AA only through the post main target's `samples: q.msaa` (0/2/4) | `main.js:39`, `post.js:36`, `quality.js:3-7` |
| Shadow map | `enabled = true`, `type = THREE.PCFSoftShadowMap` | `main.js:39`, `map-shell.js:41` |
| `gl.info.autoReset` | set `false` only in valley (`main.js:39`); map-shell leaves the default | `main.js:39`; grep `info.autoReset` → only `main.js`, `lab.js` |
| Tone mapping | Not set anywhere in game code; r170 default is **`NoToneMapping`** | app grep `toneMapping` → only `web/models.html:6` (debug model viewer, `ACESFilmicToneMapping`); vendor r170 has `this.toneMapping=0` |
| Output colour space | Not set anywhere in game code; r170 default is **`SRGBColorSpace`** (`_outputColorSpace = SRGBColorSpace`) | app grep `outputColorSpace` → none; vendor r170 |
| Camera | `PerspectiveCamera(50, 1, 0.12, 900)`; portrait base FOV 66, landscape 50 | `main.js:41,45`; `map-shell.js:42,47` |
| Resize / DPR | `dpr = max(0.5, min(q.dpr, (devicePixelRatio||1) * min(1,q.dpr)) * res)`; `gl.setPixelRatio(dpr)`; `gl.setSize(innerWidth, innerHeight, false)`; `post.configure(q, drawingBufferWidth, drawingBufferHeight)` | `main.js:45`; `map-shell.js:47` |
| Valley quality selection | `choice = readChoice()`; `auto` → `guess(gpu, H.touch)`; `LEVELS = ['low','medium','high']` (no `mobile`) | `main.js:44`; `quality.js:3-15` |
| Other maps quality selection | profile chosen once at load (`Q = {...PROFILES[level]}`); `Adaptive({levels:[level], level})` only adjusts resolution within that profile | `map-shell.js:43,46`; `adaptive.js` |

**Renderer defaults are implicit.** A Three upgrade or an unrelated global change could flip tone mapping/output colour space without any LUMI code change; see risks R1/R11.

---

## 2. Frame flow and post chain

### Valley (`web/js/main.js`)

`view()` (`main.js:338-352`):
1. Update simulation-lerped rig/player state; `U.uTime/uPlayer/uCam/uDawn` updates; light update (`light.update` at `main.js:347`).
2. Culling / LOD / sector updates (`main.js:350`).
3. Shadow cadence: `gl.shadowMap.autoUpdate = q.shadowEvery === 1 || far || rig.cut || view.n % q.shadowEvery === 0`; forced true when `dt < 0.001` (`main.js:350`).
4. Optional lake reflection: if `q.reflect` and pond bounding sphere is in frustum, `world.water.reflect(gl, scene, cam, q, hide)` (`main.js:351`).
5. `post.render(scene, cam)` (`main.js:351`).

`Post.render` (`post.js:40-50`):
1. `gl.setRenderTarget(this.main); gl.render(scene, cam)` — scene, shadows, transparents, sky.
2. Capture `gl.info.render`.
3. Upload depth texture + inverse projection + camera world + near/far + eye; project sun for screen-space sun position; compute shaft strength (`post.js:42-43`).
4. Temporarily `gl.shadowMap.autoUpdate = false` while running full-screen passes (`post.js:44`, restored at `:49`).
5. `q.rays || q.bloom` → bright pass `main → A` (quarter-res).
6. `q.bloom` → blur `A → B` (horizontal), `B → C` (vertical); bloom source = `C`.
7. `q.rays && on > 0` → radial `A → R`, `R → R2`; rays source = `R2`. `on` is sun-above-horizon visibility (`post.js:43`), so rays are skipped at night.
8. `q.ao` → depth AO `main → O` (half-res, 8-bit), blur `O → O2`; AO source = `O2`.
9. Final `out` pass `main → canvas`; restore shadow auto-update.

**Pass counts (excluding the scene render):** high = bright, 2× blur, 2× radial, AO, AO blur, out = **8**; medium = bright, 2× blur, 2× radial, out = **6** (fewer at night when sun is below horizon); low/mobile = out only = **1**. Evidence `post.js:45-49`, `quality.js:3-7`.

### Map shell (`web/js/map-shell.js`, for night/lake/village/isles/forest/heart/ford)

`draw()` (`map-shell.js:87-91`): same `light.update → shadow cadence → view.reflect?.(gl,cam) → post.render`. `scene.background = scene.fog.color` (`map-shell.js:42`). Ford provides a `reflect` hook (`ford-view.js:195`); lake uses no second-pass hook (inverted twins are built in `lake-view.js`). Shadow cadence is `Q.shadowEvery === 1 || rig.cut || (draw.n % Q.shadowEvery === 0)` (`map-shell.js:91`); no `dt < 0.001` first-frame force (the valley `view()` has this at `main.js:350`).

**Shader pre-warm:** chunked shader compilation lives in `loader.js:29-36`, called from valley `main.js:370` (`await Load.warm(...)`) and `lab.js`; it is **not** imported by `map-shell.js` or any map entry (`grep loader.js` → only `index.html`, `lab.html`, `main.js`, `lab.js`). Map pages call `view.warm?.()` (`map-shell.js:194`), which in the views is gameplay warm-up (e.g. showing beams), not chunked shader compilation.

---

## 3. Tone mapping, colour space, and “single output transform”

| Stage | Behaviour | Evidence |
|---|---|---|
| Scene render | Linear working space; scene rendered into `main` (HalfFloat, default linear/no-colourspace target); built-in materials execute Three's `<colorspace_fragment>` as a no-op for that target | `post.js:36`; vendor r170 render-target output-colour-space logic |
| Renderer tone mapping | None. `NoToneMapping` default; no `renderer.toneMapping` assignment in game code | vendor r170; grep app hits only `web/models.html:6` |
| Bloom / rays | Operate on linear HDR values in HalfFloat targets; bright pass clamps samples at 4.0 | `post.js:4,12,35-36` |
| Final composite | Custom highlight shoulder above 0.55, saturation 1.07, cool/warm split, vignette, then a **manual sRGB OETF** (`mix(c*12.92, 1.055*pow(c,1/2.4)-.055, step(.0031308,c))`) and ±0.5/255 dither | `post.js:31-32` |
| Final pass target | `null` (canvas) | `post.js:49` |
| `#include <colorspace_fragment>` | Present in 8 of 41 raw ShaderMaterials (sky/clouds/floor/motes, lake, brook, falls, mountains); currently identity because they render to linear RTs | `scenery.js:84,92,94,101`; `water.js:35`; `valley-view.js:28,38,108` |
| Colour textures | Canvas textures and foliage bleed are marked `SRGBColorSpace`; noise/splat/height/tint/trail data textures are left linear | `gfx.js:6`; `foliage.js:10`; `environment.js:20-22,26` |
| Built-in material colours | `THREE.Color(hex)` values are colour-managed to linear by default | r170; usage throughout |
| Raw custom shader constants | Hand-authored `vec3` palettes bypass ColorManagement and are effectively treated as linear | e.g. `scenery.js:76-82`; `water.js:28-33` |
| ACES | Only in the standalone model viewer, not in game pages | `web/models.html:6` |

**Result:** the current chain has **one** output transform (manual OETF in `out`) and **no double tone-map or double sRGB** as written. There is also **no tone-mapping stage** beyond the ad-hoc shoulder in the grade block. This is the main item to reconcile with the handoff.

---

## 4. Render targets and post-processing resources

`Post.configure(q,w,h)` (`post.js:34-38`) disposes `main,A,B,C,R,R2,O,O2` and re-creates all of them on every configure:

| Target | Size | Type | Depth | Use |
|---|---|---|---|---|
| `main` | drawing-buffer `w×h` | **HalfFloat** | `depthBuffer:true` + `DepthTexture(w,h,UnsignedIntType)`; `samples: q.msaa` | scene colour + depth source for AO/rays |
| `A` | `w/4 × h/4` | HalfFloat | none | bright-pass |
| `B`, `C` | `w/4 × h/4` | HalfFloat | none | bloom blur ping-pong |
| `R`, `R2` | `w/4 × h/4` | HalfFloat | none | radial shafts stages |
| `O`, `O2` | `w/2 × h/2` | **UnsignedByte** | none | AO + AO blur (allocated even when `q.ao=false`) |
| Mirror (`water.js`) | profile `reflect` width × `round(width*0.6)` (384×230 medium, 512×307 high; initial 2×2) | HalfFloat | default depth buffer | valley/ford planar reflection |
| Final | canvas | — | — | final composite |

Notes:
* `out.defines` is `{AO, RAYS, BLOOM}` from the active profile, and `configure()` **always** sets `out.needsUpdate = true` (`post.js:37`). `configure()` runs on every resize and every adaptive-resolution change (`main.js:45`; `map-shell.js:47`; `adaptive.js`; `main.js:361-365`). This recreates all eight targets and recompiles the final material even when the defines are unchanged (static observation; measure hitch).
* No anti-aliasing on the canvas; MSAA comes only from `main.samples` (2/4 medium/high, 0 low/mobile).
* AO is computed from depth only (no normal buffer); output is a single-channel scalar packed into an 8-bit RGBA target, applied at half res with linear filtering. No temporal accumulation. Evidence `post.js:16-17,22`.
* Shafts: the bright pass stores a sky mask (`step(.99999, depth)` × sun-distance term) in alpha (`post.js:12`); `radial`/`radial2` march in screen space with no depth test (`post.js:14-15`); `out` adds them unconditionally under `#ifdef RAYS` (`post.js:26`). This is **source-masked** shafts, not per-pixel depth-occluded shafts.
* Ground mist and sun in-scatter are in `out` (`post.js:24`), using world-space reconstruction and two noise samples; not a volumetric/ray-marched fog.
* Bloom threshold/strength defaults: `s.bloomP = (1.3, 2.6, 0.55)` (`post.js:11`); bright pass clamps samples to 4.0 (`post.js:12`); blur ×0.72 (`post.js:13`); bloom added × `bloomP.z` (`post.js:29`).
* `scene.background` is set only in `map-shell.js:42` (to the live fog colour object); valley `main.js` leaves the background default (the sky dome covers it). Not a visual bug found, but an inconsistency to check when sky is discarded/culled.
* The 8-bit AO target and HalfFloat main target are created regardless of profile; low/mobile still pay for `main,A,B,C,R,R2,O,O2` GPU memory even though only `out` runs. Evidence `post.js:35-36`.

---

## 5. Shadow setup

| Item | Value | Evidence |
|---|---|---|
| Shadowed lights | one directional sun/moon light (`sun.castShadow = true`); hemisphere and rim directional do not cast shadows | `lighting.js:11` |
| Map type | `PCFSoftShadowMap` | `main.js:39`; `map-shell.js:41` |
| Map size | low/mobile 1024, medium 1536, high 2048; changed via `light.size(q.shadow)` (disposes old map) | `quality.js:3-7`; `lighting.js:13`; `main.js:46`; `map-shell.js:43` |
| Ortho extents | ±25 m normally, ±62 m in `wide` (title/finale); near 1, far 190 | `lighting.js:11,23`; `main.js:350` (`far`), `lighting.js:23` |
| Bias | `bias = -0.0004`, `normalBias = 0.045`, `radius = 2.2` initially | `lighting.js:11` |
| Radius update | `sun.shadow.radius = lerp(1, 2.2, e)` per frame | `lighting.js:20` |
| Camera follow | shadow target follows player/centre (or `{0,2,5}` in `far`), snapped to the shadow texel grid | `lighting.js:23-24`; `main.js:347` |
| Update cadence | `shadowEvery`: 2 (low/mobile, medium), 1 (high); forced on cut/far, valley dt<0.001 | `quality.js:3-7`; `main.js:350`; `map-shell.js:91` |
| While mirror/post runs | `gl.shadowMap.autoUpdate = false` during mirror render and full-screen post passes | `water.js:16`; `post.js:44-49` |

**Finding:** in the vendored r170 the **directional** `SHADOWMAP_TYPE_PCF_SOFT` branch uses a fixed 9-tap filter and does not read `shadowRadius` (vendor chunk inspected). `lighting.js:11,20` sets `shadow.radius` but it has no effect for this directional PCF-soft shadow; the intended dawn-dependent softening (1→2.2) is effectively dead. Decide whether to switch shadow type or remove the setting.

`shadowEvery=2` means the shadow map can lag the sun/caster position by one frame (the light target is updated every frame at `lighting.js:24`); the texel snap reduces shimmer but does not eliminate the one-frame lag. Low/medium only.

---

## 6. Quality profiles

`web/js/quality.js:2-8` (exact values):

| Field | low | medium | high | mobile |
|---|---:|:---:|:---:|---:|
| `lite` | true | (absent → false) | (absent → false) | true |
| `detail` (LOD scale) | 0 | 0.8 | 1.3 | 0 |
| `view` (sector cull multiplier) | 0.7 | 1 | 1.25 | 0.7 |
| `dpr` cap | 0.8 | 1 | 1.5 | 1.35 |
| `msaa` | 0 | 2 | 4 | 0 |
| `shadow` (map size) | 1024 | 1536 | 2048 | 1024 |
| `shadowEvery` | 2 | 2 | 1 | 2 |
| `leafShadow` | false | true | true | false |
| `ao` | false | false | true | false |
| `rays` | false | true | true | false |
| `bloom` | false | true | true | false |
| `reflect` (mirror RT width) | 0 | 384 | 512 | 0 |
| `reflectEvery` | — | 2 | 1 | — |
| `grass` | 0.45 | 0.75 | 1 | 0.45 |
| `leaves` | 0.5 | 0.75 | 1 | 0.6 |
| `fur` (shell layers) | 0 | 5 | 11 | 4 |
| `motes` | 0.5 | 0.8 | 1 | 0.5 |

* Selection: `guess(gpu, touch)` → software → `low`; touch → `mobile`; otherwise high for `/RTX|RX [5-9]\d{3}|Radeon Pro|Apple M|GTX 1[06]\d0|Arc/`, else medium (`quality.js:13-15`). GPU string comes from `WEBGL_debug_renderer_info` (`main.js:40`; `map-shell.js:43`).
* Valley adaptive (`main.js:356-365`): accumulates `raw` frame time; if `raw > 21 ms` for 1.6 s cumulative, lowers `res` by 0.13 absolute (floor 0.75), then drops to the next lower entry in `LEVELS`, then floor 0.62; upgrades resolution only after 14 s of `raw < 17.8 ms`, max 3 times, and never changes profile upward. `LEVELS` excludes `mobile`: with `level='mobile'` (`indexOf === -1`) only resolution degrades to 0.62, no profile change.
* Map-shell adaptive (`adaptive.js:5-30`; `map-shell.js:46,181`): 75th-percentile 1.5 s windows; slower if p75 > 1.18× target, reduces res by up to 8–10% per step to min 0.65; if at floor, tries lower level (none, because `levels:[level]`), then drops target to 30 fps and raises res to min+0.2; climbs res +0.1 after 8 good windows (max 2 trials). Only when `choice==='auto'` and the debug menu doesn't say manual.
* **Inconsistency:** valley and all other maps use different adaptive algorithms and ladders (valley: 0.13 absolute resolution steps around raw thresholds; maps: multiplicative 8–10% steps around p75 with a 30 fps fallback). The quality profile and `mobile` level behavior is not uniform across the game. Evidence above plus `quality.js:3-7` vs `adaptive.js`.
* Valley `setQuality` (`main.js:46`) toggles `LOOK.lite` and marks every mesh material `needsUpdate` when it changes, refreshes LOD/leaf/fur/dust densities, and resizes/reallocates post targets.
* Other maps don't switch profile at runtime; the profile is fixed at load, only resolution adapts.

---

## 7. Sky, fog, lighting

**Lights** (`lighting.js:5-25`):
* `HemisphereLight` (sky/ground), one shadow-casting `DirectionalLight` (`sun`), one non-shadow `DirectionalLight` (`rim`). No ambient light, no environment map, no light probes, no point/spot lights in the valley; `village-view.js:107` adds two point lights for local lamps.
* Day `VALE`: sky `#bcd6ff`, ground `#7f8b4a`, sun `#ffe3b8`, low sun `#ff9d55`, fog `#506880`-ish (linear rgb 0.5,0.68,0.86), mist rgb 0.68,0.76,0.8, `high=.62`, `dens=.0036` (`lighting.js:8`). `DAY` base and `NIGHT` presets at `:6`.
* Night: hemisphere sky `#3b4686`, ground `#14102b`, moon `#b9d0ff`, rim `#5fb7c9`, fog rgb (0.07,0.065,0.17), mist rgb (0.1,0.1,0.24) (`lighting.js:6`).
* Sun/moon: `sunOn = smooth(.42,.48,e)`, `moonOn = 1 - smooth(.36,.42,e)`; day direction from azimuth `a` and height `h`; night direction fixed `MOON`; `U.uSun`, `U.uDay`, `U.uLow` shared with shaders; `U.uSunC = sun.color * intensity * .33` (`lighting.js:17-19`).
* Sun height and intensity depend on `e` (dawn) and `free` (post-finale drift) and `rest` (player stands still → sun sets), so the day cycle is state-driven (`lighting.js:16-20`; `main.js:347` passes `free`/`rest`). `post.rayK` = 1 day / 0.55 night; `post.rayC` = sun colour × factor (`lighting.js:21`); `post.mist`/`mistK` set per frame (`:21`).
* Fog: `scene.fog = new THREE.FogExp2(0xffffff, 0.006)` in the `Lighting` constructor (`lighting.js:11`); colour and density are lerped per frame from night to day values (`:20`). `FogExp2` is integrated by Three's lit materials; the raw `shader()` materials opt out (see `ShaderMaterial.fog` default false, and no `fog:true` callers) and instead use hand-authored sky/water colours plus the post's ground-mist term. `fog` is not applied in the final `out` pass either; `post.js:24` is a separate mist term, not `scene.fog`.
* `scene.background` = `scene.fog.color` in map-shell; not set in valley.

**Sky** (`scenery.js:71-95`):
* Dome 420 radius, BackSide, depth position `xyww`, renderOrder 5; procedural day/night/low palettes, sun disc contribution, moon at fixed direction `(-.5,.42,-.76)` with crescent edge, stars from a 3D hash, clouds from noise; `uDawn/uLow/uDay/uSky`; CS include (`:72-85`).
* Horizon cloud bank: 430 instanced icosahedron puffs (260 + 70 + 20×5 at `:88-90`), split between two instanced meshes sharing one custom cloud shader (`:91-93`), plus a cloud floor disc at y=-43 (`:94`). Clouds are excluded from the lake reflection via `hole` conditions (`:71,85,91`; `lake-view.js:69,83-84`).
* Other worlds: lake has its own sky/water shaders (`lake-view.js:100-103`); isles has its own sky + sea (`isles-view.js:42-43`); night reuses `sky(scene)` with its own palette plus aurora/mist bands (`night-view.js:77,162,406`); heart uses `sky(scene)` from `scenery.js` (`heart-view.js:3,22`), while forest and village use `Lush.grow` with its default `sky()`.

**Lighting model vs handoff “linear-space lighting”:** the lit-material path is linear (colour management, linear RT, single sRGB encode at the end), but the world is a **stylised, hand-shaded** model: custom shaders compute their own diffuse/specular from `uSun/uSunC` rather than using Three's PBR lighting, and there is no image-based lighting/environment map. No PMREM/CubeCamera/Reflector code exists in game JS (grep: 0). This is internally consistent but is not a physically based linear-light renderer; if TECHNICAL_DESIGN required PBR/IBL, that is a deviation.

---

## 8. Water reflection approach

| Map / path | Approach | Evidence |
|---|---|---|
| Valley (`index`) | Planar mirror: `Mirror` renders the scene from a reflected camera (across plane `y = m.position.y + level`) into a HalfFloat RT sized by `profile.reflect` width × 0.6 height; reflected projection with **oblique near plane** at `y-0.02`; water surface samples it through a projective `M` matrix, normal distortion, ripples; reflection enabled only if `q.reflect` and camera within 48 m of pond centre; `reflectEvery` throttles (2 on medium, 1 high); low/mobile have `reflect=0` | `water.js:7-17,19-41`; `main.js:351`; `quality.js:3-7` |
| Valley hide list | `hide = [...world.dry, world.grass, world.dust, contact, spark, pts, flies.m, toys.root, factory.root, story.root]`; mirror hides grass/dust/spark/etc. and the water itself while rendering; shadow auto-update disabled during mirror | `main.js:337`; `scenery.js:110-118`; `water.js:16` |
| Ford | Same `Mirror` class (far 30 m) for a stream; stream water is a `mat()` MeshStandardMaterial with custom vertex/fragment that samples `tM` and mixes reflection (`u.M`, `u.on`, `tM`, six ripple rings); additional cache skips reflection render if camera matrices unchanged and `<33 ms` since last update (ripples still animate) | `ford-view.js:65-131,195`; `water.js:7-17` |
| Lake | **No second render pass**: an inverted copy (`under` group `scale.y = -1`) of shoreline objects, trees, rocks, reeds, pads, lotus, bridge, arch, hero (skinned twin), cape, friends, flowers; `mirrorMat()` flips normals in the vertex shader, discards above water, adds a water wobble; water surface is a simple shader (no mirror sample); sky uses `abs(d.y)` so it is the same above/below; twins are hidden on low/mobile; camera is clamped above water | `lake-view.js:1,34,77-120,133-154`; `quality.js:3,7` |
| Night | No planar reflection; pond circle uses the standard `mat({std:true})` ground path | `night-view.js:122-124` |
| Village / isles / forest / heart | No planar reflection; well water at village is an `alive` material, isles sea is a shader, forest/heart have no mirror | `village-view.js:79`; `isles-view.js:43`; `forest-view.js`; `heart-view.js` |

* The valley mirror is a **second full scene render** (minus hide list) at up to 512×307 every frame on high; medium at 384×230 every second frame. Cost is quality-gated. Low/mobile skip it entirely.
* `u.on.value` is set only if `prof.reflect` is non-zero; otherwise the water shader falls back to a procedural sky colour (`water.js:28-29`), so low/mobile water remains opaque-ish and reflective-looking without a render target.
* The valley `hide` list includes `world.dry`, which is built in `scenery.js:110-118` from objects not to show in the mirror (e.g. house-side props, updrafts that would occlude), plus objects far from the pond by bounding sphere; it also includes grass and dust. The mirror still draws the rest of the scene; the water surface itself is hidden during the mirror render (`water.js:16`), and the mirror uses the same scene/layers rather than a dedicated reflection layer.
* The reflection uses `main.projectionMatrix` copied into the mirrored camera with an oblique clip (`water.js:12-15`), so objects below the water plane do not enter the reflection.

**Risk to validate:** reflection quality vs. cost (second scene render on high), reflection of transparent/additive objects, and the hide list's correctness (e.g. far islands/terrain seen through water). No runtime check was done.

---

## 9. Asset / model pipeline

* **Procedural source models**: `tools/build-assets.js` imports SDF helpers from `tools/sdf.js` (`smin, smax, n3, fbm3, ell, ball, cap, rbox, tube, blend, mesh, glb`) and writes `assets-src/*.glb` for `bunny`, `tree`, `house`, `nature` (rocks/menhirs/trunks/shrooms) and other kits (`tools/build-assets.js:1-3,96-99`). `npm run models` = `node tools/build-assets.js && npm run pack` (`package.json`).
* **Packing**: `tools/pack-assets.js` runs `gltfpack` (devDependency `gltfpack 1.3.0`, `package.json`) with meshopt compression; renames `_C` to `COLOR_0` so vertex colours survive; for LOD models uses `-si 0.22 -se 0.03`; compares each packed mesh against the source with limits `pos 0.1%`, `normal 3°`, `color 0.006`, and exits non-zero on violation (`pack-assets.js:1,15-17,19-31,45-73`). `npm run pack:check` exists.
* **Runtime loading** (`web/js/nature.js:38-46`): `GLTFLoader` + `MeshoptDecoder`; `loadModels(progress,names,'bunny',suffix)`. Non-hero models are flattened: world-transformed positions, normals, interleaved RGBA vertex colour, index; mesh names derive from parent/name + suffix (`-lo` → `_lo`). Hero (`bunny`) keeps the original skinned glTF scene for `createBunny` (`bunny.js:109-116`), which replaces the material with `mat()` and builds an instanced shell-fur geometry from the same attributes.
* **GLB inspection** (read-only, this commit): **22 `.glb` files** in `web/assets`; every one has `images=0, textures=0, materials=0`; all use `KHR_mesh_quantization` + `EXT_meshopt_compression`; `bunny.glb` and `proto-hero.glb` have one skin. So at present the asset pipeline is geometry + vertex colours only; no texture maps to compress with KTX2.
* **Runtime procedural textures** (`environment.js`): `buildMaps()` bakes 512² splat (coverage/wet/rock mask/tree occlusion), 512² half-float height, 144² half-float grass tint; `noiseTex` creates 256² noise + gradient DataTextures at module load (`gfx.js:8-21`); trail is a 128² DataTexture (`environment.js:26`); haloTex/canvas textures are procedural (`gfx.js:139`; foliage textures in `foliage.js`). No external raster textures are used by game JS (GLBs have none).
* **Runtime geometry**: terrain, island undersides, islands, water meshes, ribbons, mountains, clouds, flowers, reeds, etc. are generated in JS (see the view modules); the cape is a CPU-simulated 13×9 cloth mesh (`bunny.js:17-88`), the hero fur is shell geometry (`bunny.js:115,201`).

Docs context: `docs/tech-spike.md:3` recommends only `gltfpack + meshoptimizer`; `docs/1.2/phase-0-audit.md:62` says KTX2 currently gives nothing because there are no raster textures; `docs/audit-1.1.md:26` lists “HDR, rays, bloom, ground fog, AO on high” as already implemented. These statements are consistent with the code above.

---

## 10. Handoff alignment and candidate technologies

### 10.1 Criteria from the handoff (`docs/atmospheric-2.0/handoff/docs/TECHNICAL_DESIGN.md`)

| Criterion | Static status | Evidence / caveat |
|---|---|---|
| Linear-space lighting | **Framework: yes; model: partial** | Colour management defaults, linear HalfFloat RT, one sRGB encode at end (`post.js:32,36`; `gfx.js:6`; `foliage.js:10`). But lit materials use Three's lighting while most visible surfaces use hand-authored shaders with their own shading/constants (`water.js:28-33`; `scenery.js:76-82`); no IBL/env maps/PMREM (grep 0). No legacy-light flag. |
| sRGB output | **Yes (manual)** | Final `out` performs the only OETF + dither (`post.js:32`); no `<colorspace_fragment>` in `out`; renderer default outputColorSpace is sRGB but the final canvas render uses the manual path. Colour textures marked sRGB; data textures linear. Caveat: 8/41 raw shaders include `<colorspace_fragment>` (currently identity to linear RTs) — could double-encode if the target chain changes (`scenery.js:84,92,94,101`; `water.js:35`; `valley-view.js:28,38,108`). |
| HDR | **Yes, with caveats** | Scene + bloom/rays targets are HalfFloat (`post.js:4,35-36`); bright pass clamps at 4.0; highlights are compressed only by the `out` shoulder (`post.js:31`). No renderer tone mapping (`toneMapping` default 0; no assignment in game JS); ACES only in `models.html`. If the handoff expects tone mapping/ACES inside the single output transform, this is the main deviation. |
| Single output transform | **Yes by construction; fragile** | Only `out` renders to canvas and does the encode (`post.js:49,32`); no Three tone-mapping/colorspace chunks in that pass. It is hand-coded rather than using `ColorManagement`/renderer outputColorSpace; any renderer setting change would not update the custom passes. |
| Depth-aware shafts | **Partial / likely not sufficient for a strict requirement** | Depth is used only to build a sky mask in the bright pass (`post.js:12`); the radial blurs and final additive composite have no depth occlusion (`post.js:14-15,26`). Foreground silhouettes can receive shafts; no half-res ray march with depth. Needs visual validation against the handoff. |
| AO | Present on **high only** (`quality.js:5`); depth-only, half-res 8-bit, no normals/temporal | `post.js:16-17,22,36`; medium/other maps have `ao:false`. If the handoff requires AO on medium, that is a gap. |
| Bloom / rays | Present medium/high only; off low/mobile | `quality.js:3-7`; `post.js:45-49` |

**Verdict:** The implementation satisfies the linear/HDR/single-output framework in its current configuration, but it is a hand-rolled stylised pipeline: no tone mapping, hand-authored shader shading without IBL, and only source-masked (not fully depth-occluded) shafts. The handoff itself notes that the LUMI code was not re-audited and its budgets are proposed; treat the comparison as **provisional**.

### 10.2 Candidate technologies — grep results (app code, excluding vendor)

Commands used: recursive grep over `web/js`, `tools`, `web/*.html`, `package.json`; vendor excluded. “0” means no app-code/tool matches.

| Candidate | Present? | Factual result |
|---|---|---|
| WebGPU / `WebGPURenderer` | **No** | grep `WebGPU`, `WebGPURenderer`, `three/webgpu`, `wgsl` → 0 in app/tools/HTML/package. Renderer is `THREE.WebGLRenderer` (`main.js:39`; `map-shell.js:41`). |
| TSL / NodeMaterial | **No** | grep `three/tsl`, `TSL`, `NodeMaterial` → 0. No `three/tsl` import. |
| pmndrs / `postprocessing` | **No** | grep `pmndrs`, `postprocessing` → 0; `EffectComposer`, `UnrealBloomPass` → 0. Post is custom `web/js/post.js`; vendored addons directory contains only `GLTFLoader`, `MeshoptDecoder`, `BufferGeometryUtils`. |
| KTX2 / Basis Universal | **No** | `KTX2Loader`, `ktx2` → 0 in app/tools; `find web -name '*.ktx2'` → 0. The single `Basis` hit in app code is `Matrix4.makeBasis` in `homes.js:25` (false positive). GLBs contain 0 images/textures (inspection above); docs say KTX2 is not useful without raster textures (`docs/1.2/phase-0-audit.md:62`). |
| Draco | **No** | `DracoLoader`, `draco` → 0 in app/tools; no Draco loader is vendored (only 3 addon files). |
| meshoptimizer / gltfpack | **Yes** | `MeshoptDecoder` import/use in `nature.js:4,39`, `models.html:5,8`, `tools/pack-assets.js:12,34,62`; `gltfpack 1.3.0` devDependency and pack script (`package.json`; `tools/pack-assets.js:29-31`); docs recommend it (`docs/tech-spike.md:3`). |
| ACES tone mapping | Debug viewer only | `ACESFilmicToneMapping` → 1 hit: `web/models.html:6`; 0 in game JS. |
| PMREM / CubeCamera / Reflector | **No** | grep `PMREMGenerator`, `CubeCamera`, `Reflector` → 0 in app JS. |
| WebGL2-only requirements | Engine-wide | r170 requires WebGL2; HalfFloat RT, MSAA target, DepthTexture, `gl_InstanceID` (butterflies/fur), `fwidth` (debug grid) rely on it; no WebGL1 fallback (r170 has none). |

Also 0 hits in game JS/tools for `OffscreenCanvas`, `new Worker(` and `navigator.gpu` (all rendering is main-thread in this codebase).

---

## 11. Findings and risks (ranked)

### Already strong / working as designed

1. **Coherent one-way colour pipeline.** Scene → linear HalfFloat `main` → HDR post → one manual sRGB OETF + dither in `out`; no renderer tone mapping. Colour textures are sRGB, data maps are linear, vertex colours go through Three colour management. This is a clean, single-pass output encode today (modulo the tone-mapping question). Evidence `post.js:4,32,35-37,40-50`; `gfx.js:6`; `foliage.js:10`.
2. **Depth texture reuse for AO + source-masked shafts**, with quality gates and half/quarter-res buffers; compact, self-contained post chain with no external post library. `post.js:16-29,34-38`.
3. **Shared uniform state** (`U`) across the 83 `mat()` and 41 raw-`ShaderMaterial` code-level instances in scope; memory/wave/time/lighting semantics are data-driven and consistent; `LIFE` shared snippet. `gfx.js:23-39,100-117,150`.
4. **Purpose-built water strategies** — planar mirror (valley/ford) with oblique clipping and per-profile resolution/frequency; lake uses cheap inverted twins (no second render) and hides them on low/mobile. `water.js:7-17,37-40`; `lake-view.js:1,77-86,119-120,142`; `main.js:337,351`.
5. **Quality engineering** — four profiles with sensible trade-offs, MSAA/DPR caps, GPU-based initial guess, adaptive resolution, shader pre-warm in valley, instancing/sector culling/LOD, leaf shadow proxies, profile-gated reflections/AO/rays/bloom. `quality.js`; `loader.js:26-36`; `nature.js:21-36,52-57`; `main.js:46,350,361-365,370`.
6. **Procedural asset pipeline** — SDF → GLB → gltfpack/meshopt with per-mesh fidelity checks; no raster textures in GLBs so no KTX2/Draco dependency; runtime bakes splat/height/tint maps. `tools/build-assets.js`; `tools/pack-assets.js`; 22 GLBs with 0 images/textures/materials.

### Risks / possible deviations (ranked by impact × likelihood)

| Rank | Severity | Finding | Evidence | Suggested next check |
|---:|---|---|---|---|
| R1 | High (spec/visual) | **No tone-mapping stage.** `NoToneMapping` default; HDR highlights clipped/compressed only by the custom shoulder above 0.55. If handoff requires ACES/AgX or a renderer tone-mapping step inside the single output transform, it is missing. | `post.js:31-32`; vendor default `toneMapping=0`; app grep only `models.html:6`. | Agree with handoff whether custom shoulder is acceptable; if not, implement one tone-map in `out` (not on renderer, to keep single transform). |
| R2 | High (visual) | **Shafts are not depth-occluded after the bright pass.** Only the sky mask at `post.js:12` uses depth; radial and final composite ignore depth. Bright foreground can receive sun shafts. Strict “depth-aware shafts” is not met. | `post.js:12,14-15,26`. | Visual A/B with foreground silhouettes; if needed, add depth test/occlusion in radial march or composite (half-res). |
| R3 | Medium-High (maintainability) | **Shader injection depends on literal Three r170 chunk names and generated markers**; `.replace` silently no-ops if a chunk/marker changes. Call-site hooks chain on those strings. An engine upgrade can silently drop effects or fail compile. | `gfx.js:63-118`; `lake-view.js:34`; `ford-view.js:160-164`; `bunny.js:89-93,115,197`; `nature.js:97-98`. | Add GLSL snapshot/compile test; pin Three and re-audit on upgrade. |
| R4 | Medium (maintainability / visual) | **Manual sRGB encode + 8/41 shaders with `<colorspace_fragment>`** is a split convention. It is consistent only while all targets are linear HalfFloat and only `out` goes to canvas. Changing renderer/target colour space would double-encode those 8 and not the rest. | `post.js:32,36`; `scenery.js:84,92,94,101`; `water.js:35`; `valley-view.js:28,38,108`. | Make encoding convention explicit (e.g. remove includes from RT-only shaders or document); test render-target colour space changes. |
| R5 | Medium (performance) | **`out` recompiled and all 8 targets recreated on every resize/adaptive step.** `configure()` always sets `out.needsUpdate=true`; adaptive resolution changes call `resize()` repeatedly. Potential hitches during auto-quality transitions. | `post.js:34-37`; `main.js:45,46,361-365`; `map-shell.js:47`; `adaptive.js`. | Profile resize/adaptive transitions; only set `needsUpdate` when define set changes; consider reusing targets when only size changes? (size does require re-alloc). |
| R6 | Medium (performance / startup) | **Chunked shader pre-warm only covers valley/lab.** `loader.js` is imported only by `main.js` and `lab.js`; map-shell maps don't use `Load.warm`. First draw on other maps may compile all shaders at once. | `main.js:34,370`; `map-shell.js` (no loader import); `loader.js:29-36`; `grep loader.js` results. | Measure per-map startup shader compile; integrate `Load.warm` into `map-shell` if needed. |
| R7 | Medium (device compatibility) | **HalfFloat RT + MSAA + DepthTexture have no fallback.** r170 itself requires WebGL2; low/mobile still allocate HalfFloat targets and run the post chain. Device support for float colour buffers/multisampled depth textures must be verified. | `post.js:4,35-36`; `water.js:8`; r170 WebGL2 requirement. | Test on target iPhones/Android/Safari; check `EXT_color_buffer_half_float`, depth texture resolve, MSAA on the `main` target; add a fallback or force `msaa=0` (already low/mobile). |
| R8 | Medium (visual/perf consistency) | **Two different adaptive quality algorithms** (valley `adapt()` vs `adaptive.js` used by map-shell) and different ladders; `mobile` is absent from valley's `LEVELS`, so on mobile auto, profile never changes, only resolution degrades to 0.62. | `main.js:44,361-365`; `adaptive.js:5-30`; `map-shell.js:46,181`; `quality.js:3-7,13-15`. | Decide one adaptive policy; test auto on touch and desktop; verify expected mobile behavior. |
| R9 | Low-Medium (visual/perf) | **Shadow radius setting is dead for directional PCFSoft**; dawn-dependent softening does not happen. Shadow map updates every 2nd frame on low/medium may lag moving casters/sun. | `lighting.js:11,20`; vendor r170 `SHADOWMAP_TYPE_PCF_SOFT` block; `main.js:350`; `map-shell.js:91`. | Confirm visual effect of `shadow.radius`; consider VSM/PCF or remove; test shadow lag with `shadowEvery=2`. |
| R10 | Low-Medium (visual) | **Fog not integrated for raw shader materials.** `ShaderMaterial.fog` stays false; sky/water/falls/beams/motes use hand-authored fallbacks, while post adds a separate mist. Tuning is split across scene fog, shader palette, and post mist; consistency can drift. | `post.js:24`; `shader()` `gfx.js:150`; `water.js:28`; `scenery.js:76-82`; `Lighting` fog `lighting.js:11,20`. | Compare fog response across lit vs. raw-shader surfaces at dawn/night; centralise if handoff expects unified fog. |
| R11 | Low (maintainability) | **Implicit renderer defaults** (`toneMapping`, `outputColorSpace`) and no explicit renderer config. The final pass does its own encode; any future engine-default change is invisible in LUMI code. | `main.js:39`; `map-shell.js:41`; vendor defaults. | Set/verify explicit configuration; add a smoke assertion for output settings. |
| R12 | Low (visual) | **AO is high-only, depth-only, half-res, 8-bit, no normals/temporal accumulation**; potential edge halos/banding at distance. | `post.js:16-17,22,36`; `quality.js:5`. | Screenshot review at high (close/far objects, foliage edges); compare with AO off. |
| R13 | Low (visual) | **`scene.background` parity**: map-shell sets it to the living fog colour; valley leaves it default (sky dome covers). If sky is culled/discarded, background may differ. | `map-shell.js:42`; `main.js` (no background); `scenery.js:85` (`dome`/renderOrder). | Check valley with sky hidden/camera edge cases; set background consistently. |
| R14 | Low (performance/memory) | **AO targets and bloom/ray targets are allocated for every profile**, even when AO is off (`O/O2` still created); unused AO render targets consume memory on low/mobile. | `post.js:36` creates all eight unconditionally; `quality.js` disables AO on low/medium/mobile. | Allocate O/O2 only when `q.ao`; measure memory on phones. |
| R15 | Low (startup) | **`out`/post passes compile lazily for map-shell maps**, while valley warms all material groups; debug menu reads `post.info` after scene render (counts main scene + valley mirror if autoReset=false). Not a correctness bug, but metrics/startup differ by map. | `post.js:41`; `main.js:39,350-351`; `map-shell.js:194`; `debug-menu.js:394`. | Confirm draw/triangle metrics include mirror pass in valley (`gl.info.autoReset=false`, reset before reflection) and exclude post passes; decide intended metric. |

### What to validate next (ordered checklist)

1. **Runtime colour pipeline:** explicit check of `renderer.toneMapping`, `renderer.outputColorSpace`, target texture colour spaces; A/B screenshots for double-encode; confirm no double sRGB when `out` renders to canvas on target browsers.
2. **Shafts depth-awareness:** screenshots with sun behind foliage/foreground; compare against a depth-occluded reference; decide if R2 is acceptable for the handoff.
3. **Tone mapping decision:** confirm whether handoff expects ACES/AgX/Reinhard; if yes, implement in `out` (keep one transform) and re-tune lit/custom shader constants.
4. **Device matrix:** WebGL2 + HalfFloat RT + MSAA + DepthTexture + HalfFloat mirror on iOS Safari/Android Chrome and low-end desktop; verify no framebuffer-incomplete warnings; check startup shader compile time per map (loader.warm only valley).
5. **Adaptive quality/hitches:** measure `out` recompiles and RT reallocation during auto-quality transitions; profile valley vs map-shell behavior; verify mobile auto never attempts an unsupported profile step.
6. **Water reflection cost/correctness:** valley mirror frame cost at high/medium; check hide list (`main.js:337`) and oblique clipping; verify low/mobile fallback; check ford caching; verify lake twins hide on low/mobile and hero/cape twins update.
7. **Shadows:** confirm `shadow.radius` no-op under PCFSoft; verify leaf-shadow proxies vs. real leaf shadows at low/medium/high; check `shadowEvery=2` lag; wide title/finale shadow resolution.
8. **Shader compile robustness on an engine upgrade:** inventory of literal chunk/marker replacements; add GLSL compile/snapshot tests; check `gl.info.programs` counts and loader warm grouping.
9. **AO quality:** high-only half-res depth AO against a reference (edge halos, shimmering, banding), especially on thin foliage and water/sky boundaries.
10. **Asset pack:** run `npm run pack:check` (not run here) and re-inspect GLBs for images/textures; if raster textures are added later, revisit KTX2/Basis; currently KTX2/Draco/WebGPU/TSL/pmndrs are absent and are not required by the current pipeline.

---

## 12. Limitations of this audit

* Static only: no browser launch, no WebGL context, no shader compilation, no screenshots, no performance numbers. All “risks” are code-level hypotheses, not reproduced defects.
* The handoff docs were supplied separately and are copied into `docs/atmospheric-2.0/handoff/` by this PR; they were not tracked at `906f22e`. Alignment is provisional and the handoff budgets are unvalidated proposals.
* The 23 assigned files were read end-to-end; `map-shell.js`, `adaptive.js`, `foliage.js`, `tools/build-assets.js`, `tools/pack-assets.js`, and the vendored Three strings were read as supporting context. Prototype code (`lab.js`, `slice-play.js`, `models.html`) is excluded from game-pipeline claims except where noted.
* Runtime counts of materials/programs will differ from static call-site counts due to loops/factories and Three program caching.
