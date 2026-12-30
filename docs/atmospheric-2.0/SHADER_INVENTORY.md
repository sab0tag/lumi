# LUMI — Shader & Material Injection Inventory

**Audit branch / commit:** `feat/atmospheric-2-audit` @ `906f22e36c6f94b92e14e16f6f27f475dcf23d11`
**Method:** read-only static inspection; no rendering/runtime validation was performed for this draft.
**Scope:** the 23 assigned modules: `gfx.js`, `post.js`, `lighting.js`, `environment.js`, `water.js`, `scenery.js`, `lush.js`, `quality.js`, `main.js`, `valley-view.js`, `ford-view.js`, `night-view.js`, `lake-view.js`, `village-view.js`, `isles-view.js`, `forest-view.js`, `heart-view.js`, `bunny.js`, `gate.js`, `nature.js`, `toys-view.js`, `debug-menu.js`, `loader.js`.
**Engine:** vendored Three.js **r170** (`web/vendor/three/three.module.min.js`: `REVISION = "170"`; `package.json` devDependency `three: 0.170.0`). The only vendored addons are `GLTFLoader`, `MeshoptDecoder`, `BufferGeometryUtils` (three files under `web/vendor/three/addons`).

> Static counts are code-level sites, not runtime-unique material instances. Materials created inside loops/factories (e.g. `night-view.js:83` `lit()`, `lake-view.js:34` `mirrorMat()`, `bunny.js:118` `std()`, per-updraft materials in `scenery.js:64`) multiply at runtime.

---

## 1. Counting convention and totals

### Injection primitives (code-level mechanisms)

| # | Primitive | Location | Kind |
|---|---|---|---|
| P1 | `mat(opt)` | `web/js/gfx.js:95-123` | `onBeforeCompile` on `MeshStandardMaterial` or `MeshLambertMaterial` |
| P2 | billboard depth material inside `mat()` | `web/js/gfx.js:121` | `onBeforeCompile` on `MeshDepthMaterial` |
| P3 | `fadeNear()` (used by `halo()`) | `web/js/gfx.js:141-148` | `onBeforeCompile` on `SpriteMaterial` |
| P4 | `shader(o)` | `web/js/gfx.js:150` | `ShaderMaterial` |
| P5 | `pass(f,u,defines)` | `web/js/post.js:6` | `ShaderMaterial` (full-screen quad) |

**Primitives: 5** (4 in `gfx.js`, 1 in `post.js`).

### Material / injection site counts in the 23 assigned files

| Metric | Count | Composition |
|---|---:|---|
| Explicit custom-material construction call sites | **124** | 83 `mat()` + 31 `shader()` + 7 post pass materials + 3 direct `new ShaderMaterial` |
| Implicit patched-material sites | **2** | billboard depth material (one per billboard `mat()`), halo sprite material via `fadeNear` (per `halo()`) |
| **Total injection/material sites** | **126** | 124 explicit + 2 implicit |
| Raw `ShaderMaterial` instances at code level | **41** | 31 `shader()` + 7 post passes + 3 direct |
| Lit-material (`onBeforeCompile`) instances at code level | **83** | all `mat()` call sites (runtime higher due to loops/factories) |
| Additional per-instance patched materials | unbounded statically | 1 depth material per billboard material; 1 sprite material per `halo()` call |

### Per-file counts

| File | `mat()` sites | `shader()` sites | direct `ShaderMaterial` | post pass materials | explicit sites total | Notes |
|---|---:|---:|---:|---:|---:|---|
| `gfx.js` | 0 (defines P1) | 0 (defines P4) | 0 | 0 | 0 | hosts P1–P4 |
| `post.js` | 0 | 0 | 0 (defines P5) | 7 | 7 | 7 post-processing materials |
| `lighting.js` | 0 | 0 | 0 | 0 | 0 | lights/fog only |
| `environment.js` | 1 | 2 | 0 | 0 | 3 | grass field, contact shadow, butterflies |
| `water.js` | 0 | 1 | 0 | 0 | 1 | valley lake surface; `Mirror` has no material |
| `scenery.js` | 6 | 7 | 0 | 0 | 13 | ground, islets, far islands, falls, updrafts, sky, clouds, cloud floor, motes, beam |
| `lush.js` | 1 | 0 | 0 | 0 | 1 | underside rock material |
| `quality.js` | 0 | 0 | 0 | 0 | 0 | profile data only |
| `main.js` | 1 | 2 | 0 | 0 | 3 | orbs + sparks; crystal material |
| `valley-view.js` | 3 | 3 | 0 | 0 | 6 | brook, falls, mountains; stone/glyph/reed materials |
| `ford-view.js` | 5 | 0 | 0 | 0 | 5 | stream water + stones + reeds + cliff + ground |
| `night-view.js` | 2 | 0 | 2 | 0 | 4 | `lit()` factory + ground; mist band + aurora |
| `lake-view.js` | 11 | 4 | 0 | 0 | 15 | `mirrorMat()` + real materials; sky/water/ring/disc |
| `village-view.js` | 13 | 2 | 0 | 0 | 15 | many fragment-hooked materials; light pools + halo points |
| `isles-view.js` | 5 | 5 | 0 | 0 | 10 | sky/sea/veil/drafts/ribbons |
| `forest-view.js` | 3 | 0 | 0 | 0 | 3 | organ, bark, stump-ring materials |
| `heart-view.js` | 0 | 0 | 0 | 0 | 0 | uses built-in `MeshStandardMaterial`; imports `sky()` |
| `bunny.js` | 10 | 0 | 0 | 0 | 10 | hero fur/cape/eyes + puffs/spark |
| `gate.js` | 1 | 1 | 0 | 0 | 2 | arch + veil |
| `nature.js` | 17 | 1 | 0 | 0 | 18 | trees/leaves/flowers/rocks/mushrooms/houses + tree lights |
| `toys-view.js` | 4 | 3 | 0 | 0 | 7 | dandelion heads/seeds/puddles |
| `debug-menu.js` | 0 | 0 | 1 | 0 | 1 | debug-only grid floor |
| `loader.js` | 0 | 0 | 0 | 0 | 0 | shader pre-warm only |
| **Total** | **83** | **31** | **3** | **7** | **124** | plus 2 implicit sites |

