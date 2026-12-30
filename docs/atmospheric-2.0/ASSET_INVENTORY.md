# LUMI runtime asset inventory

**Repository:** `/Users/christinapetrenko/Documents/lumi`
**Branch / commit:** `feat/atmospheric-2-audit` at `906f22e36c6f94b92e14e16f6f27f475dcf23d11` (same commit as `origin/main`)
**Audit date:** 2026-12-30
**Method:** read-only inspection; byte counts from the working tree; GLB JSON chunks parsed directly; MP3 metadata read with `ffprobe`; service-worker entries checked against SHA-256. No tests, browser runs, asset rebuilds, or file modifications in the repository were performed.

## 0. Headline findings

- `web/assets` has **73 files / 8,470,894 bytes**: 24 GLBs (4,416,864 B), 43 MP3s (3,303,058 B), 2 JPEGs (576,830 B), 3 PNGs (172,419 B), and 1 JSON file (1,723 B).
- The service worker caches **65 of 73 asset files / 7,762,614 bytes**. Eight prototype GLBs (708,280 B) are absent from its `INTEGRITY` table — by design: `tools/offline.js:7` skips `assets/proto-*` except the `oak`, `trees` and `cliff` families, so the skipped files are lab-only (`lab.html`) and not requested by the game.
- **All 43 voice MP3s are cached**; they total **3,303,058 B**, average about **6.33 s each**, total audio duration **272.32 s**. They are MP3, 44.1 kHz, mono, 96 kbps.
- **22 of 24 GLBs are gltfpack/Meshopt outputs.** The two `web/assets/factory/*.glb` files are uncompressed Blender exports outside the `assets-src → pack-assets` pipeline.
- **No KTX2/Basis assets and no raster textures exist in the GLBs.** Compression is geometry-only (Meshopt plus quantization), not texture compression.
- **Licensing/provenance gaps:** the two LumiFactory GLBs are byte-identical to LumiFactory outputs whose metadata still says `"review": "pending"` and `"license": "Unassigned, internal review only"`; the 43 ElevenLabs-generated voice files have no recorded consent/service-license artifact in the repository.
- `README.md:11` still says Three.js and fonts come from a CDN, but the runtime import map and stylesheet are local (`web/index.html:9`, `web/index.html:40`).

## 1. Totals and service-worker coverage

| Family | Files | Bytes | Cached by SW | Cached bytes | Notes |
|---|---:|---:|---:|---:|---|
| GLB v2 | 24 | 4,416,864 | 16 | 3,708,584 | 22 project-generated, 2 LumiFactory |
| MP3 | 43 | 3,303,058 | 43 | 3,303,058 | 44.1 kHz mono 96 kbps |
| JPEG | 2 | 576,830 | 2 | 576,830 | cover art |
| PNG | 3 | 172,419 | 3 | 172,419 | app icons |
| JSON | 1 | 1,723 | 1 | 1,723 | voice line map |
| **Total** | **73** | **8,470,894** | **65** | **7,762,614** | 8 files / 708,280 B not cached |

## 2. Non-MP3 runtime assets

Producer paths use repository-relative names. “SW” is whether the exact `assets/...` path is a key in `web/sw.js`’s `INTEGRITY` table (generated into that file by `tools/offline.js`).

