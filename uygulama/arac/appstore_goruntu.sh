#!/usr/bin/env bash
# Umi App Store görüntüleri (29.12.2026): simülatörde gerçek uygulama, dil başına 5 sahne (arac/goruntu_sahne.js), başlıklı çerçeve
# (arac/goruntu_cerceve.swift), başlıklar 19 dilde (arac/goruntu_basliklar.json). Uygulama arayüzü tr ve en: ham ekran yalnız bu iki
# dilde çekilir, tr dışındaki bütün mağaza dilleri İngilizce ham ekranı kullanır. iPhone'da en 6. sahne satın alma ekranıdır: çerçevesiz,
# ürünlerin inceleme görüntüsü (<CIKTI>/inceleme.png; appstore_urunleri.py --inceleme).
#   1 gıda sonucu  2 açılış  3 kozmetik sonucu  4 ansiklopedi  5 Profilim
# Çıktı <CIKTI>/<ios_iphone_69|ios_ipad_13>/<dil>/0N.png, ham <CIKTI>/ham/<aygıt>/<tr|en>/0N.png (varsayılan build/magaza_goruntu, git'te
# izlenmez). Klasör düzeni ~/Documents/Claude_Yedek/yayin_kapisi/asc_sayfa.py'nin beklediği gibi; denetim arac/goruntu_denetim.py.
#   bash arac/appstore_goruntu.sh --derle               # önce hata ayıklama derlemesi, sonra iki dil iki aygıt + çerçeveler
#   HAM="en" AYGITLAR=ipad SIRALAR="1 4" bash arac/appstore_goruntu.sh
#   bash arac/appstore_goruntu.sh --cerceve             # simülatörsüz: ham ekranları yeniden çerçeveler
# Hazır işareti: UmiViewController (yalnız DEBUG) sahne bitince Documents/ekran_hazir yazar; ardından art arda iki çekim aynı olmalı.
set -euo pipefail
cd "$(dirname "$0")/.."
kok=$PWD; CIKTI="${CIKTI:-$kok/build/magaza_goruntu}"; IS=$(mktemp -d)
P=com.burakkagancan.umi; APP=build/dd/Build/Products/Debug-iphonesimulator/App.app
DERLE=0; CERCEVE=0
for a in "$@"; do case "$a" in --derle) DERLE=1;; --cerceve) CERCEVE=1;; *) echo "bilinmeyen: $a"; exit 1;; esac; done
json() { python3 -I -c "import json,sys;d=json.load(open('arac/goruntu_basliklar.json'));$1" "${@:2}"; }
read -r -a HAM <<< "${HAM:-en tr}"
read -r -a AYGITLAR <<< "${AYGITLAR:-iphone ipad}"
read -r -a SIRALAR <<< "${SIRALAR:-1 2 3 4 5 6}"
swiftc -O -o "$IS/cerceve" arac/goruntu_cerceve.swift
aygit_bilgi() {
  case "$1" in
    ipad) AD="iPad Pro 13-inch (M5)"; W=2064; H=2752; K=ios_ipad_13;;
    iphone) AD="iPhone 18 Pro Max"; W=1320; H=2868; K=ios_iphone_69;;
    *) echo "HATA aygıt: $1"; exit 1;; esac
}
cercevele() {  # $1 mağaza dili
  local s kaynak=en ham hedef; [ "$1" != tr ] || kaynak=tr; mkdir -p "$CIKTI/$K/$1"
  for s in 1 2 3 4 5; do
    ham="$CIKTI/ham/$K/$kaynak/0$s.png"; hedef="$CIKTI/$K/$1/0$s.png"; rm -f "$hedef"
    [ -f "$ham" ] || { echo "HATA ham yok: $ham"; return 1; }
    if [ $K = ios_ipad_13 ]; then "$IS/cerceve" --tarihsiz "$ham" "$IS/tarihsiz.png" "$kaynak" || { echo "HATA tarih: $ham"; return 1; }; ham="$IS/tarihsiz.png"; fi
    "$IS/cerceve" "$ham" "$hedef" $W $H "$(json "print(d[sys.argv[1]][int(sys.argv[2])-1])" "$1" "$s")" "$1" > /dev/null || { echo "HATA çerçeve: $hedef"; return 1; }
    [ "$(sips -g pixelWidth -g pixelHeight -g hasAlpha "$hedef" | tail -3 | awk '{print $2}' | xargs)" = "$W $H no" ] || { echo "HATA ölçü ya da alfa: $hedef"; return 1; }
  done
}
U=""; ACIKTI=1
sim() { timeout "$1" xcrun simctl "${@:2}"; }
birak() {
  [ -n "$U" ] || return 0
  sim 60 status_bar "$U" clear || true
  [ $ACIKTI = 1 ] || sim 120 shutdown "$U" || true
  echo "simülatör bırakıldı: $AD"; U=""
}
trap 'birak; rm -rf "$IS"' EXIT
if [ $DERLE = 1 ]; then
  node hazirla.mjs > /dev/null; npx cap sync ios > /dev/null; python3 arac/xcode_ekle.py > /dev/null
  rm -rf "$APP"; mkdir -p build; basla=build/.derleme_basladi; touch "$basla"; sleep 1
  xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator -destination "generic/platform=iOS Simulator" \
    -derivedDataPath build/dd CODE_SIGNING_ALLOWED=NO ARCHS=arm64 build > build/goruntu_derleme.log 2>&1 || { tail -n 30 build/goruntu_derleme.log; exit 1; }
  [ "$APP/App.debug.dylib" -nt "$basla" ] || { echo "HATA ürün bu derlemeden değil: $APP"; exit 1; }
