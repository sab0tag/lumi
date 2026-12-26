// Доступ до GitHub через gh. Дозволено лише перелічене нижче: читання PR і коментар із рев'ю. Злиття тут неможливе.
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { redact } from './policy.ts';
const run = promisify(execFile);

export interface PullRequest { number: number; title: string; body: string; head_sha: string; base: string; head_repo: string; files: string[] }
export interface GitHub {
  pull(pr: number): Promise<PullRequest>;
  headSha(pr: number): Promise<string>;
  diff(pr: number): Promise<string>;
  /** Один коментар на коміт: якщо такий уже є, він оновлюється. */
  publish(pr: number, sha: string, body: string): Promise<string>;
}
const ALLOWED: [string, RegExp][] = [
  ['GET', /^repos\/[\w.-]+\/[\w.-]+\/pulls\/\d+$/], ['GET', /^repos\/[\w.-]+\/[\w.-]+\/pulls\/\d+\/files\?per_page=100$/],
  ['GET', /^repos\/[\w.-]+\/[\w.-]+\/issues\/\d+\/comments\?per_page=100$/], ['GET', /^user$/],
  ['POST', /^repos\/[\w.-]+\/[\w.-]+\/issues\/\d+\/comments$/], ['PATCH', /^repos\/[\w.-]+\/[\w.-]+\/issues\/comments\/\d+$/],
];
export function assertAllowed(method: string, path: string): void {
  if (!ALLOWED.some(([m, re]) => m === method && re.test(path))) throw new Error(`Заборонено: ${method} ${path}`);
}
export type Exec = (args: string[]) => Promise<string>;
const gh: Exec = async (args) => { try { return (await run('gh', args, { maxBuffer: 64e6 })).stdout; } catch (e) { throw new Error(redact(String((e as { stderr?: string }).stderr || e)).trim()); } };
export const marker = (sha: string): string => `<!-- lumi-review:${sha} -->`;

export function github(repo: string, exec: Exec = gh): GitHub {
  const api = async (method: string, path: string, body?: string, extra: string[] = []): Promise<string> => { assertAllowed(method, path); return exec(['api', '-X', method, path, ...extra, ...(body === undefined ? [] : ['-f', `body=${body}`])]); };
  const base = `repos/${repo}`;
  const raw = async (pr: number) => JSON.parse(await api('GET', `${base}/pulls/${pr}`));
  return {
    async pull(pr) {
      const p = await raw(pr), files = (await api('GET', `${base}/pulls/${pr}/files?per_page=100`, undefined, ['--paginate', '--jq', '.[].filename'])).split('\n').filter(Boolean);
      return { number: p.number, title: p.title, body: p.body ?? '', head_sha: p.head.sha, base: p.base.ref, head_repo: p.head.repo?.full_name ?? '', files };
    },
    async headSha(pr) { return (await raw(pr)).head.sha; },
    diff: (pr) => api('GET', `${base}/pulls/${pr}`, undefined, ['-H', 'Accept: application/vnd.github.diff']),
    async publish(pr, sha, body) {
      // чужий коментар із таким самим маркером не чіпаємо: порівнюємо автора
      const me = process.env.GITHUB_ACTIONS ? 'github-actions[bot]' : JSON.parse(await api('GET', 'user')).login;
      const old = (await api('GET', `${base}/issues/${pr}/comments?per_page=100`, undefined, ['--paginate', '--jq', '.[] | {id, body, login: .user.login}'])).split('\n').filter(Boolean).map((l) => JSON.parse(l)).find((c) => c.login === me && c.body.includes(marker(sha)));
      const text = `${marker(sha)}\n${redact(body)}`;
      return JSON.parse(old ? await api('PATCH', `${base}/issues/comments/${old.id}`, text) : await api('POST', `${base}/issues/${pr}/comments`, text)).html_url;
    },
  };
}
