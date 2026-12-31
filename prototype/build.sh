#!/bin/sh
# Builds the device prototype into prototype/out: the gallery page, the app as app.html and one photo per device and space.
set -e
cd "$(dirname "$0")/.."
npx vite build --base ./ > /dev/null
rm -rf prototype/out && mkdir -p prototype/out/shots
cp prototype/index.html prototype/devices.js prototype/out/
cp -r dist/assets dist/favicon.svg prototype/out/
find prototype/out/assets \( -name '*.ttf' -o -name '*.woff' -o -name '*cyrillic*' -o -name '*vietnamese*' \) -delete
cp dist/assets/archivo-latin-wght-normal-*.woff2 prototype/out/archivo.woff2
sed -e '/rel="manifest"/d' -e '/apple-touch-icon/d' -e 's#<title>PhasorA</title>#<title>PhasorA</title><meta name="claude:search" content="The PhasorA app shown inside the device frames of the prototype page.">#' dist/index.html > prototype/out/app.html
node prototype/shots.cjs
python3 - <<'PY'
import glob, os
from PIL import Image
for f in glob.glob("prototype/out/shots/*.png"):
    Image.open(f).convert("RGB").save(f[:-3] + "webp", quality=84, method=5)
    os.remove(f)
PY