| File in `web/assets/` | Type | Bytes | Source generator / producer | Format / compressed variant | SW |
|---|---|---:|---|---|---|
| beasts-lo.glb | GLB v2 | 158,476 | `tools/build-homes.js` → `assets-src/beasts.glb` → `tools/pack-assets.js` (LOD output) | Meshopt GLB, LOD (`-si 0.22`, `-se 0.03`); no textures | Yes |
| beasts.glb | GLB v2 | 596,508 | `tools/build-homes.js` → `assets-src/beasts.glb` → `tools/pack-assets.js` | Meshopt GLB + quantization; no textures | Yes |
| bunny.glb | GLB v2 | 100,024 | `tools/build-assets.js` → `assets-src/bunny.glb` → `tools/pack-assets.js` | Meshopt GLB; float positions (`-vpf`); no textures | Yes |
| cover-tall.jpg | JPEG | 270,917 | No tracked generator or source; provenance undocumented | Baseline JPEG, 941×1672 | Yes |
| cover-wide.jpg | JPEG | 305,913 | No tracked generator or source; provenance undocumented | Baseline JPEG, 1672×941 | Yes |
| factory/lotus.glb | GLB v2 | 179,860 | LumiFactory `generate.py` via Blender; exact copy of `LumiFactory/build/flower/flower.glb` | Uncompressed Blender GLB; 1 animation; no textures | Yes |
| factory/owl.glb | GLB v2 | 104,764 | LumiFactory `generate.py` via Blender; exact copy of `LumiFactory/build/owl/owl_LOD1.glb` | Uncompressed Blender GLB; static; no textures | Yes |
| homes-lo.glb | GLB v2 | 220,524 | `tools/build-homes.js` → `assets-src/homes.glb` → `tools/pack-assets.js` (LOD output) | Meshopt GLB, LOD; no textures | Yes |
| homes.glb | GLB v2 | 833,300 | `tools/build-homes.js` → `assets-src/homes.glb` → `tools/pack-assets.js` | Meshopt GLB + quantization; no textures | Yes |
| house.glb | GLB v2 | 166,652 | `tools/build-assets.js` → `assets-src/house.glb` → `tools/pack-assets.js` | Meshopt GLB + quantization; no textures | Yes |
| icons/180.png | PNG | 29,531 | `assets-src/icon.html` SVG, captured at 512 px and resized; no automated build script found | PNG RGB, 180×180 | Yes |
| icons/192.png | PNG | 32,154 | `assets-src/icon.html` SVG, captured at 512 px and resized; no automated build script found | PNG RGB, 192×192 | Yes |
| icons/512.png | PNG | 110,734 | `assets-src/icon.html` SVG, captured at 512 px; no automated build script found | PNG RGB, 512×512 | Yes |
| nature.glb | GLB v2 | 489,888 | `tools/build-assets.js` → `assets-src/nature.glb` → `tools/pack-assets.js` | Meshopt GLB + quantization; no textures | Yes |
| proto-cliff-lo.glb | GLB v2 | 57,660 | `tools/build-proto.js` → `assets-src/proto-cliff.glb` → `tools/pack-assets.js` (LOD output) | Meshopt GLB, LOD; no textures | Yes |
| proto-cliff.glb | GLB v2 | 231,544 | `tools/build-proto.js` → `assets-src/proto-cliff.glb` → `tools/pack-assets.js` | Meshopt GLB + quantization; no textures | Yes |
| proto-gear.glb | GLB v2 | 39,100 | `tools/build-proto.js` → `assets-src/proto-gear.glb` → `tools/pack-assets.js` | Meshopt GLB + quantization; no textures | No |
| proto-hero.glb | GLB v2 | 125,136 | `tools/build-proto.js` → `assets-src/proto-hero.glb` → `tools/pack-assets.js` | Meshopt GLB; float positions (`-vpf`); no textures | No |
| proto-house-lo.glb | GLB v2 | 63,452 | `tools/build-proto.js` → `assets-src/proto-house.glb` → `tools/pack-assets.js` (LOD output) | Meshopt GLB, LOD; no textures | No |
| proto-house.glb | GLB v2 | 234,716 | `tools/build-proto.js` → `assets-src/proto-house.glb` → `tools/pack-assets.js` | Meshopt GLB + quantization; no textures | No |
| proto-island-lo.glb | GLB v2 | 24,924 | `tools/build-proto.js` → `assets-src/proto-island.glb` → `tools/pack-assets.js` (LOD output) | Meshopt GLB, LOD; no textures | No |
| proto-island.glb | GLB v2 | 95,464 | `tools/build-proto.js` → `assets-src/proto-island.glb` → `tools/pack-assets.js` | Meshopt GLB + quantization; no textures | No |
| proto-oak-lo.glb | GLB v2 | 23,096 | `tools/build-proto.js` → `assets-src/proto-oak.glb` → `tools/pack-assets.js` (LOD output) | Meshopt GLB, LOD; no textures | Yes |
| proto-oak.glb | GLB v2 | 88,300 | `tools/build-proto.js` → `assets-src/proto-oak.glb` → `tools/pack-assets.js` | Meshopt GLB + quantization; no textures | Yes |
| proto-rocks-lo.glb | GLB v2 | 28,692 | `tools/build-proto.js` → `assets-src/proto-rocks.glb` → `tools/pack-assets.js` (LOD output) | Meshopt GLB, LOD; no textures | No |
| proto-rocks.glb | GLB v2 | 96,796 | `tools/build-proto.js` → `assets-src/proto-rocks.glb` → `tools/pack-assets.js` | Meshopt GLB + quantization; no textures | No |
| proto-trees-lo.glb | GLB v2 | 38,180 | `tools/build-proto.js` → `assets-src/proto-trees.glb` → `tools/pack-assets.js` (LOD output) | Meshopt GLB, LOD; no textures | Yes |
| proto-trees.glb | GLB v2 | 146,512 | `tools/build-proto.js` → `assets-src/proto-trees.glb` → `tools/pack-assets.js` | Meshopt GLB + quantization; no textures | Yes |
| tree.glb | GLB v2 | 273,296 | `tools/build-assets.js` → `assets-src/tree.glb` → `tools/pack-assets.js` | Meshopt GLB + quantization; no textures | Yes |
| voice/lines.json | JSON | 1,723 | `tools/voice-script.js --collect` | JSON map of 43 voice IDs to `assets/voice/<id>.mp3` paths | Yes |