---

## 2. Injection primitives in detail

### P1 — `mat(opt)` (`web/js/gfx.js:95-123`)

* **Creation:** `new THREE.MeshStandardMaterial({...base, roughness, metalness:0})` when `opt.std`, else `new THREE.MeshLambertMaterial(base)` (`gfx.js:96-97`). Sets `USE_UV` define for `opt.clothUV` (`gfx.js:98`).
* **Uniforms:** `Object.assign(s.uniforms, U, { uGlow: glow }, own)` (`gfx.js:101`), where `U` holds shared uniform objects (`gfx.js:23-29`) and `own = opt.uniforms ?? {}` (`gfx.js:99`). `glow` is a per-material `Color` object stored on `m.userData.glow` (`gfx.js:99`).
* **Vertex injection:** `patchVertex(s,opt)` (`gfx.js:63-93`) replaces `#include <common>` with `LIFE + VERT` and optional attributes (`aN`, `o`), replaces `#include <begin_vertex>` for field placement or grow scale, replaces `#include <project_vertex>` for billboard/wind/field/bend, and patches `<defaultnormal_vertex>` (`gfx.js:63-93`).
* **Fragment injection:** after `#include <common>` it adds `LIFE`, varyings/uniforms and helpers (`strata`, `triG`, `tri`) (`gfx.js:102-105`); after `<color_fragment>` applies field colour and `detail` (`gfx.js:106`); overrides `<normal_fragment_begin>` for billboard/flat/field (`gfx.js:107`); adds detail bump after `<normal_fragment_maps>` (`gfx.js:108`); after `<opaque_fragment>` adds SSS, rim, `opt.fragment`, alive/glow, memory desaturation and wave highlight (`gfx.js:109-117`). Optional `head[0]` declarations and `head[1]` early-main statements (`gfx.js:118`).
* **Caching:** `customProgramCacheKey` is a JSON array of `[LOOK.lite, opt.std, opt.detail, opt.wind, opt.grow, opt.billboard, opt.field, opt.hole, opt.alive, opt.rim, opt.bend, opt.flat, opt.sss, opt.shake, opt.clothUV, opt.fragment, opt.head, String(opt.vertex ?? '')]` (`gfx.js:120`). Materials themselves are **not pooled**; each call creates a material. Uniform objects from `U` are shared by reference. Program compilation is cached by Three per cache key.
* **Billboard side-effect:** every billboard material also gets a `MeshDepthMaterial` (`RGBADepthPacking`, optional `map`, `alphaTest:0.42`) patched via `patchVertex(s,opt,false)` and cached under `'leafdepth' + opt.grow + opt.shake + String(opt.vertex ?? '')` (`gfx.js:121`). It shares `U` but not `opt.uniforms`.
* **WebGL2-only:** base lit shaders use Three's standard chunks; no app-specific GLSL3 feature. The injected `LIFE`/`VERT` are GLSL1-style. With r170 all non-raw materials are emitted as `#version 300 es` (vendor: compatibility prefix `#define attribute in`, `#define varying out`, `#define texture2D texture`). See the WebGL2 table in §5.

### P2 — billboard depth material (`web/js/gfx.js:121`)

* `new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: opt.map, alphaTest: 0.42 })`.
* `onBeforeCompile`: `Object.assign(s.uniforms, U); patchVertex(s, opt, false);`.
* Cache key: `'leafdepth' + opt.grow + opt.shake + String(opt.vertex ?? '')`.
* Assigned to `m.userData.depth`; consumers set it as `customDepthMaterial` on leaf instanced meshes (`web/js/nature.js:53`). One material per billboard `mat()` call, shared by all instances/sectors using that material.
* Does not receive `opt.uniforms`, `opt.fragment`, `opt.head`, `opt.hole` or `opt.field`; the depth vertex path runs the billboard branch with grow/shake (it does not apply `opt.vertex`, `opt.field`, `opt.wind` or `opt.bend`).

### P3 — `fadeNear()` / halo sprites (`web/js/gfx.js:141-149`)

* `halo(color,size,opacity)` creates `SpriteMaterial({ map: haloTex, color, opacity, transparent, blending:AdditiveBlending, depthWrite:false, fog:false })`, then `fadeNear()` patches it (`gfx.js:149`).
* Vertex: declares `varying float vHD` after `<common>` and sets `vHD = -mvPosition.z` after `<fog_vertex>` (`gfx.js:143`).
* Fragment: declares `vHD`; after `<alphatest_fragment>` multiplies `diffuseColor.a` by `smoothstep(.8,3.,vHD)` (`gfx.js:144`).
* Cache key fixed at `'halo-near'` (`gfx.js:146`). One patched sprite material per `halo()` call; `HALOS` set tracks sprites for debug scaling (`gfx.js:31,149`).
* `haloTex` is a 128px canvas radial gradient marked `SRGBColorSpace` via `canvasTex` (`gfx.js:6,139`).

