# LUMI 1.2 — The Living Valley
Status: roadmap, not authorization to implement every phase simultaneously.

Preserve story, character identity, current Three.js stack and custom character controller. Target original premium stylized 3D: rounded organic forms, tactile materials, readable silhouettes, cinematic atmosphere, not photorealism. Current footage suggests repetitive trees, open terrain, uniform houses, visually busy grass and room for water improvements; motion quality and performance require interactive evidence.

Phase 0: audit code, baseline story regression, fixed camera captures, performance on named hardware/browser. Integrate gltfpack/meshoptimizer as independently verified build step; compare asset size and visible quality. No new physics engine without measured need.
Phase 1: one vertical slice only — Great Tree, path, pond, a few trees and one house. Produce 2–3 art variants, original assets, organic terrain, varied tree silhouettes and roots, layered grass with clear character visibility, natural shore transitions, water depth and reflections, soft contact shadows. Owner selects style before expansion.
Phase 2: character rig and animation: locomotion, jump, landing, swimming, flight, ears and cape, foot contact, idle. Test collisions, slopes, camera occlusion, input responsiveness, no foot sliding.
Phase 3: reactive environment: grass bends and recovers, flowers move, water ripples, butterflies react, surface-dependent sound and particles. Test interactions at varied frame rates.
Phase 4: expand approved art to valley, distinct houses and NPC routines, accessible islands and air currents; preserve routes and story.
Phase 5: Living World Engine with World State, Event Bus, World Director, Environment/NPC/Weather/Audio controllers, Interaction System and persistence. Deterministic state machines or behavior trees, no LLM in render/physics loop. Prototype world remembering acts of kindness; no punitive timers.
Phase 6: regression, save compatibility/migration, Chrome/Safari/mobile, performance and accessibility.

Quality gates: one PR per bounded phase, fixed before/after images, video, preview, test report, known limits, performance evidence. Low/Medium/High target 60 FPS on separately agreed device tiers; measure P95 frame time, CPU/GPU timing where available, draw calls, triangles, memory and loading. Device matrix and tolerances must be agreed before claiming pass. Do not scale art before owner approval. No automatic merge.

First implementation ticket after orchestration pilot: Phase 0 baseline plus proposal for Phase 1 vertical slice; no valley-wide changes.