### Generator evidence

- `tools/build-assets.js:96-99` writes `assets-src/{bunny,tree,house,nature}.glb`.
- `tools/build-homes.js:110` writes `assets-src/{homes,beasts}.glb`.
- `tools/build-proto.js:98` writes `assets-src/proto-<job>.glb` for `oak`, `trees`, `rocks`, `cliff`, `island`, `house`, `gear`, `hero`.
- `tools/pack-assets.js:15-16` reads `assets-src/*.glb` and defines the LOD set; `:27-32` invokes `gltfpack` and writes runtime GLBs; `:30-31` defines the flags. LOD list: `homes`, `beasts`, `proto-cliff`, `proto-island`, `proto-house`, `proto-oak`, `proto-trees`, `proto-rocks`.
- `tools/pack-assets.js:1-2` states the two-step flow; `:34-42` loads outputs with `GLTFLoader` plus `MeshoptDecoder`.
- `assets-src/icon.html:1` documents “512×512 page screenshot, then shrink to 192 and 180.” No script performing the capture/resize is tracked.
- `tools/build-heights.js:19` writes `web/js/slice-heights.js`, not a file under `web/assets`.
- Factory GLBs are not read from `assets-src`; `tools/pack-assets.js:15` only scans that directory, so the normal pack/check commands do not rebuild or verify these two files.

## 3. Voice MP3s

All rows below are `web/assets/voice/<file>`, MP3, **44.1 kHz / mono / 96 kbps**, generated by `tools/voice-make.js` using the ElevenLabs API. `ffprobe` reported only an `encoder` tag (sample: `Lavf62.12.101`); no license/consent tag was present. The generator requests `mp3_44100_128` (`tools/voice-make.js:18`); `--level` re-encodes to mono 96 kbps (`tools/voice-make.js:41-45`).

