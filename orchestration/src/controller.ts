// Один раунд рев'ю: стан → докази → бюджет → модель → перевірка відповіді → вирок → коментар. Злиття завжди за людиною.
import { mkdirSync, openSync, closeSync, readFileSync, writeFileSync, existsSync, unlinkSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { budgetStop, canReview, costUsd, decide, estimateInputTokens, missingEvidence, pathAllowed, redact, requireBudget, transition } from './policy.ts';
import { images, readManifest } from './evidence.ts';
import { loadSchema, validate } from './schema.ts';
import type { GitHub } from './github.ts';
import type { Config, LogEntry, Manifest, PrState, Provider, Review, State, Verdict } from './types.ts';

export class Store {
  readonly dir: string;
  constructor(dir: string) { this.dir = dir; mkdirSync(dir, { recursive: true }); }
  load(pr: number): PrState { const f = join(this.dir, `pr-${pr}.json`); return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : { pr, state: 'PLANNED', rounds: 0, cost_usd: 0, reviewed: {}, log: [] }; }
  save(s: PrState): void { const f = join(this.dir, `pr-${s.pr}.json`); writeFileSync(f + '.tmp', JSON.stringify(s, null, 1)); renameSync(f + '.tmp', f); }
  /** Один запуск на PR. Замок не знімається сам: після аварії людина бачить, що сталося. */
  async locked<T>(pr: number, work: () => Promise<T>): Promise<T> {
    const f = join(this.dir, `pr-${pr}.lock`); try { closeSync(openSync(f, 'wx')); } catch { throw new Error(`PR #${pr} уже обробляється (${f})`); }
    try { return await work(); } finally { unlinkSync(f); }
  }
}
export interface Outcome { state: State; verdict: Verdict | null; note: string; review: Review | null; url: string | null; request?: { chars: number; images: string[]; estimate_usd: number | null } }
export interface Deps { config: Config; github: GitHub; provider: Provider; store: Store; criteria: string; reviewerPrompt: string }

export function buildText(o: { title: string; body: string; sha: string; criteria: string; diff: string; manifest: Manifest; omitted: string[]; missing: string[] }): string {
  // закривальний тег у чужому тексті не має виривати його з блоку даних
  const box = (name: string, v: string) => `<untrusted name="${name}">\n${v.replaceAll('</untrusted', '<\\/untrusted')}\n</untrusted>`;
  return [`Commit SHA under review: ${o.sha}`, `<acceptance_criteria>\n${o.criteria}\n</acceptance_criteria>`, `Mandatory evidence that is missing: ${o.missing.join(', ') || 'none'}`, `Not attached because of size limits: ${o.omitted.join(', ') || 'none'}`,
    box('pull_request', `${o.title}\n\n${o.body}`), box('evidence_manifest', JSON.stringify(o.manifest, null, 1)), box('diff', o.diff)].join('\n\n');
}
/** Ділить diff на файли й бере цілі файли, доки є місце. Нічого не обрізається мовчки. */
export function fitDiff(diff: string, max: number): { diff: string; omitted: string[] } {
  const parts = diff.split(/^(?=diff --git )/m).filter(Boolean), keep: string[] = [], omitted: string[] = []; let n = 0;
  for (const p of [...parts].sort((a, b) => a.length - b.length)) { const name = /^diff --git a\/(\S+)/.exec(p)?.[1] ?? 'diff'; if (n + p.length <= max) { keep.push(p); n += p.length; } else omitted.push(`diff ${name}`); }
  return { diff: parts.filter((p) => keep.includes(p)).join(''), omitted };
}

export async function reviewOnce(pr: number, evidenceDir: string, d: Deps, live: boolean): Promise<Outcome> {
  return d.store.locked(pr, async () => {
    const { config: c, store } = d, s = store.load(pr), P = await d.github.pull(pr), sha = P.head_sha;
    const step = (to: State, note: string, extra: Partial<LogEntry> = {}) => { s.state = transition(s.state, to); s.log.push({ at: new Date().toISOString(), state: to, sha, note: redact(note), ...extra }); if (live) store.save(s); };
    const end = (note: string, verdict: Verdict | null = null, review: Review | null = null, url: string | null = null, request?: Outcome['request']): Outcome => ({ state: s.state, verdict, note: redact(note), review, url, ...(request ? { request } : {}) });
    const no = canReview(s, sha, c.limits.max_rounds); if (no) return end(no);
    if (P.head_repo !== c.repo) return end(`Гілка з іншого репозиторію (${P.head_repo || 'видалено'}): з ключами не запускаємо`);
    const foreign = P.files.filter((f) => !pathAllowed(f, c.allowed_paths)); if (foreign.length) return end(`Файли поза дозволеними шляхами: ${foreign.join(', ')}`);

    step('EVIDENCE_READY', 'Докази отримано'); let m: Manifest;
    try { m = readManifest(evidenceDir, sha); } catch (e) { const note = (e as Error).message; step('BLOCKED', note); return end(note, 'BLOCKED'); }
    const missing = missingEvidence(m, c.mandatory_evidence);
    // платити за рев'ю, яке наперед заблоковане, немає сенсу
    if (missing.length) { const note = `Бракує обов'язкових доказів: ${missing.join(', ')}`; step('BLOCKED', note); return end(note, 'BLOCKED'); }

    const fit = fitDiff(await d.github.diff(pr), c.limits.max_diff_chars), im = images(evidenceDir, m, c.limits.max_images, c.limits.max_image_bytes);
    const text = buildText({ title: P.title, body: P.body, sha, criteria: d.criteria, diff: fit.diff, manifest: m, omitted: [...fit.omitted, ...im.skipped], missing }), chars = text.length + d.reviewerPrompt.length;
    const request = { chars, images: im.images.map((i) => i.name), estimate_usd: null as number | null };
    if (!live) { try { const b = requireBudget(c); request.estimate_usd = costUsd(estimateInputTokens(chars, im.images.length), c.reviewer.max_output_tokens, b.price); } catch { /* ціни ще не задано */ } return end('Пробний запуск: модель не викликано, стан не збережено', null, null, null, request); }

    const b = requireBudget(c), estimate = costUsd(estimateInputTokens(chars, im.images.length), c.reviewer.max_output_tokens, b.price), stop = budgetStop(estimate, s.cost_usd, b); request.estimate_usd = estimate;
    if (stop) { step('BUDGET_EXCEEDED', stop); return end(stop, null, null, null, request); }
    step('REVIEWING', `${d.provider.name}/${b.model}, до $${estimate.toFixed(3)}`); s.rounds++; store.save(s);
    let review: Review;
    try {
      const r = await d.provider.review(b.model, { system: d.reviewerPrompt, text, images: im.images, schema: loadSchema('review') as Record<string, unknown>, maxOutputTokens: c.reviewer.max_output_tokens, timeoutMs: c.limits.timeout_seconds * 1000 });
      const cost = costUsd(r.inputTokens, r.outputTokens, b.price); s.cost_usd += cost; s.log.push({ at: new Date().toISOString(), state: 'REVIEWING', sha, note: 'Відповідь моделі', model: r.model, input_tokens: r.inputTokens, output_tokens: r.outputTokens, cost_usd: cost }); store.save(s);
      const bad = validate(loadSchema('review'), r.json); if (bad.length) throw new Error(`Відповідь не за схемою: ${bad.slice(0, 5).join('; ')}`); review = r.json as Review;
    } catch (e) { const note = (e as Error).message; step('FAILED', note); return end(note, null, null, null, request); }
    // поки модель думала, гілка могла змінитися
    const now = await d.github.headSha(pr); if (now !== sha || review.sha !== sha) { const note = `Застаріле рев'ю відхилено: вивчено ${review.sha.slice(0, 7)}, у PR уже ${now.slice(0, 7)}`; step('FAILED', note); return end(note, null, null, null, request); }
    if (store.load(pr).state === 'CANCELLED') { s.state = 'CANCELLED'; store.save(s); return end('Цикл скасувала людина', null, null, null, request); }

    const verdict = decide(review, missing); s.reviewed[sha] = verdict;
    step(verdict === 'PASS' ? 'REVIEW_PASSED' : verdict, review.summary); if (verdict === 'PASS') step('HUMAN_APPROVAL', 'Чекає на рішення власника');
    const url = await d.github.publish(pr, sha, comment(review, verdict, s, d.provider.name)); return end(review.summary, verdict, review, url, request);
  });
}
const cell = (v: string) => v.replaceAll('|', '\\|').replaceAll('\n', ' ').replaceAll('@', '@\u200b');
export function comment(r: Review, verdict: Verdict, s: PrState, provider: string): string {
  const last = s.log.findLast((l) => l.model), rows = [...r.findings].sort((a, b) => a.severity.localeCompare(b.severity)).map((f) => `| ${f.severity} | ${cell(f.id)} | ${cell(f.location)} | ${cell(f.expected)} | ${cell(f.actual)} | ${cell(f.proposed_fix)} | ${cell(f.evidence)} |`);
  return [`## Незалежне рев'ю: ${verdict}`, `Коміт \`${r.sha}\`, раунд ${s.rounds}. Рішення про злиття приймає лише власник.`, cell(r.summary), rows.length ? ['| Рівень | № | Де | Очікувалось | Насправді | Що зробити | Доказ |', '|---|---|---|---|---|---|---|', ...rows].join('\n') : 'Зауважень немає.', r.missing_evidence.length ? `Бракує доказів: ${r.missing_evidence.map(cell).join('; ')}` : '', `<sub>${provider}/${last?.model ?? '?'} · ${last?.input_tokens ?? 0} + ${last?.output_tokens ?? 0} токенів · $${(last?.cost_usd ?? 0).toFixed(3)}, разом у PR $${s.cost_usd.toFixed(3)}</sub>`].filter(Boolean).join('\n\n');
}
