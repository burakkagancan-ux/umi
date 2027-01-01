#!/bin/bash
# Kabuk bağları ile sayfanın yerel yüzü birlikte (bozma turu bunu koşar): bash uygulama/test/android_kabuk_hepsi.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
node uygulama/test/android_kabuk_test.mjs
node test/yerel_yetenek.js
