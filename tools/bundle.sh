#!/bin/sh
# Rebuild the 3D bundles after editing tools/src. Needs Node. Run from anywhere.
cd "$(dirname "$0")/src" && [ -d node_modules/three ] || npm install --no-save three@0.188 esbuild
npx esbuild library3d=library.js --bundle --format=esm --minify --target=es2020 --legal-comments=eof --outdir=../../assets
