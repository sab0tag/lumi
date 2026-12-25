// Повне проходження долини в Chrome на справжній відеокарті: node tools/story.js [story|walk] [--phone]. Сценарії — ті самі, що в tests/browser.py.
import { readFile } from 'node:fs/promises';
import { launch, serve } from './chrome.js';
const what = process.argv[2] ?? 'story', phone = process.argv.includes('--phone'), py = await readFile(new URL('../tests/browser.py', import.meta.url), 'utf8');
const code = py.match(new RegExp(what.toUpperCase() + '="""([\\s\\S]*?)"""'))[1].replaceAll('\\\\', '\\').replaceAll("\\\\'", "\\'"), site = await serve(), c = await launch(), p = await c.page(site.url + 'index.html', phone ? { w: 390, h: 780, dpr: 2, touch: true } : {});
await p.until('window.__lumi'); const r = await p.eval(`return (${code})()`); console.log(r.join('\n')); console.log('помилки консолі:', p.errors.length ? p.errors.slice(0, 5) : 'немає');
await c.close(); site.close(); process.exit(r.some((x) => x.startsWith('FAIL')) || p.errors.length ? 1 : 0);
