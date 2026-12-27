# Демосцена для порівняння технологій

Гра від цієї теки не залежить; її можна видалити. Висновки: [docs/tech-spike.md](../docs/tech-spike.md).

```sh
cd spike
npm run setup      # рушії, gltfpack, Effekseer
npm run assets     # стиснути моделі
cd .. && python3 -m http.server 8080
```

Відкрий http://localhost:8080/spike/. На панелі перемикаються фізика, магія, моделі, якість і кількість предметів. WASD — рух, пробіл — стрибок, F — пісня каменя, R — нові предмети.

## Заміри

```sh
python3 spike/bench.py play out.json medium   # кадри; ще є phys, fx, models, pure, game
python3 spike/check.py shots тека             # знімки; ще є chromium, phone
cd spike && npm run physics                   # стійкість рушіїв у Node
```

Для `bench.py` вкажи справжній Firefox: `FIREFOX=/шлях/до/firefox`. Збірка Playwright занижує швидкість WASM.

## Перевірка публікації

Тека `spike/` призначена лише для локального запуску. У корені репозиторію задайте
`PREVIEW` як URL конкретного деплою Vercel для SHA цього PR. Для захищеного
прев’ю потрібна авторизація Vercel CLI та прив’язка до проєкту.

```sh
(
  set -e
  check() {
    code=$(vercel curl "/$1" --deployment "$PREVIEW" -- -sS -o /dev/null -w '%{http_code}')
    printf '%s /%s\n' "$code" "$1"
    test "$code" = "$2"
  }
  for path in spike/ docs/1.2/ $(git ls-files spike/ docs/1.2/ "docs/img/1.2-ref-*.jpg") spike/out/bunny-cc.glb spike/node_modules/meshoptimizer/meshopt_decoder.mjs; do
    check "$path" 404
  done
  for path in web/index.html web/lab.html web/js/main.js web/js/lab.js web/assets/*.glb; do
    check "$path" 200
  done
)
```
