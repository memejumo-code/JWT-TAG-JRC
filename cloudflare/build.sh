#!/bin/bash
# Builds the website for Cloudflare Pages. Same steps as deploy-web-preview.yml, plus page addresses that keep .html.
set -euo pipefail
cd "$(dirname "$0")/.."
out=cloudflare/public
rm -rf $out; mkdir -p $out/downloads
for f in *.html *.js *.css *.webmanifest; do [ -f "$f" ] && cp "$f" $out/; done
cp -R assets music-director $out/
cat downloads/JWT-Worship.apk.part* > $out/downloads/JWT-Worship.apk
(cd $out/downloads && sha256sum -c ../../../downloads/JWT-Worship.sha256)
python3 scripts/make-update-list.py $out $out/app-update.txt
b="$(sed -n '1s/^build\t//p' $out/app-update.txt)"
sed -i "s/jwt-app-shell-v[0-9]*/jwt-app-shell-$b/" $out/sw.js
grep -q "jwt-app-shell-$b" $out/sw.js
(cd $out && find . -name '*.html' | sort | sed 's/^\.//' | while read -r p; do t="${p%.html}"; case "$t" in */index) t="${t%index}";; esac; echo "$p $t 200"; done) > $out/_redirects
cp cloudflare/404.html $out/404.html
grep -c . $out/_redirects
