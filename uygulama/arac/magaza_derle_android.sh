#!/bin/bash
# Umi Google Play paketi (31.12.2026; Hex ve iOS magaza_derle.sh kalıbı, bu depoya kopya).
#   npm --prefix uygulama run android-paket                 → AAB + APK (temiz ağaç, testler, sync, Gradle, paket içi denetim, açılış testi)
#   npm --prefix uygulama run android-paket -- --test-atla  → web ve kabuk testlerini koşmaz (yalnız kapalı test; belirtilir)
# Yükleme ayrı: python3 -I uygulama/arac/play_yukle.py. Sürüm package.json version + androidBuild (her yüklemede +1).
set -euo pipefail
cd "$(dirname "$0")/.."            # uygulama/
TESTSIZ=
for a in "$@"; do case $a in --test-atla) TESTSIZ=1;; *) echo "bilinmeyen seçenek: $a" >&2; exit 2;; esac; done
KOK=$(cd .. && pwd); mkdir -p build
: "${JAVA_HOME:?JAVA_HOME ayarlanmamış (JDK 17)}" "${ANDROID_HOME:?ANDROID_HOME ayarlanmamış (Android SDK)}"
temiz() { K=$(git -C "$KOK" status --porcelain -- . ':!.claude'); [ -z "$K" ] || { echo "$1" >&2; echo "$K" >&2; exit 1; }; }
temiz "commit'lenmemiş değişiklik var; paket ancak commit'ten derlenir:"
npm ci > build/npm.log 2>&1 || { echo "npm ci düştü: uygulama/build/npm.log" >&2; exit 1; }
npm run sync:android > build/sync_android.log 2>&1 || { echo "sync düştü: uygulama/build/sync_android.log" >&2; exit 1; }
temiz "sync ağacı değiştirdi (commit'lenmemiş üretim farkı); paket derlenmez:"
if [ -n "$TESTSIZ" ]; then echo "TESTLER KOŞULMADI (--test-atla)"
else
  echo "testler (paketten önce): birim + Android kabuğu"
  { (cd "$KOK" && node test/hepsi.js) && npm run test:android; } > build/test_android.log 2>&1 \
    || { tail -15 build/test_android.log >&2; echo "testler kırmızı; paket derlenmez: uygulama/build/test_android.log" >&2; exit 1; }
fi
[ -s android/key.properties ] || cp ~/.android-signing/umi-key.properties android/key.properties
AAB=android/app/build/outputs/bundle/release/app-release.aab APK=android/app/build/outputs/apk/release/app-release.apk
rm -f "$AAB" "$APK"
(cd android && ./gradlew --max-workers=3 :app:bundleRelease :app:assembleRelease) > build/android_derle.log 2>&1 \
  || { tail -30 build/android_derle.log >&2; echo "Gradle düştü: uygulama/build/android_derle.log" >&2; exit 1; }
python3 -I arac/android_paket.py "$APK" "$AAB" "$(node -p "const p=JSON.parse(require('fs').readFileSync('package.json')); p.version+' '+p.androidBuild")" www
# açılışta çöken küçültülmüş paket burada durur; geçerse sha belgeler/acilis_testi.ok'a
bash arac/acilis_testi.sh com.burakkagancan.umi .MainActivity "$APK" "$AAB" "$KOK/belgeler/acilis_testi.ok"
echo "$(shasum -a 256 "$AAB" | cut -d' ' -f1) $(git -C "$KOK" rev-parse HEAD)" > "$KOK/belgeler/paket_kaynagi.txt"
echo "AAB hazır: kaynak $(git -C "$KOK" rev-parse --short HEAD)${TESTSIZ:+ (test koşulmadı)}"
