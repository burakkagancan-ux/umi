#!/bin/bash
# Cihaz içi okuma çekirdeğinin Mac testi: bash uygulama/test/yerel_okuma_test.sh
# YerelOkuma.swift + test (yerel_okuma/main.swift) derlenir ve koşulur (Apple Vision; yalnız macOS). Başka işletim sisteminde "ATLANDI" yazar ve 0 döner.
set -euo pipefail
cd "$(dirname "$0")"
if [ "$(uname)" != "Darwin" ]; then echo "ATLANDI: Apple Vision yalnız macOS'ta (yerel_okuma_test)"; exit 0; fi
cikti="$(mktemp -d)/yerel_okuma_test"
swiftc -O -o "$cikti" ../ios-kaynak/YerelOkuma.swift yerel_okuma/main.swift   # üst düzey kod yalnız main.swift'te
"$cikti"
