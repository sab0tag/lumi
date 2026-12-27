// Докази до коміту: збирання маніфесту й перевірка, що файли справді ті самі.
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { readFileSync, readdirSync, statSync, realpathSync, writeFileSync, existsSync } from 'node:fs';
import { join, relative, resolve, sep, extname } from 'node:path';
import { loadSchema, validate } from './schema.ts';
import { redact } from './policy.ts';
import type { Config, EvidenceFile, EvidenceKind, ImageInput, Manifest } from './types.ts';

const hash = (b: Buffer): string => createHash('sha256').update(b).digest('hex');
const KINDS: EvidenceKind[] = ['screenshots', 'before_after', 'references', 'motion', 'video', 'performance'];
/** Вид файла визначає перша тека: screenshots/, before_after/, references/, motion/, video/, performance/. */
export function listFiles(dir: string, captions: Record<string, string> = {}): EvidenceFile[] {
  return (readdirSync(dir, { recursive: true }) as string[]).filter((p) => statSync(join(dir, p)).isFile() && !['manifest.json', 'meta.json'].includes(p) && !p.split(sep).some((s) => s.startsWith('.'))).sort().map((p) => {
    const b = readFileSync(join(dir, p)), top = p.split(sep)[0] as EvidenceKind, path = p.split(sep).join('/');
    return { path, kind: KINDS.includes(top) ? top : 'other', sha256: hash(b), bytes: b.length, caption: captions[path] ?? '' };
  });
}
/** Команди беруться лише з конфігурації власника і запускаються без оболонки. */
export async function runChecks(list: Config['evidence_commands'], cwd: string, timeoutMs: number): Promise<Manifest['checks']> {
  return Promise.all(list.map(({ id, argv }) => new Promise<Manifest['checks'][number]>((ok) => {
    const t = Date.now(), [cmd, ...args] = argv; if (!cmd) throw new Error(`${id}: порожня команда`);
    execFile(cmd, args, { cwd, timeout: timeoutMs, maxBuffer: 16e6 }, (e, out, err) => ok({ id, command: argv.join(' '), exit_code: e ? (typeof e.code === 'number' ? e.code : 1) : 0, seconds: +((Date.now() - t) / 1000).toFixed(1), tail: redact(`${out}${err}`).slice(-1500) }));
  })));
}
export interface Meta { environment: Manifest['environment']; preview_url: string | null; performance: string[]; missing: string[]; known_issues: string[]; captions?: Record<string, string> }
export function writeManifest(dir: string, sha: string, meta: Meta, checks: Manifest['checks']): Manifest {
  const { captions, ...rest } = meta, m: Manifest = { schema: 1, sha, created_at: new Date().toISOString(), checks, files: listFiles(dir, captions), ...rest };
  const bad = validate(loadSchema('evidence'), m); if (bad.length) throw new Error(`Маніфест не відповідає схемі:\n${bad.join('\n')}`);
  writeFileSync(join(dir, 'manifest.json'), JSON.stringify(m, null, 1)); return m;
}
/** Читає маніфест і звіряє коміт, шляхи та контрольні суми. */
export function readManifest(dir: string, sha: string): Manifest {
  const file = join(dir, 'manifest.json'); if (!existsSync(file)) throw new Error('Немає manifest.json');
  const m: unknown = JSON.parse(readFileSync(file, 'utf8')), bad = validate(loadSchema('evidence'), m); if (bad.length) throw new Error(`Маніфест не відповідає схемі: ${bad.slice(0, 5).join('; ')}`);
  const M = m as Manifest; if (M.sha !== sha) throw new Error(`Докази для ${M.sha.slice(0, 7)}, а рев'ю для ${sha.slice(0, 7)}`);
  for (const f of M.files) if (hash(readFileSync(inside(dir, f.path))) !== f.sha256) throw new Error(`${f.path}: файл змінено після складання маніфесту`);
  return M;
}
function inside(dir: string, p: string): string {
  const root = realpathSync(dir), full = resolve(root, p); if (!existsSync(full)) throw new Error(`${p}: файла немає`);
  const rel = relative(root, realpathSync(full)); if (rel.startsWith('..') || resolve(root, rel) !== realpathSync(full)) throw new Error(`${p}: шлях поза текою доказів`); return full;
}
const ORDER: EvidenceKind[] = ['before_after', 'references', 'screenshots', 'motion'];
/** Справжні пікселі для моделі. Порожнє місце розподіляється між видами по черзі; усе, що не вмістилося, повертається списком. */
export function images(dir: string, m: Manifest, max: number, maxBytes: number): { images: ImageInput[]; skipped: string[] } {
  const groups = ORDER.map((k) => m.files.filter((f) => f.kind === k && ['.png', '.jpg', '.jpeg'].includes(extname(f.path).toLowerCase()))), out: ImageInput[] = [], skipped: string[] = [];
  for (let i = 0; groups.some((g) => i < g.length); i++) for (const g of groups) { const f = g[i]; if (!f) continue; const b = f.bytes <= maxBytes && out.length < max ? readFileSync(inside(dir, f.path)) : null; const mime = b && (b.subarray(0, 4).toString('hex') === '89504e47' ? 'image/png' : b.subarray(0, 2).toString('hex') === 'ffd8' ? 'image/jpeg' : null); if (b && mime) out.push({ name: `${f.path}${f.caption ? ` (${f.caption})` : ''}`, mime, base64: b.toString('base64') }); else skipped.push(f.path); }
  return { images: out, skipped };
}
