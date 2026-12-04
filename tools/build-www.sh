#!/usr/bin/env bash
# Copia os arquivos do jogo para www/ (pasta usada pelo Capacitor).
set -e
cd "$(dirname "$0")/.."
rm -rf www && mkdir -p www
cp -r index.html manifest.webmanifest sw.js assets src www/
echo "www/ pronto."
