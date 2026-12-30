# LUMI: playable prototype

Перший практичний результат зі [специфікації 2.0](docs/spec-v2.0.md): один персонаж, політ, Долина Пробудження, одна Resonance-механіка, один сценарій відновлення світу. Проходження займає приблизно 10–15 хвилин (оцінка, на гравцях не міряно).

## Запуск

```
python3 tools/serve.py
```

Відкрити http://localhost:8123. Щоб грати з інших пристроїв у мережі, додай `--lan`. Звичайний `http.server` не підходить: після оновлення браузер може змішати старі модулі з новими, і гра не запуститься. Потрібні WebGL 2 і мережа (Three.js та шрифти вантажаться з CDN).

На Mac з OpenCore Patcher (MacBookPro11,3, macOS 15) Chrome 159 і рушій Safari не дають WebGL від відеокарти. Там гра працює у Firefox.

## Що перевіряє прототип

| Питання зі специфікації | Де це в грі |
|---|---|
| Чи приємно рухатися (6.2) | біг, стрибок, ширяння, помахи, висхідні потоки, гриби-батути |
| Чи працює Resonance (7.2) | дует на 8 долей; Іскра веде другий голос, тож гра соло повноцінна |
| Чи видно, що світ змінився (3.3) | колір, трава, квіти, вода й мешканці повертаються хвилею від каменя |
| Чи пам'ятає світ гравця (3.3) | квіти ростуть на стежках гравця й лишаються після перезапуску |
| Чи чіпляє історія (7.1) | три спогади, один на прихованому острові |

## Будова

- `config.js`: числа для налаштування руху, польоту, ритму й відновлення
- `world.js`, `player.js`, `flight.js`, `resonance.js`, `save.js`: логіка без Three.js
- Перший розділ: троє мешканців (Рося, Сплюша, Клен) просять про допомогу й змінюють долину; логіка в `chapter.js`, вигляд у `chapter-view.js`, опис у [docs/1.2/chapter-1.md](docs/1.2/chapter-1.md)
- Коли мапу пройдено: критерії в `mission.js`; плани для всіх семи мап у [docs/1.2/maps.md](docs/1.2/maps.md)
- Озвучення: `voice.js` програє записи з `assets/voice`; сценарій для запису: [docs/1.2/voice-script.md](docs/1.2/voice-script.md); записує їх `tools/voice-make.js` (ElevenLabs, ключ у змінній середовища або в `~/.lumi.env`; додати: `node tools/voice-make.js --key`, перевірити: `--check`)
- Жива долина (еталон середовища): географія в [docs/1.2/living-valley.md](docs/1.2/living-valley.md), аудит усіх мап і заміри в [docs/1.2/world-audit.md](docs/1.2/world-audit.md), напрям «Світ і рівні» в [docs/1.2/world-design.md](docs/1.2/world-design.md). Знімки мап — `node tools/world-audit.js <тека>`, швидкість — `node tools/perf.js`, повне проходження в Chrome — `node tools/story.js`
- Дорога між мапами: `road.js`, правила в [docs/1.2/maps.md](docs/1.2/maps.md)
- Книга II: «Скляний брід» після Серця світу; окремий стан v2 із трьома імпульсами в `book2-save.js`, логіка в `ford-pulse.js`, HUD і підказки в `book2-hud.js`; опис у [docs/book2/ford/README.md](docs/book2/ford/README.md)
- Нові мапи: спільна основа `map-shell.js`, як додати — [docs/1.2/map-kit.md](docs/1.2/map-kit.md)
- Макет п'ятої мапи: `map.html?m=isles`, [docs/1.2/isles-greybox.md](docs/1.2/isles-greybox.md)
- Макет четвертої мапи: `map.html?m=village`, [docs/1.2/village-greybox.md](docs/1.2/village-greybox.md)
- Макет третьої мапи: `map.html?m=lake`, [docs/1.2/lake-greybox.md](docs/1.2/lake-greybox.md)
- Макет другої мапи: `forest.html`; після історії долини туди веде брама, поступ лісу зберігається окремо. Опис у [docs/1.2/forest-greybox.md](docs/1.2/forest-greybox.md)
- Міміка мешканців, сов та Іскри: настрій у `friends.js`, рухомі частини в `rig.js`
- Режими: пригода й «Просто гуляти» (для найменших: без завдань і тексту, окреме збереження `lumi.walk.v1`, числа в `WALK`)
- Іграшки прогулянки: ряди дзвоників (кожен має свою ноту), кульбаби й калюжі; розстановка й дотики в `toys.js`, вигляд у `toys-view.js`, числа в `TOYS`
- Лотоси й совенята на прогулянці — моделі з майстерні LumiFactory (`web/assets/factory`), у гру їх підключає `factory.js`
- `gait.js`: крок без ковзання, лапа на опорі тримається за точку на землі (числа в `GAIT`)
- `guide.js`: підказки, де останні світлячки (після фіналу, коли їх лишилося 5 або менше); до острівців стрілка веде через потік вітру
- `gfx.js`, `post.js`, `lighting.js`, `quality.js`: матеріали, обробка кадру, світло, профілі якості
- `scenery.js`, `nature.js`, `water.js`, `environment.js`: світ і його реакції на гравця
- `bunny.js`, `camera.js`, `audio.js`, `hud.js`, `main.js`: герой, камера, звук, інтерфейс, цикл
- Моделі збираються у два окремі кроки: `node tools/build-assets.js [bunny|nature|tree|house]` (для ділянки 1.2 — `node tools/build-proto.js`, потім `npm run heights`) пише оригінали в `assets-src/`, `npm run pack` стискає їх gltfpack у `web/assets/` і звіряє з оригіналами. Переглянути: `models.html`

Графіка: Меню → Авто, Низька, Середня, Висока. Стан версії 1.1 і заміри: [docs/audit-1.1.md](docs/audit-1.1.md). Відео, порівняння з версією 1, P95 і браузери: [docs/review-1.1.md](docs/review-1.1.md).

Контрольна ділянка 1.2 (`web/lab.html`, окремо від гри): [docs/1.2/phase-2-slice.md](docs/1.2/phase-2-slice.md). Перегляд на телефоні та замір: [docs/preview.md](docs/preview.md).

Перевірка сторонніх технологій (фізика, ефекти, стиснення моделей): [docs/tech-spike.md](docs/tech-spike.md).

## Перевірки

```
npm ci --ignore-scripts                    # лише для збірки моделей; сама гра залежностей не має
npm run pack:check                         # чи збігаються стиснені моделі з оригіналами
npm test                                   # логіка й фізика; бот проходить усю історію
python3 tests/browser.py story /tmp/out    # уся історія в браузері + перезавантаження
python3 tests/browser.py shots /tmp/out desktop high   # або phone; low, medium, high
python3 tools/device-check.py              # адреса для ноутбука чи телефона в тій самій мережі: гра і замір із P95
python3 tools/device-check.py firefox      # той самий замір тут, без вікна
python3 tests/touch.py lab                 # керування двома пальцями проти клавіатури; game — на сторінці гри
python3 tests/audio.py                    # звук: блокування без дотику, згортання, завислий контекст
python3 tools/evidence.py all /tmp/ev      # докази для незалежного рев'ю: знімки, до/після, відео, замір
```

## Чого тут немає

Мультиплеєра (Party і Global State), кастомізації, сервера, інших регіонів, агентного Harness. Моделі згенеровані кодом, їх можна замінити авторськими GLB з тими самими назвами. Збереження лежить у браузері гравця.