### P4 — `shader(o)` (`web/js/gfx.js:150`)

* `new THREE.ShaderMaterial({ transparent: true, depthWrite: false, ...o, uniforms: { ...U, ...o.uniforms } })`.
* Defaults: transparent, no depth write; **no `fog` set** (Three `ShaderMaterial.fog` default is `false`); caller may override.
* Every shader material receives **all shared `U` uniform objects** plus its own; own keys override. `U` includes `uTime`, `uDawn`, `uLow`, `uFlow`, `uPlayer`, `uCam`, `uSun`, `uDay`, `uSunC`, `uNoise`, `uGrad`, `uSplat`, `uHeight`, `uTint`, `uTrail`, `uRest[4]`, `uShake[6]`, `uSway`, `uSize`, `uWake`, `uPress`, `uRimK`, `uSky` (`gfx.js:23-29`).
* No `customProgramCacheKey`; program identity comes from shader source + defines + Three material parameters. No material pooling.
* Used 31 times in the assigned files; details in §3.

### P5 — post pass (`web/js/post.js:6`, `web/js/post.js:9-33`)

* `pass(f,u,defines)` builds a full-screen triangle `ShaderMaterial` with vertex shader `V` (`gl_Position = vec4(position.xy,0.,1.)`) and fragment `COMMON + f`; `depthTest:false`, `depthWrite:false` (`post.js:4-6`).
* All passes share one uniforms object `this.s` (`post.js:11`) plus per-material `defines`. Seven materials: `bright`, `blur`, `radial`, `radial2`, `ao`, `aoBlur`, `out` (`post.js:12-32`).
* `out.defines` is recomputed from `q.ao/q.rays/q.bloom` in `configure()` (`post.js:37`); `radial`/`radial2` have fixed defines (`post.js:14-15`).
* `COMMON` supplies depth linearisation `lin()`, view-position reconstruction `vp()`, interleaved gradient noise `ign()` (`post.js:5`).
* `out` ends with a manual sRGB OETF and ±0.5/255 dither (`post.js:32`); it does **not** include `<colorspace_fragment>` and no Three tone-mapping chunk. `grade` constructor parameter can override the colour-grade block for prototypes (`post.js:9,31`).

---

## 3. Every raw `ShaderMaterial` instance in scope (41)

All rows use `shader()` (and therefore shared `U`) unless marked otherwise. “Own uniforms” lists only additions/overrides beyond `U`. “CS” marks presence of `#include <colorspace_fragment>` (8 of the 41).

