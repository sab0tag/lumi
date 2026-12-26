export type Severity = 'P0' | 'P1' | 'P2' | 'P3';
export type Verdict = 'PASS' | 'CHANGES_REQUESTED' | 'BLOCKED';
export interface Finding { id: string; severity: Severity; criterion: string; evidence: string; location: string; expected: string; actual: string; proposed_fix: string }
export interface Review { sha: string; verdict: Verdict; findings: Finding[]; missing_evidence: string[]; summary: string }

export type EvidenceKind = 'screenshots' | 'before_after' | 'references' | 'motion' | 'video' | 'performance' | 'other';
export interface EvidenceFile { path: string; kind: EvidenceKind; sha256: string; bytes: number; caption: string }
export interface Manifest {
  schema: 1; sha: string; created_at: string;
  environment: { device: string; gpu: string; browser: string; quality: string; viewport: string };
  checks: { id: string; command: string; exit_code: number; seconds: number; tail: string }[];
  files: EvidenceFile[]; preview_url: string | null; performance: string[]; missing: string[]; known_issues: string[];
}

export interface Config {
  repo: string; dry_run: boolean;
  reviewer: { provider: 'openai' | 'anthropic'; model: string | null; price_per_mtok: { input: number | null; output: number | null }; max_output_tokens: number };
  implementer: { provider: 'manual' };
  limits: { max_rounds: number; max_cost_usd_per_run: number | null; max_cost_usd_per_pr: number | null; timeout_seconds: number; max_diff_chars: number; max_images: number; max_image_bytes: number };
  allowed_paths: string[]; mandatory_evidence: string[];
  evidence_commands: { id: string; argv: string[] }[];
}

export interface ImageInput { name: string; mime: 'image/png' | 'image/jpeg'; base64: string }
export interface ReviewRequest { system: string; text: string; images: ImageInput[]; schema: Record<string, unknown>; maxOutputTokens: number; timeoutMs: number }
export interface ReviewResponse { json: unknown; model: string; inputTokens: number; outputTokens: number }
/** Один постачальник моделі. Контролер не знає, хто саме за ним стоїть. */
export interface Provider { readonly name: string; listModels(): Promise<string[]>; review(model: string, req: ReviewRequest): Promise<ReviewResponse> }

export type State = 'PLANNED' | 'IMPLEMENTING' | 'EVIDENCE_READY' | 'REVIEWING' | 'CHANGES_REQUESTED' | 'REVIEW_PASSED' | 'HUMAN_APPROVAL' | 'BLOCKED' | 'FAILED' | 'BUDGET_EXCEEDED' | 'CANCELLED';
export interface LogEntry { at: string; state: State; sha: string | null; note: string; model?: string; input_tokens?: number; output_tokens?: number; cost_usd?: number }
export interface PrState { pr: number; state: State; rounds: number; cost_usd: number; reviewed: Record<string, Verdict>; log: LogEntry[] }