| File | Bytes | Duration (s) | Source generator | SW |
|---|---:|---:|---|---|
| 00vm0cv.mp3 | 122,611 | 10.16 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 024mqpd.mp3 | 48,946 | 4.00 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 0665g6v.mp3 | 136,090 | 11.28 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 06dhpla.mp3 | 55,529 | 4.56 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 073doft.mp3 | 77,471 | 6.40 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 07cnr30.mp3 | 138,911 | 11.52 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 0bhde18.mp3 | 125,746 | 10.40 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 0fusjbo.mp3 | 58,350 | 4.80 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 0gdlnb7.mp3 | 121,671 | 10.08 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 0gqsar3.mp3 | 83,427 | 6.88 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 0h9pypm.mp3 | 63,365 | 5.20 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 0hx1zmb.mp3 | 39,228 | 3.20 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 0i86wtr.mp3 | 45,811 | 3.76 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 0it6nkx.mp3 | 89,070 | 7.36 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 0iuhput.mp3 | 46,751 | 3.84 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 0kqhmcw.mp3 | 69,008 | 5.68 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 0m6d5sn.mp3 | 128,567 | 10.64 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 0maly5y.mp3 | 96,907 | 8.00 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 0ne39cm.mp3 | 79,666 | 6.56 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 0p09a7b.mp3 | 90,951 | 7.52 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 0pzjgxn.mp3 | 128,567 | 10.64 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 0uvalxt.mp3 | 37,347 | 3.04 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 0v2w2hb.mp3 | 124,805 | 10.32 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 0v2w3ys.mp3 | 65,246 | 5.36 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 0wkhtgn.mp3 | 49,886 | 4.08 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 0y0ghe2.mp3 | 41,109 | 3.36 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 0yodwub.mp3 | 103,489 | 8.56 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 0z5y9d8.mp3 | 39,228 | 3.20 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 14ulaga.mp3 | 129,507 | 10.72 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 17e2y3h.mp3 | 46,751 | 3.84 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 1dz8bwf.mp3 | 44,871 | 3.68 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 1ggwion.mp3 | 66,187 | 5.44 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 1idbrx2.mp3 | 52,707 | 4.32 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 1ii2u94.mp3 | 55,529 | 4.56 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 1irdj5z.mp3 | 32,645 | 2.64 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 1j9dhle.mp3 | 45,811 | 3.76 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 1lfe0x3.mp3 | 108,191 | 8.96 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 1ned9kj.mp3 | 72,769 | 6.00 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 1obsk78.mp3 | 40,169 | 3.28 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 1st2pj5.mp3 | 96,907 | 8.00 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 1t6u8r2.mp3 | 39,228 | 3.20 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 1w9hr2i.mp3 | 49,886 | 4.08 | `tools/voice-make.js` (ElevenLabs) | Yes |
| 1yvbvec.mp3 | 114,147 | 9.44 | `tools/voice-make.js` (ElevenLabs) | Yes |
| **Total** | **3,303,058** | **272.32** | **43 files** | **43/43** |

`web/assets/voice/lines.json` contains exactly the 43 MP3 IDs, and all 43 paths exist. `tools/voice-make.js:59` writes each MP3 under `web/assets/voice/`; `tools/voice-script.js:25` writes `lines.json` from files present on disk. The total size including `lines.json` is **3,304,781 B / 44 files**.

## 4. Vendored code and fonts (outside `web/assets`)

These files are included in the service worker and are part of the shipped runtime, but are not counted in the 73-file `web/assets` total above.

| Group | Files | Bytes | Version | License / evidence | Notes |
|---|---:|---:|---|---|---|
| Three.js vendor | 5 | 859,620 | 0.170.0 | MIT; `web/vendor/three/LICENSE:1-21` | Core + `GLTFLoader`, `BufferGeometryUtils`, `meshopt_decoder`, LICENSE |
| Fonts vendor | 8 | 114,520 | Not pinned in repo | SIL OFL 1.1; `web/vendor/fonts/OFL.txt:1-5` (Nunito) and `:96-98` (Philosopher) | 6 WOFF2 + `fonts.css` + `OFL.txt` |
| **Vendor total** | **13** | **974,140** | — | — | All 13 are service-worker entries |

- A SHA-256 comparison found `web/vendor/three/three.module.min.js`, `GLTFLoader.js`, `meshopt_decoder.module.js`, `BufferGeometryUtils.js`, and `LICENSE` to be **byte-identical** to the files installed from `three@0.170.0` (the four JS files match their `node_modules/three` counterparts; `LICENSE` also matches).
- The vendored core is the WebGL build; it is not the WebGPU/TSL build. `web/index.html:40` maps `three` to the local file and `three/addons/` to the local addons directory.
- `web/vendor/fonts/fonts.css:1-7` declares Nunito (weights 500–700, Cyrillic + Latin subsets) and Philosopher (400/700, Cyrillic + Latin). The bundled OFL file has both copyright notices.

## 5. Provenance and licensing

### 5.1 Project-generated procedural GLBs (22 files)

The 22 non-factory GLBs are generated by in-project JavaScript signed-distance-field code, then packed by `tools/pack-assets.js`. Sources are the JS generator files and the original GLBs in `assets-src/`. `README.md:73` explicitly describes the models as code-generated and replaceable by authored GLBs. No third-party model source or per-model license file was found.

- `tools/build-assets.js:96-99`: bunny, tree, house, nature.
- `tools/build-homes.js:110`: homes, beasts (and pack creates their `-lo` variants).
- `tools/build-proto.js:96-98`: proto-oak/trees/rocks/cliff/island/house/gear/hero (and pack creates LODs where listed).
- `tools/pack-assets.js:30-31`: gltfpack output and LOD flags.