| # | File:line | Context / role | What the shader does | Own uniforms | Sharing / caching | WebGL2-only notes |
|---:|---|---|---|---|---|---|
| 1 | `post.js:12` | `Post` bright pass (`bright`) | 4-tap downsample, clamp to 4.0, bloom threshold (`bloomP`) + sky masked depth for shafts | shared `Post.s` | one material per `Post`; all passes share `s` | target A is 1/4-res **HalfFloat**; depth test from `tD` |
| 2 | `post.js:13` | separable blur (`blur`) | horizontal/vertical 9-tap gaussian-ish blur, ×0.72 | shared `s` (`dir`) | one material | target B/C HalfFloat |
| 3 | `post.js:14` | `radial` sun shafts | 12-step screen-space radial march toward projected sun; jittered (JIT=1) | shared `s`; defines `STEP .065, CH a, JIT 1.` | one material | target R HalfFloat |
| 4 | `post.js:15` | `radial2` | second radial blur of radial1; `CH:'r'`, `JIT:'0.'`, `STEP:.0075` | `clone()` of radial, `uniforms = s` | clone shares `s`; different defines | target R2 HalfFloat |
| 5 | `post.js:16` | depth AO (`ao`) | reconstruct view pos + normal from depth, 10 samples, 70 m cutoff, sky skip | shared `s` | one material | target O **UnsignedByte**, half-res; needs depth texture |
| 6 | `post.js:17` | AO blur (`aoBlur`) | 4×4 depth-aware bilateral blur using `lin()` | shared `s` (`nf`) | one material | target O2 UnsignedByte |
| 7 | `post.js:19` | final composite (`out`) | AO, sun scatter + ground mist, shafts, bloom, custom grade/shoulder, sRGB OETF + dither | shared `s` (`tB,tR,tA,uNoise,rayC,mist,...`) + defines `AO/RAYS/BLOOM` | one material; `defines` + `needsUpdate` reset every `configure()` | renders to canvas; manual OETF (no CS include) |
| 8 | `environment.js:40` | `contactShadow()` | radial contact-shadow quad; alpha from height | `a` | one per caller; shared `U` | uses `uv` only |
| 9 | `environment.js:48` | `Butterflies` | instanced wing flap via `gl_InstanceID`, wing fold, additive-ish alpha | none | one per `Butterflies` | **`gl_InstanceID` (GLSL ES 3.00)** + `instanceColor`/instanceMatrix; transparent:false, depthWrite:true |
| 10 | `water.js:23` | `createWater()` lake surface | mirror sample (projective `tM`), 8 ripples, foam, shallow/deep, sun glint, memory desaturation; CS | `rip,tM,M,on,lvl` | one per world | CS; samples HalfFloat mirror RT; not `fog`-integrated |
| 11 | `scenery.js:59` | `falls()` | waterfall sheet noise, alpha mask, dawn tint | none | one per `buildScenery` | CS absent |
| 12 | `scenery.js:64` | `updrafts()` | 2-layer scroll bands on cylinder, additive | `uOn,uH` | one per updraft (`W.UPDRAFTS.map`) — not shared | CS absent; additive/transparent defaults |
| 13 | `scenery.js:72` | `sky()` dome | procedural night/day/low sky, sun/moon/stars/clouds, `uSky`, CS; `gl_Position=p.xyww` | none | one per world | CS; renderOrder 5, no depth write |
| 14 | `scenery.js:91` | `sky()` cloud puffs | instanced puff billboard-ish cloud shading, time drift; CS | none | one material shared by both instanced cloud meshes (near/far) | CS |
| 15 | `scenery.js:94` | `sky()` cloud floor | flat disc at y=-43; day/night colour; CS | none | one | CS |
| 16 | `scenery.js:99` | `motes()` | GPU-wrapped dust/petals around player, `LIFE`; CS | none | one per world | CS; `Points`, `gl_PointCoord` |
| 17 | `scenery.js:106` | `createBeam()` | additive cylinder light shaft, fresnel-ish alpha | `uOn,uC,uPow` | one per beam (tree beam, orb beam in `main.js:69`) | custom blending `One/OneMinusSrcAlpha`; no CS |
| 18 | `gate.js:16` | `createGate()` veil | portal veil noise/alpha, `open` uniform | `open,col` | one per gate | no CS; additive-like alpha via normal blending |
| 19 | `lake-view.js:100` | lake own sky | fixed sunset gradient + noise clouds; `f` fog colour | `f` | one per world | no CS; sphere 320, renderOrder -10 |
| 20 | `lake-view.js:101` | lake water surface | simple noise normal/line/foam; no mirror; CS absent | `calm` | one | no reflection pass |
| 21 | `lake-view.js:110` | arch fill ring | additive ring drawn by `fill`; `step(a,fill)` | `fill` | one material shared by `ringTop` and `ringLow` | no CS |
| 22 | `lake-view.js:111` | arch fill disc | additive disc, `full` | `full` | one | no CS |
| 23 | `valley-view.js:20` | `brookMat()` | brook ribbon flowing noise, foam, life; CS | none | new material per call (buildLand stream) | CS |
| 24 | `valley-view.js:34` | `fallMat(soft)` | waterfall sheet; `soft` alters UV scale + alpha tail; CS | none | new material per call (2 valley falls + lush stream + cascades) | CS |
| 25 | `valley-view.js:104` | `mountains()` | horizon ring mountains, `uDay`/`uLow`, `hole` injection, CS | none | one per call | CS; `flip` scale via vertex |
| 26 | `village-view.js:59` | `buildVillage()` light pools | additive ground light pools indexed by per-instance `uL` array | `uL` | one | `uL` Float32Array; vertex shader discards (`gl_Position=vec4(2,...)`) when `k<.01` |
| 27 | `village-view.js:61` | village light halos | additive points, point size by `H` (target height) and size attr | `uL,map,H` | one | `onBeforeRender` reads current render-target height (`H`) — changes with post target |
| 28 | `isles-view.js:42` | isles sky | procedural day sky, sun disc, clouds | none | one | no CS |
| 29 | `isles-view.js:43` | isles sea | noise sea + haze; `HAZE` manual fog | none | one | no CS; depthWrite true |
| 30 | `isles-view.js:79` | arch veil | additive-ish veil; `open` | `open` | one | no CS |
| 31 | `isles-view.js:81` | updraft drafts | 2-layer wind streaks, player-relative front fade | `on,H` | one per updraft | no CS |
| 32 | `isles-view.js:83` | wind ribbons | flowing ribbon shader; `LEN` baked | `on` | one per ribbon | no CS |
| 33 | `main.js:66` | orbs (and crown) | additive halos, per-orb size, vertical bob | `uM` | one material; `crown` reuses `orbs.material` (`main.js:72`) | `Points`, `gl_PointCoord` |
| 34 | `main.js:77` | spark particles | additive point sprites, color+alpha attr, size | `uM` | one | `Points` |
| 35 | `nature.js:83` | great-tree lights | additive points, gentle sway, `uOn` | `uOn` | one | `Points` |
| 36 | `toys-view.js:22` | dandelion heads | camera-facing quads, `full` attr, distance fade, alpha texture | `map` | one | instanced; vertex uses `instanceMatrix` |
| 37 | `toys-view.js:25` | dandelion seed points | point sprites, alpha texture, rotation attr | `map` | one | `Points` |
| 38 | `toys-view.js:33` | puddles | 8 ripple rings, `uGrad` normals, fresnel, sun glint | `drops` | one | `polygonOffset` |
| 39 | `night-view.js:162` | night mist bands | 2 cylindrical additive mist bands, **direct `new T.ShaderMaterial`** | `c,k` (no `U`) | 2 materials (loop over `[53,66]`) | no CS; `fog:false`; transparent |
| 40 | `night-view.js:406` | night aurora | procedural aurora cylinder, **direct `new T.ShaderMaterial`** | `time,joy` (no `U`) | one | no CS; additive; `fog` default false |
| 41 | `debug-menu.js:196` | debug grid floor | world-space grid via `fwidth`; **direct `new T.ShaderMaterial`** | none | one (built lazily) | **`fwidth()` is WebGL2 core**; no CS; debug only |

