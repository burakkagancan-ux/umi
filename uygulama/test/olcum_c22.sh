#!/bin/bash
# C-22 ölçümü, cihaz içi okuma adımı (CI'da değil; yalnız macOS): bash uygulama/test/olcum_c22.sh <set klasörü> [dil,dil,…]
# Set klasörü test/uret_c22.js'in çıktısıdır (<set>/<dil>/liste.json + fotoğraflar). Her dil uygulamanın kendi dil listesiyle okunur
# (js/yerel_oku.js yerelDiller: [o dilin Apple kodu, tr-TR, en-US]; Apple'ın desteklemediği dilde tr-TR, en-US). Çıktı <set>/<dil>/cihaz.json.
# Var olan cihaz.json yeniden üretilmez (silerek yeniden okutulur). Sonra: node test/olcum_c22.js <set>
set -euo pipefail
cd "$(dirname "$0")"
[ "$(uname)" = "Darwin" ] || { echo "Apple Vision yalnız macOS'ta"; exit 1; }
SET="$(cd "$1" && pwd)"
arac="$(mktemp -d)/olcum_c22"
swiftc -O -o "$arac" ../ios-kaynak/YerelOkuma.swift olcum_c22/main.swift
DILLER="${2:-$(cd "$SET" && for d in */liste.json; do printf '%s,' "${d%%/*}"; done)}"
IFS=',' read -r -a liste <<< "$DILLER"
for d in "${liste[@]}"; do
  [ -n "$d" ] || continue
  [ -f "$SET/$d/liste.json" ] || { echo "$d: liste.json yok"; exit 1; }
  if [ -f "$SET/$d/cihaz.json" ]; then echo "$d: cihaz.json var, atlandı"; continue; fi
  apple="$(node -e 'import("../../js/yerel_oku.js").then(m=>console.log(m.yerelDiller(process.argv[1]).join(",")))' "$d")"
  fotolar=()
  while IFS= read -r f; do fotolar+=("$SET/$d/$f.jpg"); done < <(node -e 'for(const e of require(process.argv[1]).etiketler)console.log(e.ad)' "$SET/$d/liste.json")
  [ "${#fotolar[@]}" -gt 0 ] || { echo "$d: etiket yok"; continue; }
  "$arac" --diller "$apple" --cikti "$SET/$d/cihaz.json.yaziliyor" "${fotolar[@]}"
  mv "$SET/$d/cihaz.json.yaziliyor" "$SET/$d/cihaz.json"
done