### 5.2 LumiFactory GLBs (2 files) — unresolved distribution-rights evidence

`web/assets/factory/lotus.glb` and `web/assets/factory/owl.glb` are not generated by the root `tools/` scripts and are not in `assets-src`.

| Runtime file | Exact LumiFactory source | SHA-256 match | Runtime geometry |
|---|---|---|---|
| `web/assets/factory/lotus.glb` | `LumiFactory/build/flower/flower.glb` | `15884302f671de82c7b14300976c6d92921eadda8ad39e192f8af20df9865282` (both) | 179,860 B; 5,288 triangles; 1 animation |
| `web/assets/factory/owl.glb` | `LumiFactory/build/owl/owl_LOD1.glb` | `d548fd9f2055546822ee8e0fa937a1e24f3e6766c4f99f1b90a6abf0279e6e66` (both) | 104,764 B; 3,150 triangles; static (owl LOD1) |

Evidence of unresolved status:

- `LumiFactory/build/owl/meta.json:19-21` and `LumiFactory/build/flower/meta.json:19-21`: `"review": "pending"`, `"license": "Unassigned, internal review only"`, provenance `"LUMI user concept boards, original procedural geometry via generate.py"`.
- `LumiFactory/README.md:41`: approved folders should be copied to `approved/<id>/<version>`, and “Права на розповсюдження не назначалися” (“distribution rights were not assigned”).
- `LumiFactory/review.csv:1` has only the header row; `LumiFactory/approved/` is empty.
- `LumiFactory/README.md:7` records generation verified with **Blender 4.3.2**; the runtime files themselves report generator `Khronos glTF Blender I/O v4.3.47`.
- The game loads them at `web/js/factory.js:44` and uses the lotus animation via `AnimationMixer` at `web/js/factory.js:25`. Both files are in the service-worker cache (`web/sw.js:11-12`).

This is an **evidence gap/rights risk for external distribution**, not proof of prohibited use. The repository cannot currently demonstrate that these two files passed the LumiFactory review/licensing gate.

### 5.3 Voices (43 files)

- Provider/model: **ElevenLabs**, `eleven_v4`, language `uk`, requested output `mp3_44100_128` (`tools/voice-make.js:1`, `:15`, `:18`). MP3s are generated in `web/assets/voice/` (`tools/voice-make.js:59`).
- `docs/1.2/chapter-1.md:36` states all 43 lines were recorded in ElevenLabs and lists selected voices: Рося — Olga, Сплюша — Torri Miles, Клен — Anton, оповідач — Alena. `tools/voice-cast.json:1-6` maps the four roles to voice IDs.
- The script template includes the requirement: “written consent of the actor or a license from the service for commercial use in the game” (`docs/1.2/voice-script.md:16`, template in `tools/voice-script.js:26`). No recorded consent or service-license artifact for the 43 recordings was found in the repository.
- MP3 tags contain only an `encoder` field; no embedded license metadata was found.

### 5.4 Three.js and fonts

- Three.js is third-party, MIT, version 0.170.0, vendored with its LICENSE. The `package-lock.json:26-32` entry is also MIT.
- Fonts are third-party, SIL OFL 1.1; `OFL.txt` carries both Nunito (2014) and Philosopher (2011) copyright notices. No upstream font version or source package is pinned in the repository.
- Both groups are external dependencies, not original procedural LUMI art.

### 5.5 Covers, icons, and metadata

- `cover-tall.jpg` and `cover-wide.jpg`: baseline JPEG cover art. No producer script, source file, or licensing metadata was found; repository history has a commit describing conversion from PNG to JPEG for offline-cache size, but no provenance for the artwork itself. Treat provenance as **undocumented**.
- `web/assets/icons/*.png`: source is the in-project SVG in `assets-src/icon.html`; the HTML comment says screenshot at 512 then resize to 192/180. The capture/resize steps are not automated by a tracked script. No separate asset license file was found.
- `voice/lines.json`: generated metadata, not creative content.

### 5.6 Origin classification