Notes on the table:
* Rows 1–7 are created through **P5**; rows 8–38 are created through **P4** (31 sites); rows 39–41 are direct constructors.
* `fog`: `shader()` leaves `ShaderMaterial.fog` at its default `false`, and none of the 31 `shader()` calls sets `fog:true`; therefore water, sky, falls, beams, motes, etc. are not mixed by `scene.fog`. Fog/mist is either baked into the shader (manual colours, `HAZE`, `uDawn/uLow`) or added in the post `out` pass (`post.js:24`).
* `transparent`: P4 defaults to `true`; the sky dome, clouds, cloud floor and butterflies override it to `false`, while the lake water and motes keep the transparent default.
* WebGL2 renderer requirement: r170's `WebGLRenderer` throws `"THREE.WebGLRenderer: WebGL 1 is not supported since r163."` (verified string in vendored file). So every row above runs only on a WebGL2 context; explicit GLSL3-only features used are `gl_InstanceID` (rows 9; also in `bunny.js` fur vertex hooks P1) and `fwidth` (row 41). App code never sets `glslVersion` (grep: 0 hits in `web/js` and `tools` excluding `lab.js`).

---

## 4. `mat()` feature matrix (P1 option semantics)

Every `mat()` call gets the base injection (LIFE + VERT + shared U), so the feature options below are additions. Exact call sites and options are in Appendix A (83 rows).

| Option | GLSL effect | Where injects / evidence | Used by (assigned files) |
|---|---|---|---|
| base (always) | `lifeAt/growAt/waveAt` from `uRest[4]`; `gust`, `press`; varyings; colour desaturation outside memory, `uGlow`, wave highlight | `gfx.js:32-39,63-93,102-117` | all 83 sites |
| `std` | `MeshStandardMaterial` instead of `MeshLambertMaterial`; `rough` uniform; metalness fixed 0 | `gfx.js:97` | ground/rocks/stone/tree trunks/hero/mushroom caps/etc. |
| `detail` | triplanar noise relief/colour: `cliff`, `rock`, `bark`, `soft`, `cloth`, `ground`; per-detail normal perturbation within 70 m | `gfx.js:41-55,106,108` | ground, cliff, rock, bark, soft, cloth, house walls |
| `LOOK.lite` | swaps all `detail` bodies for one-layer `LITE` variants | `gfx.js:56-61,62,106`; toggled globally in `main.js:46` | low/mobile profile |
| `field`(+`hole`) | GPU grass placement around `uCam` using `uSplat/uHeight`, rotation, wind, `press`; scales by `growAt`; optional hole radius | `gfx.js:65-68,80-82` | `environment.js:35` (grass) |
| `billboard`(+`aN`) | camera-facing leaf cards; wind gust; player pass-through shrink; uses `aN` instanced normal; depth pass mirror | `gfx.js:76-80,91,121`; consumers `nature.js:53` | leaf clouds |
| `wind` | lateral gust sway + sinusoidal sway scaled by local height | `gfx.js:87` | reeds, ferns, flowers, hanging wisteria |
| `grow` | scales geometry by `mix(grow,1,growAt(org))` (growth wave) | `gfx.js:75` | plants, leaves, mushrooms, flowers |
| `bend` | `press()` bends geometry away from the player | `gfx.js:88` | grass, reeds, ferns, flowers |
| `sss` | adds `diffuseColor * uSunC * pow(...)` scattering term before output | `gfx.js:110` | grass, flowers, ferns, leaves, hero, cape, reeds |
| `rim` | additive fresnel rim `uSunC*.22 + (.1,.1,.16)` × `uRimK` | `gfx.js:112` | crystals, rocks, mushrooms, hero, cape, stone, etc. |
| `alive` | skips memory desaturation; uses additive `uGlow` | `gfx.js:114-116` vs `:117` | hero parts, crystals, night palette, village props |
| `glow` | per-material `uGlow` Color uniform | `gfx.js:99,114-117` | crystals, mushrooms, lamps, night ridges, etc. |
| `flat` | skips normal perturbation; uses `normalize(vNormal)` for normal | `gfx.js:107` | flowers, ferns, reeds, night `alive` |
| `clothUV` | adds `USE_UV`, sets `vGC = uv` | `gfx.js:92,98` | hero cape |
| `shake` | `tree`: `uSway` (tree hit); other: 6-slot `uShake[6]` bush springs | `gfx.js:78`; `environment.js:57` | leaf clouds, bushes |
| `head` | `head[0]` declarations before `void main()`, `head[1]` statements at start of main | `gfx.js:118` | fur, capes, ford water, far-island cliffs |
| `fragment` | string inserted after `<opaque_fragment>` (before alive/rim blocks) | `gfx.js:113` | ford water/reed/ground, bunny skin/cape, village glass/walls, etc. |
| `vertex` | function applied to the final vertex shader after `patchVertex` | `gfx.js:101` | `STEM` (`nature.js:98`), `FURV/FURV2/RIG/PUFFUR` (bunny), `mirrorMat` (lake), ford reed |
| `vc`, `side`, `map`, `transparent`, `color`, `rough`, `uniforms` | material parameters / own uniforms | `gfx.js:96-101` | various |

