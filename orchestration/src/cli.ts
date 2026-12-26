import { parseArgs } from 'node:util';
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { github } from './github.ts';
import { Store, reviewOnce } from './controller.ts';
import { runChecks, writeManifest, type Meta } from './evidence.ts';
import { redact, transition } from './policy.ts';
import type { Config, Provider } from './types.ts';

const ROOT = fileURLToPath(new URL('..', import.meta.url)), read = (p: string) => readFileSync(join(ROOT, p), 'utf8');
const HELP = `node orchestration/src/cli.ts <команда>
  doctor                              доступ до GitHub, ключі, що ще не задано
  models --provider openai|anthropic  моделі, доступні вашому ключу
  evidence --dir <тека> [--cwd <код>] перевірки + manifest.json (опис бере з <тека>/meta.json)
  review --pr N --dir <тека> [--live] один раунд рев'ю; без --live модель не викликається
  status|cancel|reset --pr N          стан циклу; reset знімає обірване рев'ю`;
const { values: o, positionals: [cmd] } = parseArgs({ allowPositionals: true, options: { pr: { type: 'string' }, dir: { type: 'string' }, cwd: { type: 'string' }, provider: { type: 'string' }, live: { type: 'boolean' }, criteria: { type: 'string' } } });
const config: Config = JSON.parse(read(existsSync(join(ROOT, 'config.json')) ? 'config.json' : 'config.example.json')), store = new Store(process.env.LUMI_STATE_DIR ?? join(ROOT, '.state'));
const provider = async (n: string): Promise<Provider> => { if (n === 'openai') return (await import('./adapters/openai.ts')).openai(); if (n === 'anthropic') return (await import('./adapters/anthropic.ts')).anthropic(); throw new Error(`Невідомий постачальник: ${n}`); };
const pr = (): number => { const n = Number(o.pr); if (!Number.isInteger(n) || n < 1) throw new Error('Потрібен --pr N'); return n; }, dir = (): string => { if (!o.dir) throw new Error('Потрібна --dir <тека>'); return resolve(o.dir); };
const none: Provider = { name: 'dry-run', listModels: async () => [], review: async () => { throw new Error('Пробний запуск не викликає модель'); } };

async function main(): Promise<number> {
  switch (cmd) {
    case 'doctor': {
      const rows: [string, string][] = []; try { await github(config.repo).pull(Number(o.pr ?? 1)); rows.push(['GitHub', 'читання PR працює']); } catch (e) { rows.push(['GitHub', (e as Error).message]); }
      for (const [n, k] of [['openai', 'OPENAI_API_KEY'], ['anthropic', 'ANTHROPIC_API_KEY']] as const) { if (!process.env[k]) { rows.push([n, `немає ${k}`]); continue; } try { rows.push([n, `доступ є, моделей: ${(await (await provider(n)).listModels()).length}`]); } catch (e) { rows.push([n, redact((e as Error).message)]); } }
      const c = config, gap = [c.reviewer.model ? '' : 'модель рецензента', c.reviewer.price_per_mtok.input && c.reviewer.price_per_mtok.output ? '' : 'ціна моделі', c.limits.max_cost_usd_per_run ? '' : 'межа на запуск', c.limits.max_cost_usd_per_pr ? '' : 'межа на PR'].filter(Boolean); rows.push(['config', gap.length ? `власник не задав: ${gap.join(', ')}` : 'заповнено'], ['режим', c.dry_run ? 'пробний (dry_run)' : 'живий']);
      for (const [a, b] of rows) console.log(`${a.padEnd(10)} ${b}`); return 0;
    }
    case 'models': console.log((await (await provider(o.provider ?? config.reviewer.provider)).listModels()).join('\n')); return 0;
    case 'evidence': {
      const cwd = resolve(o.cwd ?? join(ROOT, '..')), git = (...a: string[]) => execFileSync('git', a, { cwd, encoding: 'utf8' }).trim(); if (git('status', '--porcelain')) throw new Error('У робочій теці є незбережені зміни: докази мають стосуватися коміту');
      const meta: Meta = JSON.parse(readFileSync(join(dir(), 'meta.json'), 'utf8')), m = writeManifest(dir(), git('rev-parse', 'HEAD'), meta, await runChecks(config.evidence_commands, cwd, config.limits.timeout_seconds * 1000));
      for (const c of m.checks) console.log(c.exit_code ? 'FAIL' : 'ok  ', c.id, `${c.seconds} с`); console.log(`${m.files.length} файлів, коміт ${m.sha}`); return m.checks.some((c) => c.exit_code) ? 1 : 0;
    }
    case 'review': {
      const live = !!o.live; if (live && config.dry_run) throw new Error('У config.json стоїть dry_run: true. Живий запуск вмикає власник.');
      const r = await reviewOnce(pr(), dir(), { config, store, github: github(config.repo), provider: live ? await provider(config.reviewer.provider) : none, criteria: readFileSync(resolve(o.criteria ?? join(ROOT, '../docs/ACCEPTANCE_CRITERIA.md')), 'utf8'), reviewerPrompt: read('prompts/reviewer.md') }, live);
      console.log(JSON.stringify(r, null, 1)); return live && r.verdict !== 'PASS' ? 1 : 0;
    }
    case 'status': console.log(JSON.stringify(store.load(pr()), null, 1)); return 0;
    case 'cancel': case 'reset': { const s = store.load(pr()); s.state = cmd === 'cancel' ? transition(s.state, 'CANCELLED') : 'PLANNED'; s.log.push({ at: new Date().toISOString(), state: s.state, sha: null, note: `${cmd} вручну` }); store.save(s); console.log(s.state); return 0; }
    default: console.log(HELP); return cmd ? 1 : 0;
  }
}
main().then((c) => { process.exitCode = c; }, (e) => { console.error(redact(String((e as Error).message))); process.exitCode = 1; });
