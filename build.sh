#!/bin/bash
# Bundles src/main.js (three.js + the scene) into assets/f1/app.js.
# Needs node_modules/three (copied from a local three@0.186 install) and an esbuild binary.
set -euo pipefail
cd "$(dirname "$0")"
ESBUILD="${ESBUILD:-/Volumes/shethSSD/Projects/poststack1/postiz-app/node_modules/esbuild/bin/esbuild}"
"$ESBUILD" src/main.js --bundle --format=esm --minify --target=es2020 --outfile=assets/f1/app.js --log-level=warning
# cache-busting: the page asks for the exact build, so browsers never show an old one
V=$(cat assets/f1/app.js assets/f1/site.css | shasum | cut -c1-10)
sed -i '' -E "s#assets/f1/(app\.js|site\.css)(\?v=[a-z0-9]+)?#assets/f1/\1?v=$V#g" index.html
ls -la assets/f1/app.js