### Custom vertex hooks seen in scope

* `STEM` — stem darkening: adds `attribute float aStem` and recolours `vColor` (`web/js/nature.js:98`), used by `flowerMat` (`nature.js:97`).
* `FURV` / `FURV2` — shell-fur displacement using `gl_InstanceID`, `uLayers`; mask around eyes/muzzle; per-layer `vH` (`web/js/bunny.js:89-93`), used on the skinned fur (`bunny.js:115`).
* `PUFFUR` — same shell-fur scheme on rigged puffs (`web/js/bunny.js:197`; `rigVertex(1)` from `rig.js`).
* `mirrorMat` — for lake reflections: flips normal Y, wobbles X by height, discards above water (`web/js/lake-view.js:34`).
* Ford water/reeds — custom head/fragment/vertex hooks (`web/js/ford-view.js:69-92`, `154-165`).
* `WALL` / `NEAR` — village near-camera dither dissolve plus window `fragment` on mat-based materials (`web/js/village-view.js:27,50,54,65,68,78,81`).
* `hole` — string condition injected into sky/cloud/floor and mountains for lake water-visible views (`web/js/lake-view.js:69,83,84`; `scenery.js:71`).

### Custom fragment snippets

* `gfx.js`: `strata`, `triG`, `tri`, plus per-detail bodies (`gfx.js:41-55,103-105`); `LIFE` functions (`gfx.js:32-36`).
* `post.js`: `COMMON` (`lin`, `vp`, `ign`) and all pass bodies (`post.js:5,12-32`).
* Raw `shader()` bodies listed in Table §3.
* `#include <colorspace_fragment>` appears in exactly **8** of the 41 raw ShaderMaterials: `scenery.js:84` (sky), `:92` (clouds), `:94` (cloud floor), `:101` (motes), `water.js:35` (lake), `valley-view.js:28` (brook), `:38` (falls), `:108` (mountains). The other 33 do not include it; `post.js:32` encodes manually.
* No app shader uses `glslVersion` / `GLSL3` / `RawShaderMaterial` (grep: 0 in scope+all game JS excluding `lab.js`). r170 adds `#version 300 es` and GLSL1 compatibility defines for all non-raw materials.

### Post snippet specifics (`post.js`)

* `bright` (`post.js:12`): 4-tap average of `tC`, clamp each sample to 4.0, threshold `smoothstep(bloomP.x,bloomP.y,l)`, alpha = sky mask (`step(.99999, depth)`) × sun-distance factor. This is the only depth-aware part of the ray source.
* `blur` (`:13`): 9 taps (±4 pairs) separable.
* `radial` (`:14`): 12 samples toward `sun.xy`, `ign(gl_FragCoord)` jitter, exponential weight; no depth test. `radial2` (`:15`): clone with `STEP .0075`, `CH r`, `JIT 0`.
* `ao` (`:16`): reconstructs normal from depth finite differences, 10 samples, skips sky and >70 m. Output is scalar in R.
* `aoBlur` (`:17`): 4×4 depth-aware blur (`lin()`), bilateral-weight.
* `out` (`:19-32`): world-space ground mist (two noise octaves, height falloff, 14 m start, `uTime`), sun in-scatter, optional AO (`#ifdef AO`), shafts (`#ifdef RAYS`), bloom (`#ifdef BLOOM`), grade (custom shoulder above 0.55, saturation 1.07, cool/warm split), vignette, clamp, sRGB OETF, ±0.5/255 dither. `#ifdef` set in `configure()` (`post.js:37`).

---

## 5. Sharing, caching, and permutation facts

* **Shared uniforms.** `U` objects are shared by reference into every P1/P4 material (`gfx.js:101,150`). Updating `U.uTime/uDawn/uLow/uRest/uSun/uSunC/...` updates all materials without per-material upload code. `post.s` also aliases several `U` uniforms (`uSun`, `uTime`, `uNoise`, `uDawn`) (`post.js:11`).
* **Per-material uniforms.** `uGlow`/`glow` per `mat()` material (`gfx.js:99`); `opt.uniforms` own uniforms; `shader()` own uniforms; post `s` per Post.
* **Program cache keys.** P1 `customProgramCacheKey` covers the shader-affecting `opt` fields (`gfx.js:120`). `detail` strings, numeric `field`/`hole` values, and whole `fragment`/`head`/`vertex` function source strings are embedded in the key → many distinct programs. `fragment`, `head`, `vertex` are included by value (`JSON.stringify`/`String`), so two distinct functions with identical source share a key; same source but different closure variables (e.g. `WALL`/`NEAR` capture `a,b` already interpolated into the string) would share if sources equal.
* **Depth cache key.** `'leafdepth' + opt.grow + opt.shake + String(opt.vertex ?? '')` (`gfx.js:121`); map/alphaTest are part of Three's standard program parameters.
* **Materials reused explicitly:** `main.js:72` crown uses `orbs.material`; lake `ringM` used by two ring meshes (`lake-view.js:112`), `mm`/`real` reused across lake objects (`:78-114`); scenery cloud `cmat` used by two instanced meshes (`scenery.js:93`); `mat` billboard depth material reused via `m.userData.depth` (`nature.js:53`).
* **Not reused:** every other `mat()`/`shader()` call constructs a new material, even with identical options; Three still shares compiled programs via its cache.
* **Loader pre-warm:** `loader.js:26` builds a `kind()` string from material type/side/transparency/alphaTest/vertexColors/flatShading/map/normalMap/defines/`customProgramCacheKey()` and, for ShaderMaterial, full vertex+fragment source. `warm()` groups scene objects by material key plus instancing/vertex-colour/castShadow flags and renders each group in isolation, forcing program compilation in chunks (`loader.js:29-36`). It changes `o.layers.mask`, `frustumCulled`, and `gl.shadowMap.needsUpdate` temporarily and restores them.

