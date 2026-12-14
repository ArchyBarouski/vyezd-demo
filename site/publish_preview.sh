#!/usr/bin/env bash
# Rebuild the noindex preview that GitHub Pages serves from the repo root
# (https://archybarouski.github.io/vyezd-demo/). The old single-file prototype lives in prototype/.
set -euo pipefail
cd "$(dirname "$0")"
tmp=$(mktemp -d)
python3 build.py --preview --base /vyezd-demo/ --origin https://archybarouski.github.io --out "$tmp/out"
cd ..
# remove the previous preview output, keep sources, prototype and repo files
rm -rf index.html 404.html assets avtoelektrik ceny kontakty otklyuchenie-mocheviny politika remont-spectehniki \
       robots.txt sitemap.xml status.json favicon.ico preview
cp -R "$tmp/out/." .
rm -rf "$tmp"
echo "preview updated"
