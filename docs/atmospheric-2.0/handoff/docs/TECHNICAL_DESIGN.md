# Technical Design Document
## 1. Mission
The world must feel alive even when the player does nothing. Make movement, flight, discovery and environmental response intrinsically satisfying. Maintain the recognizable rabbit, cloak, Resonance, narrative and existing maps. Target stylized organic geometry, not photorealism.

## 2. Mandatory discovery
Record commit SHA, lockfile, renderer/version, build commands, scene lifecycle, shader inventory, asset provenance, animation/input/audio architecture, tests and device compatibility. Launch existing build; capture fixed-camera screenshots, deterministic replay, CPU/GPU frame times where supported, draw calls, triangles, estimated texture memory, network payload and repeated scene-transition memory. Record evidence with file/function, root cause or hypothesis, remediation, visual benefit, cost, risk, rollback and acceptance. Produce CURRENT_STATE.md, RENDERING_AUDIT.md, SHADER_INVENTORY.md, ASSET_INVENTORY.md, PERFORMANCE_BASELINE.json, DEVICE_COMPATIBILITY.md, TECHNICAL_DEBT.md, DEPENDENCY_MATRIX.md and MIGRATION_PLAN.md. Never fabricate results.

## 3. Candidate stack (validate versions and licenses first)
| Domain | Candidates / responsibility |
|---|---|
| Rendering | Three.js, WebGL2 baseline, WebGPU/TSL experimental backend, GLSL/WGSL, pmndrs/postprocessing for WebGL, Spector.js, GPU timestamp queries when supported |
| Assets | Blender Python, Geometry Nodes, glTF Transform, Meshoptimizer, KTX2/Basis Universal, Material Maker, xatlas, Poly Haven, ambientCG |
| World | Rapier, three-mesh-bvh, simplex noise, Poisson disk sampling, Yuka, Recast Navigation only if needed, Web Workers/WASM |
| Motion | AnimationMixer, blend trees, GSAP for authored transitions, spring chains, Verlet/XPBD |
| Audio | Web Audio API, Howler.js, Tone.js, AudioWorklet, HRTF PannerNode, convolution reverb, optional BEATDSL adapter |
| QA/tools | Playwright, Vitest, Chrome DevTools, Safari Web Inspector, Tweakpane, Stats.js, GitHub Actions; Storybook only for relevant UI |

Official starting points: https://threejs.org/ ; https://github.com/mrdoob/three.js/wiki/Three.js-Shading-Language ; https://github.com/pmndrs/postprocessing ; https://www.blender.org/ ; https://gltf-transform.dev/ ; https://meshoptimizer.org/ ; https://rapier.rs/ ; https://github.com/gkjohnson/three-mesh-bvh ; https://tonejs.github.io/ ; https://howlerjs.com/ ; https://playwright.dev/ . Links are reference entry points, not verified current compatibility claims.

## 4. Architecture
Adapt to current code rather than impose folder names. Runtime owns lifecycle and frame scheduling; rendering backend owns render targets and materials; world owns terrain/weather/ecology; character owns controller/animation; interaction owns authoritative events; audio owns mixer; asset runtime owns loading/disposal. Shared WorldState contains time, wind, weather and player state. Typed event bus separates cosmetic events from authoritative progression. Studio is development-only. Fixed simulation timestep 1/60 s, bounded catch-up, interpolated rendering, pause/resume on visibility changes. Avoid allocations in hot loops. Dispose resources on scene exit; handle context loss and restoration. Use seeded randomness for reproducible tests. Keep multiplayer-ready event IDs and timestamps, not per-particle replication.

Proposed modules: core/{Runtime,GameLoop,EventBus,WorldState,ResourceManager}; rendering/{backends,materials,shaders,lighting,atmosphere,postprocessing,QualityManager}; world/{terrain,vegetation,water,weather,ecology,biomes}; character/{CharacterController,AnimationGraph,SecondaryMotion,FootIK,ClothSimulation}; interaction/{InteractionField,ResonanceSystem,EnvironmentalResponse}; audio/{AudioEngine,SpatialAudio,AdaptiveMusic,AcousticZones}; camera,input,narrative,assets,studio; tools/blender,asset-pipeline,profiling; tests,benchmarks,docs.

