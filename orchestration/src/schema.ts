// Перевірка JSON за невеликою частиною JSON Schema: рівно тією, якою написані схеми в schemas/.
import { readFileSync } from 'node:fs';
export type Schema = { type?: string | string[]; enum?: unknown[]; required?: string[]; properties?: Record<string, Schema>; additionalProperties?: boolean; items?: Schema };
export const loadSchema = (name: 'review' | 'evidence'): Schema => JSON.parse(readFileSync(new URL(`../schemas/${name}.schema.json`, import.meta.url), 'utf8'));

const typeOf = (v: unknown): string => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v === 'number' && Number.isInteger(v) ? 'integer' : typeof v);
/** Повертає список помилок; порожній список означає, що дані відповідають схемі. */
export function validate(schema: Schema, v: unknown, at = '$'): string[] {
  const t = typeOf(v), want = schema.type === undefined ? [] : [schema.type].flat();
  if (want.length && !want.includes(t) && !(t === 'integer' && want.includes('number'))) return [`${at}: очікував ${want.join(' або ')}, отримав ${t}`];
  if (schema.enum && !schema.enum.includes(v)) return [`${at}: недозволене значення ${JSON.stringify(v)}`];
  if (t === 'array' && schema.items) return (v as unknown[]).flatMap((x, i) => validate(schema.items!, x, `${at}[${i}]`));
  if (t !== 'object' || !schema.properties) return [];
  const o = v as Record<string, unknown>, props = schema.properties, out: string[] = [];
  for (const k of schema.required ?? []) if (!Object.hasOwn(o, k)) out.push(`${at}.${k}: немає поля`);
  for (const [k, x] of Object.entries(o)) {
    if (Object.hasOwn(props, k)) out.push(...validate(props[k]!, x, `${at}.${k}`));
    else if (schema.additionalProperties === false) out.push(`${at}.${k}: зайве поле`);
  }
  return out;
}
