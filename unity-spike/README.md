# LUMI: експеримент з Unity (URP)

Окремий проєкт для порівняння рушіїв. Браузерна гра в `web/` від нього не залежить і не змінена. Рішення й докази: [ADR](../docs/adr/0001-engine.md).

**Стан: ядро руху перевірено, сцену в Unity ще жодного разу не відкривали.** Код сцени, шейдерів і збірок написано без редактора, тому перший запуск майже напевно вимагатиме правок.

## Перший запуск (рекомендовано на MacBook M5)

1. Встановити [Unity Hub](https://unity.com/download), увійти у свій акаунт і прийняти ліцензію Personal.
2. У Hub встановити редактор **6000.3.31f1** з модулями Web, iOS і Android. Для iOS ще потрібен Xcode 16 або новіший.
3. `git fetch && git switch spike/unity-urp && cd unity-spike`
4. `./run.sh test`, потім `./run.sh scene`.
5. Відкрити проєкт у Hub, сцену `Assets/Lumi/Slice.unity`, натиснути Play.

Керування: WASD, Shift, пробіл, миша. N — ніч, B — замір. На телефоні ліва частина екрана — рух, кнопка — крила, потягнути вниз — піке.

## Замір на MacBook M5 та iPhone 13 Pro

```
# приймач звітів: комп'ютер у тій самій мережі
OUT=docs/perf PORT=8090 WEB=unity-spike/Builds/Web python3 tools/device-check.py
LUMI_REPORT_URL=http://IP:8090/report ./run.sh ios bench     # далі Xcode, Run на iPhone
./run.sh mac bench
./run.sh web                                                 # http://IP:8090/?bench
```

Порівнювати треба з браузерною версією на тих самих пристроях: `lab.html?bench`.

## Підключити AI-агента

`unity pipeline install`, далі `unity mcp configure claude` або прямі команди `unity command`. Сервер слухає лише localhost. Агент отримує в редакторі всі ваші права, тому залишай підтвердження дій увімкненим.

## Що де

| Тека | Зміст | Перевірено |
|---|---|---|
| `Assets/Lumi/Core` | рух, політ, рельєф, шар дій; без Unity | так, 19 800 кроків проти JS |
| `Assets/Lumi/Game` | сцена під час гри: герой, камера, ввід, звук, світло, замір | лише синтаксис |
| `Assets/Lumi/Editor` | збирання сцени та збірки | лише синтаксис |
| `Assets/Lumi/Shaders` | URP-шейдери | ні |
| `tools/export.mjs` | дані й моделі з браузерної версії | так |
| `tools/parity` | перевірка руху без Unity: `dotnet run -c Release --project tools/parity -- Assets/Lumi` | так |