fi
cek() {  # $1 dil, $2 sahne
  local ham="$CIKTI/ham/$K/$1/0$2.png" isaret i a="" b="" tur durdu
  mkdir -p "$(dirname "$ham")"; rm -f "$ham"; isaret="$(sim 60 get_app_container "$U" $P data)/Documents/ekran_hazir"
  { python3 -I -c "import json,sys
f={u['kimlik']:u['fiyat_usd'] for u in json.load(open('arac/urunler.json'))['urunler']}
print('window.__sahne='+json.dumps({'no':int(sys.argv[2]),'dil':sys.argv[1],'fiyat':f})+';')" "$1" "$2"; cat arac/goruntu_sahne.js; } > "$IS/sahne.js"
  for tur in 1 2 3; do
    sim 60 terminate "$U" $P > /dev/null 2>&1 || true; rm -f "$isaret"
    sim 180 launch "$U" $P -goruntuSahne "$IS/sahne.js" -AppleLanguages "($1)" -AppleLocale "$([ "$1" = tr ] && echo tr_TR || echo en_US)" > /dev/null || { sleep 5; continue; }
    for i in $(seq 200); do [ -e "$isaret" ] && break; sleep 0.5; done
    [ -e "$isaret" ] || { sim 60 io "$U" screenshot "$CIKTI/ham/hata_$K-$1-$2.png" > /dev/null 2>&1 || true; echo "$K $1 $2: hazır işareti gelmedi ($tur)"; continue; }
    grep '"ok":true' "$isaret" > /dev/null || { echo "$K $1 $2: $(cat "$isaret")"; continue; }
    durdu=0; a=""
    for i in $(seq 12); do
      sim 60 io "$U" screenshot --type png "$IS/h.png" > /dev/null 2>&1 || { sleep 2; continue; }
      b=$(md5 -q "$IS/h.png"); [ "$b" != "$a" ] || { durdu=1; break; }; a=$b; sleep 1
    done
    [ $durdu = 1 ] || { echo "$K $1 $2: ekran durulmadı ($tur)"; continue; }
    if [ $K = ios_iphone_69 ] && ! "$IS/cerceve" --ada "$IS/h.png"; then echo "$K $1 $2: Dinamik Ada ($tur)"; continue; fi
    cp "$IS/h.png" "$ham"; return 0
  done
  return 1
}
DUSEN=()
for h in "${AYGITLAR[@]}"; do
  aygit_bilgi "$h"
  if [ $CERCEVE = 0 ]; then
    [ -d "$APP" ] || { echo "HATA ürün yok: $APP (--derle)"; exit 1; }
    U=$(xcrun simctl list devices available | sed -n "s/^ *$AD (\([0-9A-F-]*\)).*/\1/p" | sed -n 1p)
    [ -n "$U" ] || { echo "HATA simülatör yok: $AD"; exit 1; }
    ACIKTI=1; xcrun simctl list devices booted | grep "$U" > /dev/null || { ACIKTI=0; sim 300 boot "$U"; }
    sim 900 bootstatus "$U" -b > /dev/null
    sim 120 status_bar "$U" override --time 9:41 --dataNetwork wifi --wifiBars 3 --cellularMode active --cellularBars 4 --operatorName "" --batteryState discharging --batteryLevel 100
    sim 600 install "$U" "$APP"
    for d in "${HAM[@]}"; do
      bas=$SECONDS; sonuc=TAMAM
      for s in "${SIRALAR[@]}"; do
        [ "$s" != 6 ] || [ "$K/$d" = ios_iphone_69/en ] || continue
        cek "$d" "$s" || { sonuc=DÜŞTÜ; DUSEN+=("$K/$d/$s"); }
      done
      echo "$(date +%H:%M:%S) $K $d $((SECONDS - bas)) sn $sonuc"
    done
    sim 60 uninstall "$U" $P || true
    birak
  fi
done
[ ${#DUSEN[@]} = 0 ] || { echo "HATA düşenler: ${DUSEN[*]}"; exit 1; }
[ ! -f "$CIKTI/ham/ios_iphone_69/en/06.png" ] || cp "$CIKTI/ham/ios_iphone_69/en/06.png" "$CIKTI/inceleme.png"
for h in "${AYGITLAR[@]}"; do aygit_bilgi "$h"; for d in $(json "print(*[k for k in d if k[0]!='_'])"); do cercevele "$d"; done; echo "$K çerçeveler tamam"; done
