#!/bin/bash
# Açılış testi: küçültülmüş (R8) yayın APK'sı öykünücüye temiz kurulur ve açılır; süreç 15 sn ayakta kalmaz, çökme
# kaydı düşer ya da ekranda uygulamanın düğmesi görünmezse (boş ekran, açılış görseli) başarısız. Hata ayıklama derlemesi R8'in sildiği sınıfı göstermez. Geçerse <ok> dosyasına .aab'nin
# sha256'sı yazılır; play_yukle.py başka sha'lı paketi yüklemez, yayın kapısı (L-ACILIS) Play'deki paketle karşılaştırır.
#   bash arac/acilis_testi.sh <paket> <aktivite> <apk> <aab | aab-sha256> <ok-dosyası>
# Çıkış: 0 geçti, 1 çöktü, 2 ortam yok.
set -euo pipefail
PKG="$1"; ACT="$2"; APK="$3"; AAB="$4"; OK="$5"
SDK="${ANDROID_HOME:?ANDROID_HOME ayarlanmamış (Android SDK)}"; A="$SDK/platform-tools/adb"
AVD="${ACILIS_AVD:-intona_test}"
if [[ "$AAB" =~ ^[0-9a-f]{64}$ ]]; then SHA="$AAB"; else
  [ -s "$AAB" ] || { echo "AAB yok: $AAB" >&2; exit 2; }; SHA=$(shasum -a 256 "$AAB" | cut -d' ' -f1); fi
[ -s "$APK" ] || { echo "APK yok: $APK" >&2; exit 2; }
rm -f "$OK"
if ! "$A" get-state >/dev/null 2>&1; then
  echo "emülatör açılıyor: $AVD"
  nohup "$SDK/emulator/emulator" -avd "$AVD" -no-snapshot-load -no-window >/dev/null 2>&1 &
  "$A" wait-for-device
fi
for _ in $(seq 1 100); do [ "$("$A" shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ] && break; sleep 3; done
"$A" uninstall "$PKG" >/dev/null 2>&1 || true   # temiz kurulum: ilk açılış yolu
# Play'in ürettiği APK'da otomatik koruma var: Play'den kurulmamışsa Play
# Store'a yönlendirir. Kurucu Play Store olarak işaretlenir; izin
# pencereleri (mikrofon, bildirim) uygulamanın önüne geçmesin diye -g.
"$A" install -g -i com.android.vending "$APK" >/dev/null || { echo "kurulamadı" >&2; exit 2; }
"$A" logcat -c; "$A" logcat -b crash -c || true
acilan=$("$A" shell am start -W -n "$PKG/$ACT" | tr -d '\r' | sed -n 's/^Activity: //p')
case "$acilan" in "$PKG"/*) ;; *) echo "AÇILIŞ TESTİ BAŞARISIZ: ekranda $acilan açıldı, uygulama değil" >&2; exit 1 ;; esac
sleep 15
pid=$("$A" shell pidof "$PKG" | tr -d '\r' || true)
cokme=$("$A" logcat -d -b crash | grep -A15 "Process: $PKG" || true)
if [ -z "$pid" ] || [ -n "$cokme" ]; then
  echo "AÇILIŞ TESTİ BAŞARISIZ: $PKG açılışta kapandı" >&2
  [ -n "$cokme" ] && echo "$cokme" >&2
  exit 1
fi
gorunen=0
for _ in 1 2 3 4 5; do   # sayfa görünümünün erişilebilirlik ağacı geç dolabilir
  "$A" shell uiautomator dump /sdcard/acilis.xml >/dev/null 2>&1 || true
  gorunen=$("$A" shell cat /sdcard/acilis.xml 2>/dev/null | python3 -I -c 'import re, sys
x = sys.stdin.read()
print(sum(1 for d in re.findall(r"<node [^>]*>", x) if "package=\"" + sys.argv[1] + "\"" in d and "class=\"android.widget.Button\"" in d and re.search(r" (?:text|content-desc)=\"[^\"]+\"", d)))' "$PKG")
  [ "$gorunen" -gt 0 ] && break; sleep 4
done
"$A" shell rm -f /sdcard/acilis.xml || true
[ "$gorunen" -gt 0 ] || { echo "AÇILIŞ TESTİ BAŞARISIZ: süreç ayakta ama ekranda yazılı düğme yok (boş ekran?)" >&2; exit 1; }
mkdir -p "$(dirname "$OK")"
printf '%s %s %s %s\n' "$SHA" "$(date -u +%FT%TZ)" "$AVD" "$(basename "$APK")" > "$OK"
echo "açılış testi geçti ($PKG, pid $pid, $gorunen düğme, $AVD)"