| Family | Origin | Rights status visible in repo |
|---|---|---|
| 22 project GLBs | Original in-project procedural JS; packed via gltfpack | No third-party license file found; generated by project code |
| 2 LumiFactory GLBs | Original procedural geometry via LumiFactory/Blender, from LUMI concept boards | Review pending; license “Unassigned, internal review only”; distribution rights not assigned |
| 43 voice MP3s | External synthesis via ElevenLabs API; selected voices | No consent/service-license artifact found |
| Three.js vendor files | External third-party | MIT, LICENSE present |
| Fonts | External third-party | SIL OFL 1.1, both copyright notices present |
| Cover JPEGs | Unknown source | No provenance/license metadata found |
| App icons | In-project SVG source, manual rasterization | No separate license metadata found |

## 6. Compression status

- `tools/pack-assets.js:30-31` calls `gltfpack` with `-kn -km` and `-cc` (and `-vp 14` except `bunny.glb` and `proto-hero.glb`, which use `-vpf`). LOD outputs also use `-km`, `-kn`, `-si 0.22`, `-se 0.03`, `-vp 14`, `-cc`.
- Direct GLB parsing shows all 22 packed files declare `EXT_meshopt_compression` and `KHR_mesh_quantization`, report generator `gltfpack 1.3`, and contain **0 images / 0 textures**.
- Meshopt is geometry compression. It is not KTX2/Basis texture compression. `gltfpack` supports KTX2 options (`-tc`, `-tu`, etc., per installed CLI help), but `pack-assets.js` does not pass them. The vendored Three addons directory has `meshopt_decoder.module.js` but no KTX2 loader.
- **KTX2/Basis: absent.** No `.ktx2` files, no KTX2 loader, no texture references in any runtime GLB. `docs/1.2/phase-0-audit.md:62` already notes KTX2 would provide no current benefit because there are no raster textures; `docs/1.2/brief.md:133` lists KTX2/Basis as something to evaluate.
- The two factory GLBs are plain Blender GLBs: no `EXT_meshopt_compression`, no `KHR_mesh_quantization`, 0 images/textures. `lotus.glb` carries one animation; `owl.glb` is static. They bypass `pack-assets.js` because they are not in `assets-src` (`tools/pack-assets.js:15`). The owl shipped in the game is the 3,150-triangle LOD1, while LumiFactory’s primary owl metadata reports 5,056 triangles.
- `tools/build-homes.js:1` and `tools/build-proto.js:1` explicitly separate source generation from packing. `tools/pack-assets.js:1-2` and `:66-78` compare packed output against `assets-src` originals, so that verification does **not** cover the two factory GLBs.

## 7. Service-worker coverage details

- `web/sw.js:5-185` contains the `INTEGRITY` table; `web/sw.js:188` derives `FILES` from its keys. SHA-256 comparison of all 179 entries (assets, HTML, JS, vendor) against the working tree found **0 mismatches**.
- All 43 MP3s + `lines.json`, both cover JPEGs, all 3 icons, and both factory GLBs are in the cache.
- The eight asset files **not** in the service worker are:
  - `assets/proto-gear.glb`
  - `assets/proto-hero.glb`
  - `assets/proto-house.glb`, `assets/proto-house-lo.glb`
  - `assets/proto-island.glb`, `assets/proto-island-lo.glb`
  - `assets/proto-rocks.glb`, `assets/proto-rocks-lo.glb`
- These eight are still ordinary static files under `web/assets`; `web/sw.js` contains no entry for them. No selection rationale is documented in that file.

## 8. Documentation and process gaps

1. **Stale CDN statement:** `README.md:11` says Three.js and fonts load from a CDN. The actual import map and font stylesheet reference local `vendor/` paths (`web/index.html:9`, `web/index.html:40`), and the service worker caches all vendor files. `README.md:60` says the game has no npm dependencies; that is correct for npm runtime dependencies, but the game still requires the vendored Three.js files at runtime.
2. **LumiFactory files are outside the reproducible asset build/check:** no copy script exists under `tools/`; the runtime files match LumiFactory build outputs byte-for-byte, but the copy step is not scripted in the repository. Their metadata is pending/unassigned.
3. **Voice rights evidence missing:** the repository records that ElevenLabs was used but not a licence/consent artifact for the generated recordings.
4. **Cover provenance missing:** no tracked source or generator; only the runtime JPEGs.
5. **No asset-specific license file:** the only license files found under `web/` are `web/vendor/three/LICENSE` and `web/vendor/fonts/OFL.txt`.

This audit did not perform legal review and did not run `npm test`, the browser tests, or `npm run pack:check`.
