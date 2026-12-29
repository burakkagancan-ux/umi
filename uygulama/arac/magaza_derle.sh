#!/bin/bash
# Umi iOS mağaza paketi (17.12.2026; ~/Projects/nefes/arac/magaza_derle.sh ios yolundan, Capacitor'a uyarlandı).
#   bash uygulama/arac/magaza_derle.sh            → IPA (temiz ağaç, testler, sync, arşiv, dışa aktarma, paket içi denetim)
#   bash uygulama/arac/magaza_derle.sh --yukle    → ayrıca App Store Connect'e yükler (altool, API anahtarı)
#   bash uygulama/arac/magaza_derle.sh --test-atla → testleri koşmaz (yalnız TestFlight; paket kaynağına "test koşulmadı" yazılır)
# Başarı çıkış kodundan değil paketin içinden okunur (sürüm, kimlik, Firebase yapılandırması, gizlilik manifesti, açılış ekranı).
# Sürüm: MARKETING_VERSION + CURRENT_PROJECT_VERSION (project.pbxproj); derleme numarası ASC'dekinden büyük olmalı.
set -euo pipefail
cd "$(dirname "$0")/.."            # uygulama/
YUKLE=; TESTSIZ=
for a in "$@"; do case $a in --yukle) YUKLE=1;; --test-atla) TESTSIZ=1;; *) echo "bilinmeyen seçenek: $a" >&2; exit 2;; esac; done
KOK=$(cd .. && pwd)
G=${TMPDIR:-/tmp}/umi_paket; mkdir -p "$G"
# Gözlem 0218: paket temiz ağaçtan, npm ci sonrası; cap sync ağacı değiştirirse paket yüklenmez.
KIRLI=$(git -C "$KOK" status --porcelain -- . ':!.claude' ':!uygulama/ios/DerivedData' ':!uygulama/build' ':!uygulama/node_modules')
[ -z "$KIRLI" ] || { echo "commit'lenmemiş değişiklik var; paket ancak commit'ten derlenir:" >&2; echo "$KIRLI" >&2; exit 1; }
npm ci > "$G/npm.log" 2>&1 || { echo "npm ci düştü: $G/npm.log" >&2; exit 1; }
npm run sync > "$G/sync.log" 2>&1 || { echo "sync düştü: $G/sync.log" >&2; exit 1; }
KIRLI=$(git -C "$KOK" status --porcelain -- . ':!.claude' ':!uygulama/ios/DerivedData' ':!uygulama/build' ':!uygulama/node_modules')
[ -z "$KIRLI" ] || { echo "sync ağacı değiştirdi (commit'lenmemiş üretim farkı); paket derlenmez:" >&2; echo "$KIRLI" >&2; exit 1; }
# Simge her pakette denetlenir, --test-atla ile de: 1.0 (6)-(8) Capacitor'ın hazır simgesiyle çıktı.
node "$KOK/test/uygulama_simgesi.js" || { echo "uygulama simgesi Umi'nin simgesi değil; paket derlenmez" >&2; exit 1; }
if [ -n "$TESTSIZ" ]; then echo "TESTLER KOŞULMADI (--test-atla): paket incelemeye gönderilmez"
else
  echo "testler (paketten önce): birim + paket"
  (cd "$KOK" && node test/hepsi.js) > "$G/test.log" 2>&1 && npm test >> "$G/test.log" 2>&1 \
    || { echo "testler kırmızı; paket derlenmez. Günlük: $G/test.log" >&2; exit 1; }
fi
PBX=ios/App/App.xcodeproj/project.pbxproj
SURUM=$(sed -n 's/.*MARKETING_VERSION = \([0-9.]*\);.*/\1/p' $PBX | sort -u)
NO=$(sed -n 's/.*CURRENT_PROJECT_VERSION = \([0-9]*\);.*/\1/p' $PBX | sort -u)
[ "$(echo "$SURUM" | wc -l)" -eq 1 ] && [ "$(echo "$NO" | wc -l)" -eq 1 ] || { echo "pbxproj'da birden çok sürüm: $SURUM / $NO" >&2; exit 1; }
A=(-allowProvisioningUpdates -authenticationKeyPath "$HOME/.appstore/AuthKey_9932Q55QM3.p8" -authenticationKeyID 9932Q55QM3
   -authenticationKeyIssuerID f3630354-3c05-4637-86d3-6d8e8e6b8ff9)
rm -rf build/ios
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Release -destination 'generic/platform=iOS' \
  -archivePath build/ios/Umi.xcarchive archive DEVELOPMENT_TEAM=848X9W5KAR CODE_SIGN_STYLE=Automatic "${A[@]}" > "$G/arsiv.log" 2>&1 \
  || { echo "arşiv düştü: $G/arsiv.log" >&2; tail -20 "$G/arsiv.log" >&2; exit 1; }
