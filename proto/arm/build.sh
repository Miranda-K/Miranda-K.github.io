#!/usr/bin/env bash
# Builds proto/arm/index.html: bundles src/claw.js (three.js) and inlines it into template.html.
set -euo pipefail
cd "$(dirname "$0")/../.."
npx esbuild proto/arm/src/claw.js --bundle --minify --format=esm --target=es2020 --outfile=/tmp/claw.bundle.js
python3 - <<'PY'
t = open('proto/arm/template.html').read()
b = open('/tmp/claw.bundle.js').read().replace('</script', '<\\/script')
open('proto/arm/index.html', 'w').write(t.replace('/*BUNDLE*/', 'document.fonts.ready.then(()=>{\n' + b + '\n});'))
PY
echo "built proto/arm/index.html"