## 5. Rendering and shader contract
Linear-space lighting, correct sRGB decoding for color textures (data textures linear), HDR intermediates where supported, one output transform, ACES or calibrated filmic curve, PMREM IBL, directional key and hemisphere fill, contact shadows, optional cascaded shadow maps, slope bias, AO, selective bloom, LUT grading. Avoid double tone mapping. Fog must preserve silhouettes. Material variants share semantic parameters across backends, not necessarily identical shader code. Compile/prewarm variants; limit permutations. Vertex deformation must match shadow/depth passes and expand bounds. WebGPU must remain optional; verify WebGL2 independently. Do not assume WebGL postprocessing packages work with WebGPU.

Atmosphere: T(d)=exp(-sigma_t*d). Height density rho(y)=rho0*exp(-max(y-y0,0)*falloff). Henyey–Greenstein P(theta)=(1-g²)/(4*pi*(1+g²-2*g*cos(theta))^1.5). Low: height fog; medium: depth-aware shafts/local volumes; ultra: ray marching with temporal accumulation, disocclusion rejection and reduced resolution. No full-screen milk haze or aggressive motion blur.

## 6. Terrain and composition
fBm h(x,z)=h0+sum(a0*p^i*N(f0*l^i*x,f0*l^i*z)); domain warping, ridged noise, erosion approximation, spline paths/rivers, biome masks, slope blending, triplanar rocks, vertex colors, decals, chunk LOD and seam stitching. Author landmarks and routes manually. Foreground/midground/background, occlusion/reveal, verticality, curved paths, silhouette readability, negative space. Keep collision and navigation consistent with visual geometry. Avoid square boundaries, repeated primitives and random clutter.

## 7. Living vegetation
GPU instancing, spatial batching, frustum/distance culling, LOD, density D=B*S*M (biome, slope, moisture masks), Poisson sampling for larger plants. Wind W(p,t)=W0+sum(Ai*sin(ki·p+wi*t+phi_i)); shared wind across grass, cloth, trees, particles, water and audio. Interaction I=1-smoothstep(0,R,d); displacement=radialDirection*I*amplitude*vertexWeight. Guard zero distance. Root weight zero. Optional world-space interaction texture/clipmap with exponential recovery I(t+dt)=I(t)*exp(-dt/tau). Avoid physics bodies per blade. Grass bends and recovers; dandelions release seeds; ferns deform; flowers orient to Resonance; mushrooms compress; leaves shed particles; butterflies flee and return; fireflies flock. Use alpha test/dither where suitable; monitor overdraw and shadow cost.

## 8. Water
Gerstner phase theta=k·x-omega*t+phi; vertical y=sum(A*sin(theta)); horizontal displacement=sum(Q*A*khat*cos(theta)). Bound steepness to prevent foldover. Fresnel F=F0+(1-F0)*(1-cos(theta))^5; depth absorption, refraction approximation, flow maps, foam, caustics, wetness. Local ripple equation u_tt=c²*laplacian(u)-gamma*u_t; ping-pong textures or compute, stable timestep (2D explicit CFL c*dt/dx <= 1/sqrt(2) for equal grid spacing), bounded impulses and damping. Low profile uses analytic ripple decals. Steps, rain, landings and Resonance emit impulses. Avoid expensive reflection per water patch; profile shared or planar reflections.

## 9. Character and animation
Preserve silhouette. Fur cards/shells selectively, fabric weave normals, sheen, ear translucency approximation, baked AO, wetness and restrained emissive accents. Blend idle/walk/run/jump/glide/land; additive breathing, blink, head/ear tracking, foot IK and locking. Controller owns displacement unless explicitly designed for root motion. Secondary motion m*x''+c*x'+k*(x-x0)=F(t); damping ratio c/(2*sqrt(k*m)); fixed substeps, clamp displacement, reset on teleport. Low skeletal springs, medium Verlet, ultra PBD/XPBD if justified. Prevent cloth/body intersections, idle jitter and explosive resets.

