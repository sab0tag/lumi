# LUMI — joint orchestration implementation brief

## Goal
Build a provider-neutral, auditable review loop for Claude implementation and OpenAI independent review. GitHub is the source of truth. Chat subscriptions do not imply API access or API credits. Model IDs must be discovered and configured, not guessed. Start with a read-only reviewer and manual implementation trigger; automate only after the pilot passes.

## Proposed repository layout (merge with existing structure, do not overwrite)
```
AGENTS.md
CLAUDE.md
 docs/
   LUMI_1_2.md
   ORCHESTRATION.md
   ART_DIRECTION.md
   ARCHITECTURE.md
   PERFORMANCE_BUDGET.md
   ACCEPTANCE_CRITERIA.md
 references/
 .github/workflows/lumi-evidence.yml
 .github/workflows/lumi-review.yml
 orchestration/
   config.example.json
   prompts/implementer.md
   prompts/reviewer.md
   schemas/review.schema.json
   schemas/evidence.schema.json
   src/adapters/openai.ts
   src/adapters/anthropic.ts
   src/controller.ts
   src/policy.ts
   src/github.ts
   src/evidence.ts
   tests/
```
Choose TypeScript if compatible with existing repo; otherwise document the decision. Keep evidence as CI artifacts, not large binaries in git. Store durable review summaries in PR comments/checks. CLAUDE.md points to AGENTS.md and specifies implementation/evidence duties. Reviewer prompt requires independent assessment and severity-ranked findings. Config includes provider/model IDs, max rounds=3, max cost per run (owner must set), timeouts, allowed paths and dry-run default. No credentials in config.

## Phase A — discovery and setup
Audit repo, existing workflows, deployment, access, branch protection, test commands and package manager. Verify both providers' API availability with minimal calls. Configure repository secrets OPENAI_API_KEY and ANTHROPIC_API_KEY only if needed; never request keys in chat. Prefer least-privilege GitHub App or workflow token. Owner confirms spending limits. Document setup and exact model IDs. Do not claim ChatGPT chat session is automatically connected to API reviewer: it is a separate model invocation supplied with repository context.

## Phase B — evidence pipeline
For each PR head SHA run existing tests, build, Playwright deterministic camera checkpoints, movement/flight/water recordings and performance collection where supported. Publish artifact manifest with SHA, test commands/results, screenshots, video paths, preview URL, device/browser/quality, frame-time measurements and missing checks. Use fixed viewport, seed, time of day and camera for comparisons. Capture real GPU performance separately; headless CI FPS is not representative. No public secrets or personal data in artifacts.

## Phase C — review pipeline
Trigger manually or on trusted PR updates; never run untrusted fork code with secrets. Separate unprivileged build from privileged review; validate artifact provenance and size. Reviewer receives issue acceptance criteria, diff, relevant files, manifest and actual screenshot image inputs (not merely filenames). Video review uses sampled frames plus telemetry; mark motion claims unverified when evidence is insufficient. Return validated JSON: sha, verdict (PASS/CHANGES_REQUESTED/BLOCKED), findings [{id,severity,criterion,evidence,location,expected,actual,proposed_fix}], missing_evidence, summary. Publish one idempotent review per SHA; reject stale results. P0/P1 or missing mandatory evidence block approval. Human retains final merge decision.

## Phase D — implementation loop
Controller state: PLANNED -> IMPLEMENTING -> EVIDENCE_READY -> REVIEWING -> CHANGES_REQUESTED -> IMPLEMENTING, or REVIEW_PASSED -> HUMAN_APPROVAL. BLOCKED/FAILED/BUDGET_EXCEEDED stop. Claude receives structured findings and original scope, produces new commit on same branch and evidence. Start manually; optional API/Claude Code runner later in isolated workspace with restricted tools, no production credentials, no arbitrary shell from model output, no main writes. Use concurrency lock per PR, bounded retries, deduplication by SHA, max 3 review rounds and cost/time caps. Escalate repeated disagreement to Igor; no infinite agent loops. Log tokens, cost, model, SHA, decisions and timestamps. Human can cancel.

## Pilot acceptance
One small art change, one PR, baseline and after screenshots, deliberate defect caught by reviewer, corrected commit reviewed again. Demonstrate stale review rejection, missing evidence BLOCKED, budget stop, unauthorized merge denied, no secrets in logs. Existing game regression passes. Only then enable automatic review triggers; automatic implementation is separate approval. Deliver setup README, config example, test report and demo. No merge without owner.