### WebGL2-only / GPU-feature requirements in the shader layer

| Feature | Where | Evidence |
|---|---|---|
| WebGL2 context required by engine | whole renderer | vendored r170: `WebGL 1 is not supported since r163` |
| `gl_InstanceID` (GLSL ES 3.00) | butterfly vertex shader; fur shell vertex hooks | `environment.js:48`; `bunny.js:89-93,115,197` |
| `fwidth()` (WebGL2 core; WebGL1 extension) | debug grid | `debug-menu.js:199` |
| Half-float render targets | post targets A/B/C/R/R2/main, mirror RT | `post.js:35-36`; `water.js:8` (requires WebGL2 half-float colour-buffer support; no fallback in repo) |
| MSAA render target (`samples`) | post main | `post.js:36` (`samples: q.msaa`; 2/4 on medium/high) |
| Depth texture (`UnsignedIntType`) | post main | `post.js:36` (AO/rays rely on it) |
| GLSL ES 3.00 emission | all non-raw materials | r170 vendor adds `#version 300 es` + GLSL1 compat defines; app sets no `glslVersion` |

---

## 6. Risks / fragility specific to the shader layer (ranked)

1. **String-replace coupling to r170 shader chunks and generated markers.** `patchVertex` and fragment patches replace literal Three chunks (`#include <common>`, `<begin_vertex>`, `<project_vertex>`, `<defaultnormal_vertex>`, `<color_fragment>`, `<normal_fragment_begin>`, `<normal_fragment_maps>`, `<opaque_fragment>`) with `String.replace`, which silently no-ops if a chunk is absent/renamed (`gfx.js:64-118`). Call-site vertex hooks then target literal strings produced by those patches (`'vLW=lw.xyz;'` in `lake-view.js:34`; `'vWN=normalize('` in `lake-view.js:34`; `'lw=instanceMatrix*lw;'` in `ford-view.js:160-164`; `#include <begin_vertex>` retained in the non-field branch at `gfx.js:69` so `FURV`/`STEM`/`mirrorMat` replacements still find it). Any Three upgrade can break these hooks without a build/test failure.
2. **Dual colour-space conventions.** The final output is converted once, manually, by `post.js:32`; color textures are marked sRGB (`gfx.js:6`, `foliage.js:10`), while noise/splat/height/tint/trail DataTextures are left linear. But most raw custom shaders write hand-authored `vec3` constants (e.g. sky `scenery.js:76-82`, water `water.js:28-33`) that never pass through `Color`/ColorManagement. They therefore sit in a different convention from `THREE.Color`-derived values used by lit materials. This is consistent today only because the final OETF is applied to both; switching tone mapping/output-space or retuning lit materials can desynchronise custom surfaces.
3. **Inconsistent `colorspace_fragment` use (8 of 41).** Those 8 includes are effectively identity while rendering into linear HalfFloat targets, and `out` encodes manually. If any of these materials is ever rendered directly to the canvas, or if a target gets `SRGBColorSpace`, the 8 would get an extra conversion while the other 33 would not. Evidence: `post.js:32,36`; `water.js:35`; `scenery.js:84,92,94,101`; `valley-view.js:28,38,108`. No double transform exists in the current chain (targets are linear; final pass does not include `<colorspace_fragment>`).
4. **Billboard depth material omits many options.** `gfx.js:121` shares only `U` and runs `patchVertex(s,opt,false)`. It does not forward `opt.uniforms`, `opt.hole`, `opt.field`, or custom `fragment`/`head`. This is fine for current leaf cards, but making a billboard material depend on custom uniforms would silently diverge shadow/depth silhouettes from colour. `nature.js:53` is the only current consumer (`customDepthMaterial`).
5. **Large permutation surface.** `customProgramCacheKey` includes embedded numbers (`field`, `hole`) and entire `fragment`/`head`/`vertex` source strings (`gfx.js:120`), so each unique option combination or embedded constant is a separate program. `LOOK.lite` globally changes the key and `main.js:46` marks every mesh material `needsUpdate`. Validate program count/compile time, especially after a quality or Three upgrade.
6. **Shared `U` aliasing is global mutable state.** Every material reads the same `uTime/uRest/...` objects; intentional and efficient, but a shader that mutates a uniform value (or an own uniform that happens to share a U object) would affect the whole world. Current call sites pass new objects for own uniforms; no mutation of U from shader code is possible, only JS writes.
7. **`out` material is marked for recompilation on every `configure()`** (`post.js:37`), and `configure()` runs on every resize and every adaptive-resolution change (`main.js:45,46,361-365`; `map-shell.js:47`). `radial`/`radial2`/`bright` etc. are stable; only `out` needs recompiling when `AO/RAYS/BLOOM` change, but the code always sets `needsUpdate = true`.
8. **No GLSL3 declaration in app code.** All 41 materials rely on r170 emitting GLSL ES 3.00 for non-raw materials. Any move to `RawShaderMaterial`, WebGL1, or another renderer would require auditing `attribute`/`varying`/`texture2D` and `gl_InstanceID` usage.
9. **No shader-source tests.** No file under `tests/` mentions `shader`, `glsl` or `onBeforeCompile` (grep, 0 hits); shader compilation is only exercised at runtime (`loader.js` warm) and is device/GPU dependent. There are browser tests, but they do not assert shader source/compilation.

