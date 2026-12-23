#!/bin/bash
# Uygulamanın simülatörde uçtan uca öz-sınaması (C-03, C-04): bash uygulama/test/simulator_test.sh
# Debug derlenir, iPhone simülatörüne kurulur, -yerelDeneme ile açılır; son ekran build/simulator_son.png. UmiViewController (yalnız Debug) önce
# modelin ısınmasını bekler, sonra iki aşama sürer: (1) ocr.html'de galeri girdisine yazılı bir etiket verir; sayfa onu kendi akışıyla okur:
# dosya girdisi → köprü (YerelOku) → Apple Vision → içerik kutusu → analiz. (2) İkinci etiketi köprünün yerel kaynak yolundan verir
# (tarayıcının ve seçicinin döndüğü yanıt biçimi): önizleme dosyası web görünümünde açılır, okuma metinOku({kaynak}) ile telefonda biter.
# Sonuç uygulamanın Documents/yerel_deneme.json dosyasından okunur.
# Denetlenen: köprü bulundu, model sağlam ısındı, iki aşamada da cihazda okundu ("telefonda" durum mesajı), metinde içerik var, analiz
# kartı çizildi, önizleme açıldı. Kamera ve sistem seçicisinin ekranı sınanmaz (simülatörde kamera yok).
# Ağ taklidi yok: güven yüksek olduğu için Worker'a gidilmemesi beklenir (karma kural) ama burada ölçülmez (kabul testi ölçer).
# CI'da değil (simülatör ister). Simülatörü açık bırakmaz.
set -euo pipefail
cd "$(dirname "$0")/.."
AYGIT="${AYGIT:-iPhone 17}"
PAKET=com.burakkagancan.umi
node hazirla.mjs >/dev/null && npx cap sync ios >/dev/null && python3 arac/xcode_ekle.py >/dev/null
APP=build/dd/Build/Products/Debug-iphonesimulator/App.app
# Eski ürün silinir ve yeni ürün derleme başlangıcından yeni olmalı: git (rebase, checkout) kaynağın zamanını yenilerken Xcode içerik aynı
# diye yeniden bağlamayabiliyor; zaman karşılaştırması o zaman yanlış "eski" diyordu (17.12.2026)
rm -rf "$APP"; mkdir -p build; BASLA=build/.derleme_basladi; touch "$BASLA"; sleep 1
xcodebuild -project ios/App/App.xcodeproj -scheme App -configuration Debug -sdk iphonesimulator -destination "platform=iOS Simulator,name=$AYGIT" \
  -derivedDataPath build/dd CODE_SIGNING_ALLOWED=NO build > build/simulator_derleme.log 2>&1 || { tail -n 30 build/simulator_derleme.log; exit 1; }
[ "$APP/App.debug.dylib" -nt "$BASLA" ] || { echo "derleme ürünü bu derlemeden değil: $APP"; exit 1; }   # Debug'da kod App.debug.dylib içinde
KIM=$(xcrun simctl list devices available | grep -F "    $AYGIT (" | head -n 1 | sed -E 's/.*\(([0-9A-F-]{36})\).*/\1/')
[ -n "$KIM" ] || { echo "simülatör yok: $AYGIT"; exit 1; }
acik=$(xcrun simctl list devices booted | grep -c "$KIM" || true)
[ "$acik" = 0 ] && xcrun simctl boot "$KIM"
trap '[ "$acik" = 0 ] && xcrun simctl shutdown "$KIM" >/dev/null 2>&1 || true' EXIT
xcrun simctl bootstatus "$KIM" -b >/dev/null
xcrun simctl install "$KIM" "$APP"
VERI=$(xcrun simctl get_app_container "$KIM" "$PAKET" data)
rm -f "$VERI/Documents/yerel_deneme.json"
xcrun simctl launch --terminate-running-process "$KIM" "$PAKET" -yerelDeneme >/dev/null
for _ in $(seq 1 220); do [ -s "$VERI/Documents/yerel_deneme.json" ] && break; sleep 1; done
xcrun simctl io "$KIM" screenshot build/simulator_son.png >/dev/null 2>&1 || true
xcrun simctl terminate "$KIM" "$PAKET" >/dev/null 2>&1 || true
[ -s "$VERI/Documents/yerel_deneme.json" ] || { echo "HATA: sonuç dosyası gelmedi (220 sn); ekran: build/simulator_son.png"; exit 1; }
satir=$(cat "$VERI/Documents/yerel_deneme.json")
echo "$satir"
node -e '
const j=JSON.parse(process.argv[1]);let h=0;const ok=(c,m)=>{if(c)console.log("ok  ",m);else{h++;console.log("HATA",m)}};
ok(j.ok,"akış tamamlandı"+(j.hata?": "+j.hata:""));
ok(j.kopru===true,"uygulamada köprü (YerelOku) bulundu");
const i=j.isinma||{};
ok(i.saglam===true&&i.bulunan===i.beklenen,"model ısındı ve kendini sınadı: sağlam, "+i.bulunan+"/"+i.beklenen+" satır, "+i.ms+" ms (açılıştan "+j.isinma_bekleme+" ms sonra hazır)");
ok(/telefonda|on your phone/i.test(j.durum||""),"1. aşama (dosya girdisi) cihazda okundu (durum: "+j.durum+")");
ok(/fındık/i.test(j.metin||"")&&/buğday/i.test(j.metin||""),"1. aşama Türkçe metin okundu: "+(j.metin||"").replace(/\n/g," | "));
ok(j.kart>0,"1. aşama analiz kartı çizildi: "+j.kart);
const k=j.kaynak||{};
ok(/\.jpg$/.test(k.yol||"")&&Array.isArray(k.boyut)&&k.boyut[0]>0,"2. aşama: köprü yerel kaynak yanıtı verdi (önizleme "+k.yol+", "+(k.boyut||[]).join("x")+", hazırlık "+k.sure+" ms)");
const ko=j.kaynak_oku||{};
ok(/telefonda|on your phone/i.test(j.durum2||""),"2. aşama (yerel kaynak) cihazda okundu (durum: "+j.durum2+"; köprüde okuma "+(ko.hata?"hata "+ko.hata:ko.sure+" ms, "+ko.gecis+"/"+ko.plan+" geçiş, güven "+ko.guven)+")");
ok(/susam/i.test(j.metin2||"")&&/çavdar/i.test(j.metin2||""),"2. aşama Türkçe metin okundu: "+(j.metin2||"").replace(/\n/g," | "));
ok(j.onizleme===true&&(j.onizleme_boyut||[])[0]>0,"2. aşama: önizleme dosyası web görünümünde açıldı ("+(j.onizleme_boyut||[]).join("x")+")");
console.log(h?"\n"+h+" HATA":"\ntüm testler geçti (fotoğraftan sonuca: dosya girdisi "+j.okuma_ms+" ms, yerel kaynak "+j.okuma2_ms+" ms; simülatör, iPhone değil)");process.exit(h?1:0)' "$satir"
