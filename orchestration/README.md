# Незалежне рев'ю: як запустити

Стан: пілот. Код і тести готові, живого виклику моделі ще не було: немає ключів.

## Що потрібно від власника
1. Ключ OpenAI API з оплаченим балансом (підписка ChatGPT його не дає). Покласти в змінну `OPENAI_API_KEY` у своєму терміналі. У чат, файли й config не вставляти.
2. Модель і межі витрат у `orchestration/config.json`.
3. Захист `main` у налаштуваннях GitHub: злиття лише через PR.

`ANTHROPIC_API_KEY` для пілота не потрібен: зміни робить Claude Code, рев'ю робить OpenAI.

## Кроки
```
cd orchestration
npm ci --ignore-scripts
cp config.example.json config.json
node src/cli.ts models --provider openai      # які моделі бачить ваш ключ
```
У `config.json` заповнити `reviewer.model`, ціну за мільйон токенів зі [сторінки цін](https://developers.openai.com/api/docs/pricing), `max_cost_usd_per_run`, `max_cost_usd_per_pr`. Потім:
```
node src/cli.ts doctor --pr 5
node src/cli.ts evidence --dir <тека доказів>        # тека має meta.json
node src/cli.ts review --pr 5 --dir <тека доказів>   # пробно, без виклику моделі
```
Для живого запуску поставити `"dry_run": false` і додати `--live`.

## Тека доказів
`screenshots/`, `before_after/`, `references/`, `motion/` (кадри руху), `video/`, `performance/` (JSON) і `meta.json`:
```json
{ "environment": { "device": "", "gpu": "", "browser": "", "quality": "", "viewport": "" },
  "preview_url": null, "performance": [], "missing": [], "known_issues": [], "captions": {} }
```

## Скільки коштує
Один раунд має до 16 зображень і до 300 тис. знаків diff. Верхня межа: близько 200 тис. токенів на вході (токен на 2 знаки, 3000 на зображення) і 12 тис. на виході. Ціни OpenAI на 24.12.2026.

| Модель | $ за млн, вхід / вихід | Раунд, не більше | Три раунди |
|---|---|---|---|
| gpt-6.3-astra | 8 / 40 | $2,08 | $6,24 |
| gpt-6.2-sol | 2 / 10 | $0,52 | $1,56 |
| gpt-6.1-terra | 1 / 5 | $0,26 | $0,78 |

Це оцінка, а не вимір. Токени за зображення OpenAI рахує по-своєму, на сторінці цін цього немає. Справжню суму видно в журналі після першого запуску.

## Чого пілот ще не довів
- Що справжня модель знаходить навмисний дефект. У тестах модель підставна.
- Живі запуски в GitHub Actions. `lumi-review.yml` поки робить лише пробний запуск без ключів, а вручну його можна запустити, тільки коли файл потрапить у `main`.
