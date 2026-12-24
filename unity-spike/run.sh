#!/bin/bash
# Перевірка й збірки Unity-проєкту без відкривання редактора. Потрібні встановлений редактор і вхід у Unity Hub.
#   ./run.sh test            — тести ядра (рух збігається з браузерною версією)
#   ./run.sh scene           — зібрати контрольну сцену
#   ./run.sh web|ios|android|mac [bench]   — збірка; bench вмикає автоматичний замір на старті
# UNITY=/шлях/до/Unity — інший редактор. LUMI_REPORT_URL=http://IP:8090/report — куди телефон надішле звіт.
set -euo pipefail; cd "$(dirname "$0")"
V=$(sed -n 's/m_EditorVersion: //p' ProjectSettings/ProjectVersion.txt); U=${UNITY:-/Applications/Unity/Hub/Editor/$V/Unity.app/Contents/MacOS/Unity}
[ -x "$U" ] || { echo "Немає Unity $V: $U"; echo "Встанови через Unity Hub або задай UNITY=…"; exit 2; }
mkdir -p Logs; go() { "$U" -batchmode -projectPath . -logFile "Logs/$1.log" "${@:2}" || { echo "ПОМИЛКА, кінець журналу Logs/$1.log:"; grep -E "error CS|Exception|Shader error|Error" "Logs/$1.log" | sort -u | head -40; exit 1; }; }
[ "${2:-}" = bench ] && export LUMI_BENCH=1
case "${1:-}" in
  test) go test -runTests -testPlatform EditMode -testResults Logs/tests.xml; grep -oE '<test-run [^>]*' Logs/tests.xml | grep -oE '(total|passed|failed)="[0-9]+"' ;;
  scene) go scene -quit -executeMethod Lumi.EditorTools.SliceBuilder.Build ;;
  web) go web -quit -buildTarget WebGL -executeMethod Lumi.EditorTools.Builds.Web; tail -1 Builds/size.json ;;
  ios) go ios -quit -buildTarget iOS -executeMethod Lumi.EditorTools.Builds.Ios; tail -1 Builds/size.json; echo "Далі: відкрий Builds/iOS/Unity-iPhone.xcodeproj, вибери свою команду підпису й запусти на iPhone" ;;
  android) go android -quit -buildTarget Android -executeMethod Lumi.EditorTools.Builds.Android; tail -1 Builds/size.json ;;
  mac) go mac -quit -buildTarget StandaloneOSX -executeMethod Lumi.EditorTools.Builds.Mac; tail -1 Builds/size.json ;;
  *) sed -n '2,7p' "$0"; exit 1 ;;
esac
