#!/bin/bash
# Umi Premium hak mantığının Mac testi: bash uygulama/test/magaza_cekirdek_test.sh
# MagazaCekirdek.swift (StoreKit'siz saf mantık) + test (magaza_cekirdek/main.swift) derlenir ve koşulur. Başka işletim sisteminde "ATLANDI".
# Gerçek StoreKit yolu bu testte değil: ios-test/MagazaTests.swift (SKTestSession, simülatör; test/magaza_test.sh).
set -euo pipefail
cd "$(dirname "$0")"
if [ "$(uname)" != "Darwin" ]; then echo "ATLANDI: swiftc yalnız macOS'ta (magaza_cekirdek_test)"; exit 0; fi
python3 -I ../arac/storekit_uret.py --denetim
cikti="$(mktemp -d)/magaza_cekirdek_test"
swiftc -o "$cikti" ../ios-kaynak/MagazaCekirdek.swift magaza_cekirdek/main.swift
"$cikti"
