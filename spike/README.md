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
