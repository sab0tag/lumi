---
name: webgpu-tsl
description: Optional backend compatibility and shader nodes
---
# Mission
Optional backend compatibility and shader nodes. Read the relevant technical design and QA sections. Inspect existing implementation and actual tool availability first.
## Inputs
Commit SHA, baseline evidence, subsystem owner, art bible, device budget.
## Procedure
Identify evidence and root cause; define falsifiable hypothesis; prototype behind flag; compare baseline; test and document rollback. Coordinate interfaces with principal architect.
## Outputs
ADR, scoped patch, tests, before/after captures or measurements, remaining risks.
## Acceptance
Preserve gameplay and WebGL2 compatibility; meet agreed subsystem budget; no unverified dependencies or fabricated test results. Independent QA approval required.
