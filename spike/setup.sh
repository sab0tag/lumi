#!/bin/sh
# Effekseer 1.70e немає в npm: беремо офіційний випуск і приклади ефектів (MIT).
set -e; cd "$(dirname "$0")"; mkdir -p vendor/eff
[ -f vendor/eff/effekseer.min.js ] || { curl -sL -o vendor/e.zip https://github.com/effekseer/EffekseerForWebGL/releases/download/170e/EffekseerForWebGL170e.zip; unzip -qo vendor/e.zip -d vendor/eff; rm vendor/e.zip; }
[ -d vendor/fx ] || { git clone -q --depth 1 https://github.com/effekseer/EffekseerForWebGL.git vendor/src; cp -R vendor/src/tests/Resources vendor/fx; cp vendor/src/LICENSE vendor/fx/LICENSE; rm -rf vendor/src; }