---

## Appendix A — all 83 `mat()` call sites (shader-affecting options)

Format: `line [options]`; multiple `mat()` calls on one line are marked `a`/`b`. Options are the shader-relevant keys passed to `mat()`; `std` means `MeshStandardMaterial`, otherwise `MeshLambertMaterial`. All sites also receive the base injection (§4).

| File | Call sites |
|---|---|
| `environment.js` | `35 [field, hole, sss, vc, side]` |
| `scenery.js` | `19 [std, detail, vc, rough]`; `40 [std, detail]`; `41 [std, detail]`; `48 [std, detail]`; `50 [std, detail, head, rough]`; `112 [std, detail]` |
| `lush.js` | `52 [std, detail]` |
| `main.js` | `67 [alive, rim, glow, vc, color]` |
| `valley-view.js` | `61 [std, detail, rough]`; `76 [std, detail, glow]`; `95 [wind, grow, sss, bend, flat, side]` |
| `ford-view.js` | `69 [std, alive, head, fragment, vc, rough, transparent, uniforms, color]`; `148 [std, detail, alive, rough]`; `154 [wind, alive, sss, bend, fragment, vertex]`; `183 [std, detail]`; `187 [std, detail, fragment, vc, rough]` |
| `night-view.js` | `83 [alive, vc]` (the `lit()` factory; called many times); `121 [std, detail, vc, rough]` |
| `lake-view.js` | `34 [alive, head, vertex]` (`mirrorMat()` factory); `78 [rim]`; `83a [std, detail, vc, rough]`; `83b [std, detail, head]`; `87 [wind, sss, flat, side]`; `92 [alive, rim, glow]`; `98 [std, detail, rim]`; `104 [alive]`; `105 [alive, glow]`; `106 [alive, rim, transparent]`; `114 [alive, rim, glow]` |
| `village-view.js` | `50 [alive, fragment, vc, color]`; `54 [rim, fragment]`; `65a [alive, fragment, vc, color]`; `65b [alive, vc, side, color]`; `75 [rim]`; `78 [rim, fragment]`; `79a [alive, glow, vc, color]`; `79b [alive]`; `82 [std, detail, sss, side, rough]`; `84a [alive, vc, color]`; `84b [alive, rim]`; `85a [alive]`; `85b [alive, glow]` |
| `isles-view.js` | `44 [alive, rim, glow]`; `47 [std, detail, vc, rough]`; `48 [std, detail, alive, sss, side, rough]`; `78 [std, detail, alive, rim]`; `84 [alive, glow, transparent, color]` |
| `forest-view.js` | `29 [std, detail]`; `30a [std, detail]`; `30b [alive, vc, color]` |
| `bunny.js` | `27 [std, detail, alive, rim, sss, clothUV, head, fragment, vc, side, rough, map, uniforms]`; `112 [std, alive, rim, sss, fragment, rough]`; `115 [std, alive, rim, sss, head, fragment, vertex, rough, uniforms]`; `118 [std, alive, vc]` (the `std()` factory; called many times); `121 [std, alive, vc, rough, map]`; `136a [std, detail, alive, rim, rough]`; `136b [std, alive, rough]`; `199 [rim, vertex, uniforms]`; `201 [rim, head, fragment, vertex, uniforms]`; `205 [alive, rim, glow, vertex, uniforms]` |
| `gate.js` | `15 [std, detail]` |
| `nature.js` | `53 [grow, billboard, sss, vc, map, shake]`; `61 [std, detail]`; `72 [wind, grow, sss, vc, side, map]`; `76 [std, detail]`; `97 [wind, sss, bend, flat, vertex, side]` (`flowerMat()` factory); `112 [wind, grow, sss, bend, flat, side]`; `116 [std, detail, rough]`; `120a [grow, rim, glow]`; `120b [grow]`; `126 [std, detail]`; `127 [std, detail, rim, glow, rough, color]`; `130a [std, detail, rough]`; `130b [glow]`; `135 [std, detail, rough]`; `139 [std, detail, alive, glow]`; `146a [grow, side]`; `146b [grow, sss, side]` |
| `toys-view.js` | `20a [alive, sss]`; `20b [alive]`; `29a [alive, rim, sss, side]`; `29b [alive, glow]` |

Count check: 1+6+1+1+3+5+2+11+13+5+3+10+1+17+4 = **83**.

> Appendix A is a static transcription of the options as written at each site; option values (numbers, strings, functions) are in the referenced source lines. Shorthand fields (e.g. `grow`, `shake`, `hole`) are included. `vc`, `side`, `rough`, `color`, `map`, `transparent`, `uniforms` are listed because they alter material parameters/uniforms even when they do not change GLSL text.