xcodebuild -exportArchive -archivePath build/ios/Umi.xcarchive -exportPath build/ios/ipa \
  -exportOptionsPlist arac/ExportOptions.plist "${A[@]}" > "$G/export.log" 2>&1 \
  || { echo "IPA dışa aktarılamadı: $G/export.log" >&2; tail -20 "$G/export.log" >&2; exit 1; }
IPA=$(ls build/ios/ipa/*.ipa)
gec=$(mktemp -d); unzip -q -o "$IPA" -d "$gec"; APP="$gec/Payload/App.app"
P() { /usr/libexec/PlistBuddy -c "Print :$1" "$2"; }
[ "$(P CFBundleShortVersionString "$APP/Info.plist")+$(P CFBundleVersion "$APP/Info.plist")" = "$SURUM+$NO" ] \
  || { echo "IPA sürümü pbxproj'la aynı değil ($SURUM+$NO)" >&2; exit 1; }
[ "$(P CFBundleIdentifier "$APP/Info.plist")" = com.burakkagancan.umi ] || { echo "IPA paket kimliği yanlış" >&2; exit 1; }
[ "$(P BUNDLE_ID "$APP/FirebaseUmi.plist")" = com.burakkagancan.umi ] || { echo "IPA'da Umi'nin FirebaseUmi.plist'i yok" >&2; exit 1; }
[ ! -e "$APP/GoogleService-Info.plist" ] || { echo "IPA'da GoogleService-Info.plist var: Firebase izinsiz başlar (Y1)" >&2; exit 1; }
[ "$(P FIREBASE_ANALYTICS_COLLECTION_ENABLED "$APP/Info.plist")" = false ] || { echo "Firebase toplaması açılışta açık" >&2; exit 1; }
# D-ACILIS-MARKA: derlenmiş açılış ekranı ve iki görseli pakette
[ -d "$APP/Base.lproj/LaunchScreen.storyboardc" ] || { echo "IPA'da LaunchScreen.storyboardc yok" >&2; exit 1; }
xcrun assetutil --info "$APP/Assets.car" > "$G/assets.json"
for g in AcilisLogo AcilisImza; do grep -q "\"$g\"" "$G/assets.json" || { echo "IPA'da açılış görseli yok: $g" >&2; exit 1; }; done
[ -f "$APP/PrivacyInfo.xcprivacy" ] || { echo "IPA'da uygulama gizlilik manifesti yok" >&2; exit 1; }
[ -f "$APP/public/js/uygulama_acilis.js" ] && [ -f "$APP/public/js/uygulama_olcum.js" ] || { echo "IPA'da uygulama betikleri yok" >&2; exit 1; }
grep -q "YerelOku" "$APP/App" 2>/dev/null || strings "$APP/App" | grep -q "YerelOku" || { echo "IPA'da cihaz içi okuma eklentisi yok" >&2; exit 1; }
[ -d "$APP/Frameworks/GoogleAppMeasurement.framework" ] || { echo "IPA'da Firebase Analytics yok" >&2; exit 1; }
ls "$APP/Frameworks" | grep -qi "AdSupport\|IdentitySupport" && { echo "IPA'da reklam kimliği desteği var (IDFA'sız olmalı)" >&2; exit 1; }
rm -rf "$gec"
echo "$(shasum -a 256 "$IPA" | cut -d' ' -f1) $(git -C "$KOK" rev-parse HEAD) $SURUM+$NO${TESTSIZ:+ (test koşulmadı)}" > "$G/paket_kaynagi.txt"
echo "IPA denetimi tamam: $SURUM+$NO, kaynak $(git -C "$KOK" rev-parse --short HEAD), $IPA"
if [ -n "$YUKLE" ]; then
  API_PRIVATE_KEYS_DIR=~/.appstore xcrun altool --upload-app -f "$IPA" -t ios --apiKey 9932Q55QM3 \
    --apiIssuer f3630354-3c05-4637-86d3-6d8e8e6b8ff9 > "$G/yukle.log" 2>&1 \
    || { echo "altool yükleme düştü: $G/yukle.log" >&2; tail -20 "$G/yukle.log" >&2; exit 1; }
  grep -i "UPLOAD SUCCEEDED\|No errors uploading" "$G/yukle.log" || { echo "altool başarı satırı yok: $G/yukle.log" >&2; exit 1; }
  echo "yüklendi; durum: /v1/apps/6848791138/buildUploads (gözlem 0258)"
fi
