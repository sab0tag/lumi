# Проба Godot 4.8

Відповідає на вузькі питання ADR 0001: чи імпортуються моделі LUMI, скільки важить веб-збірка, чи вона запускається. Це не гра: руху героя тут немає.

Потрібні Godot 4.8 stable і його шаблони експорту (Editor → Manage Export Templates).

```bash
cd godot-probe && mkdir -p build
godot --headless --path . --import
godot --headless --path . --export-release Web build/index.html
python3 -m http.server 8124 -d build
```

Через 11 секунд після старту сцени консоль браузера друкує рядок `LUMI_GODOT {…}` із часом кадру й пам'яттю.

`data.json` і `models/` створюють `data.mjs` та `../unity-spike/tools/export.mjs` з даних браузерної версії.
