#!/bin/bash
# Umi Premium satın alma testleri gerçek StoreKit 2 ile simülatörde (ios-test/MagazaTests.swift, SKTestSession + ios-test/Umi.storekit;
# fiyatlar yer tutucu, App Store Connect'e gidilmez). CI'da değil (simülatör ister). Günlük: build/magaza_test.log.
# Kullanım: bash uygulama/test/magaza_test.sh [simülatör UDID]   (yoksa açık olan ilk iPhone simülatörü; o da yoksa AYGIT adı, varsayılan "iPhone 17")
# Derleme klasörü build/dd (çalışma ağacının kendi klasörü; aynı anda iki xcodebuild aynı klasörü paylaşınca testler düşüyordu).
# Yeni açılmış simülatörde StoreKit'in ilk koşusu ürün getirmeyebilir (Skeinkeep, gözlem 0369): düşerse bir kez daha koşulur.
set -uo pipefail
cd "$(dirname "$0")/.."            # uygulama/
python3 -I arac/storekit_uret.py --denetim || exit 1
node hazirla.mjs >/dev/null && npx cap sync ios >/dev/null && python3 arac/xcode_ekle.py >/dev/null || { echo "sync düştü"; exit 1; }
U=${1:-$(xcrun simctl list devices booted | grep -E "iPhone" | head -n 1 | sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/')}
if [ -z "$U" ]; then
  AYGIT="${AYGIT:-iPhone 17}"
  U=$(xcrun simctl list devices available | grep -F "    $AYGIT (" | head -n 1 | sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/')
fi
[ -n "$U" ] || { echo "simülatör yok"; exit 1; }
mkdir -p build
kos() {
  timeout 900 xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -destination "id=$U" -derivedDataPath build/dd \
    -collect-test-diagnostics never CODE_SIGNING_ALLOWED=NO test > build/magaza_test.log 2>&1
  local k=$?
  echo "xcodebuild çıkış $k" >> build/magaza_test.log
  return $k
}
kos; k=$?
if [ $k -ne 0 ] && grep -q "testUrunlerVeYerTutucuFiyatlar.*failed\|Test Case.*failed" build/magaza_test.log && ! grep -q "error:.*\.swift" build/magaza_test.log; then
  cp build/magaza_test.log build/magaza_test_ilk.log; echo "ilk koşu düştü, bir kez daha (günlük build/magaza_test_ilk.log)"; kos; k=$?
fi
grep -E "error:|Test Case .*(passed|failed)|Executed|^\*\* TEST" build/magaza_test.log | sort -u | cut -c1-240 | head -60
echo "çıkış $k"
exit $k