## 10. Game feel
Initial tuning only: coyote time 100–150 ms, jump buffer 100–150 ms, acceleration 120–250 ms, deceleration 150–300 ms, landing squash 80–180 ms, camera smoothing 150–350 ms, deadzone 0.10–0.18. Capsule collider, slope limits, step offset, ground snap, air control, variable jump height, glide lift/drag, updrafts, collision sweeps as needed. Touch must allow simultaneous movement and jump/glide; handle pointercancel and lost capture. Camera: spring damping, collision avoidance, look-ahead, contextual framing, modest FOV, reduced-motion mode. No aggressive shake.

## 11. Resonance
Event contains id, origin, amplitude, frequency, propagationSpeed, maxRadius, emittedAt, sourceEntityId. R(d,t)=A*exp(-alpha*d)*exp(-(d-v*t)^2/(2*sigma²)); reject negative elapsed time and out-of-radius receivers. Receiver sensitivity, frequency response, threshold, cooldown; deduplicate event IDs. Flowers bloom, mushrooms glow, water ripples, grass bends, crystals emit notes, creatures approach, ancient structures activate narrative, other players cooperate. Gameplay activation must be deterministic and separate from VFX; spatial query rather than full scan per frame.

## 12. Ecology
Steering F=ws*separation+wa*alignment+wc*cohesion+wo*avoidance. Wander, seek, flee, arrival, curiosity, resting, day/night activity. Spatial grid, staggered updates, distant simulation LOD. Seeded event scheduler with cooldown and spatial relevance: gusts, firefly swarms, falling leaves, flowers, butterflies, dew, clouds, distant calls. Bound particles and voices.

## 13. Audio
Master buses: Music (drone/melody/harmony), Environment (wind/water/ecology), Character (footsteps/cloth/motion), Resonance, Narrative, UI. Acoustic zones specify IR, reverb mix, low-pass, occlusion, attenuation, scale, tempo and instruments. Running adds rhythm, flight opens harmony, idle relaxes, caves change acoustics, Resonance adds notes. Quantize musical transitions; enforce polyphony and gain staging; no clipping. Optional BEATDSL integration via biomeId, playerSpeed, altitude, resonanceIntensity, nearbyPlayers, weatherIntensity, emotionalPhase. Verify iOS user-gesture unlock, interruption, suspend/resume, background return; avoid multiple AudioContexts.

## 14. Studio
Development-only Material, Lighting, Atmosphere, Vegetation, Water, Animation, Audio, Performance, Camera and Visual QA labs. Live parameters, versioned JSON presets, schema validation, undo/redo, reset, fixed camera bookmarks, deterministic seed/time/weather, quality switching, debug views, shader errors, screenshots, before/after and performance recording. No production bundle leakage or arbitrary shader execution from untrusted input.

## 15. Asset factory
Art brief -> Blender Python/Geometry Nodes -> topology/UV/materials -> baking -> LOD -> glTF -> Meshopt/KTX2 -> validator -> visual preview -> registry. Record source/license/version, triangles, texture memory estimate, LODs, bounds, collider, biome tags and material slots. Verify normals, tangents, scale, pivots, alpha modes, color space, compression artifacts. Initial candidate counts: trees 8–12, bushes 6–8, grass 6–10, flowers 8–12, mushrooms 8–12, rocks 12–20, roots 8–12, creatures 4–6, props 15–25; reduce based on existing inventory. Prefer original reusable asset families over quantity.

## 16. Performance
| Metric | Low | Medium | Ultra |
|---|---:|---:|---:|
| FPS target | 30 | 60 | 60 |
| Frame budget ms | 33.3 | 16.7 | 16.7 |
| Visible triangles | 150k | 500k | 1.5M |
| Draw calls | 100 | 180 | 300 |
| Estimated texture memory | 128 MB | 256 MB | 512 MB |
| Shadow size | 512–1024 | 2048 | 2048–4096 |
| Render scale | .65–1 | .8–1 | 1 |
| Volume samples | off | 8–16 | 32–64 |
These are hypotheses, not benchmarks. Track p50/p95/p99 frame time, long tasks, GPU timing availability, resource counts, loading and thermal behavior. Adaptive quality uses rolling statistics, hysteresis and cooldown. Degrade volume samples, reflections, particles, shadows, vegetation distance, render scale, optional postFX. Never degrade input or simulation correctness. Use streaming, pooling, culling, LOD, prewarm, disposal and bounded caches. Test context loss and unsupported features.
