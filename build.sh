#!/bin/bash
# Bundles src/main.js (three.js + the scene) into assets/f1/app.js.
# Needs node_modules/three (copied from a local three@0.186 install) and an esbuild binary.
set -euo pipefail
cd "$(dirname "$0")"
ESBUILD="${ESBUILD:-/Volumes/shethSSD/Projects/poststack1/postiz-app/node_modules/esbuild/bin/esbuild}"
"$ESBUILD" src/main.js --bundle --format=esm --minify --target=es2020 --outfile=assets/f1/app.js --log-level=warning
ls -la assets/f1/app.js
