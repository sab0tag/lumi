// Правила, які модель не може обійти: бюджет, дозволені стани, вирок, заборона злиття.
import type { Config, Manifest, PrState, Review, State, Verdict } from './types.ts';

const NEXT: Record<State, State[]> = {
  PLANNED: ['IMPLEMENTING', 'EVIDENCE_READY'],
  IMPLEMENTING: ['EVIDENCE_READY', 'BLOCKED'],
  EVIDENCE_READY: ['REVIEWING', 'BLOCKED', 'BUDGET_EXCEEDED'],
  REVIEWING: ['CHANGES_REQUESTED', 'REVIEW_PASSED', 'BLOCKED', 'FAILED', 'BUDGET_EXCEEDED'],
  CHANGES_REQUESTED: ['IMPLEMENTING', 'EVIDENCE_READY'],
  REVIEW_PASSED: ['HUMAN_APPROVAL'],
  HUMAN_APPROVAL: ['EVIDENCE_READY'], // новий коміт після схвалення знову потребує рев'ю
  BLOCKED: ['EVIDENCE_READY'], FAILED: ['EVIDENCE_READY'], BUDGET_EXCEEDED: ['EVIDENCE_READY'], CANCELLED: [],
};
export function transition(from: State, to: State): State {
  if (to === 'CANCELLED') return to;
  if (!NEXT[from].includes(to)) throw new Error(`Заборонений перехід ${from} → ${to}`);
  return to;
}

export const costUsd = (input: number, output: number, p: { input: number; output: number }): number => (input * p.input + output * p.output) / 1e6;
export interface Price { input: number; output: number }
/** Без моделі, ціни та меж, які задав власник, платний виклик неможливий. */
export function requireBudget(c: Config): { model: string; price: Price; perRun: number; perPr: number } {
  const { model, price_per_mtok: p } = c.reviewer, { max_cost_usd_per_run: run, max_cost_usd_per_pr: pr } = c.limits, gaps: string[] = [];
  if (!model) gaps.push('reviewer.model');
  if (!(typeof p.input === 'number' && p.input > 0)) gaps.push('reviewer.price_per_mtok.input');
  if (!(typeof p.output === 'number' && p.output > 0)) gaps.push('reviewer.price_per_mtok.output');
  if (!(typeof run === 'number' && run > 0)) gaps.push('limits.max_cost_usd_per_run');
  if (!(typeof pr === 'number' && pr > 0)) gaps.push('limits.max_cost_usd_per_pr');
  if (gaps.length) throw new Error(`Власник ще не задав: ${gaps.join(', ')}`);
  return { model: model!, price: { input: p.input!, output: p.output! }, perRun: run!, perPr: pr! };
}
/** Верхня оцінка: 1 токен на 2 знаки (кирилиця й код щільніші за англійський текст) і 3000 токенів на зображення. */
export const estimateInputTokens = (chars: number, images: number): number => Math.ceil(chars / 2) + images * 3000;
export function budgetStop(estimate: number, spent: number, b: { perRun: number; perPr: number }): string | null {
  if (estimate > b.perRun) return `Оцінка $${estimate.toFixed(3)} більша за межу одного запуску $${b.perRun}`;
  if (spent + estimate > b.perPr) return `Витрачено $${spent.toFixed(3)}, з цим запуском буде більше за межу PR $${b.perPr}`;
  return null;
}

/** Чого бракує з обов'язкових доказів. */
export function missingEvidence(m: Manifest, mandatory: string[]): string[] {
  const has = (k: string): boolean => {
    if (k === 'tests') return m.checks.length > 0 && m.checks.every((c) => c.exit_code === 0);
    if (k === 'preview') return m.preview_url !== null;
    if (k === 'motion') return m.files.some((f) => f.kind === 'motion');
    return m.files.some((f) => f.kind === k);
  };
  return mandatory.filter((k) => !has(k));
}
/** Остаточний вирок рахує код: модель може лише погіршити його, але не послабити правила. */
export function decide(review: Review, missing: string[]): Verdict {
  if (missing.length || review.missing_evidence.length || review.verdict === 'BLOCKED') return 'BLOCKED';
  if (review.verdict === 'CHANGES_REQUESTED' || review.findings.some((f) => f.severity === 'P0' || f.severity === 'P1')) return 'CHANGES_REQUESTED';
  return 'PASS';
}
export function canReview(s: PrState, sha: string, maxRounds: number): string | null {
  if (s.state === 'CANCELLED') return 'Цикл скасувала людина';
  if (s.state === 'REVIEWING') return 'Рев\'ю вже триває або обірвалося; перевірте стан і виконайте reset';
  if (s.reviewed[sha]) return `Коміт ${sha.slice(0, 7)} уже має рев'ю: ${s.reviewed[sha]}`;
  if (s.rounds >= maxRounds) return `Вичерпано ${maxRounds} раунди: далі вирішує Ігор`;
  return null;
}

/** Проста маска шляхів: ** — будь-яка глибина, * — в межах однієї теки. */
export function pathAllowed(path: string, globs: string[]): boolean {
  if (path.startsWith('/') || path.split('/').includes('..')) return false;
  return globs.some((g) => new RegExp('^' + g.split('**').map((s) => s.split('*').map((q) => q.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*')).join('.*') + '$').test(path));
}
const SECRET = /\b(sk-[A-Za-z0-9_-]{12,}|gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|Bearer\s+[A-Za-z0-9._-]{16,})/g;
/** Прибирає ключі з усього, що йде в журнал або коментар. */
export function redact(text: string, env: NodeJS.ProcessEnv = process.env): string {
  let out = text;
  for (const [k, v] of Object.entries(env)) if (/(KEY|TOKEN|SECRET|PASSWORD)/i.test(k) && v && v.length >= 8) out = out.replaceAll(v, `[${k}]`);
  return out.replace(SECRET, '[прибрано]');
}
