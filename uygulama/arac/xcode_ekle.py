#!/usr/bin/env python3
"""Capacitor'ın ürettiği iOS projesine Umi'nin yerel parçalarını bağlar (C-03, C-04). Tekrar koşulabilir: var olanı yeniden eklemez.
`npm run sync` sonunda çalışır; `npx cap add ios` ile ios/ baştan üretilirse de aynı kurulum çıkar. Elle Xcode'da eklenmez.
  1. uygulama/ios-kaynak/*.swift → App hedefinin derleme listesine (dosyalar kopyalanmaz, ../../ios-kaynak yolundan okunur)
  2. İlk ekran UmiViewController (cihaz içi okuma eklentisini kaydeder): SceneDelegate.swift ve Main.storyboard
  3. Info.plist: kamera izni açıklaması (web görünümündeki fotoğraf çek ve canlı barkod okutma)
Denetim: --denetim ile hiçbir şey yazmaz, eksik varsa 1 döner (test/hazirla_test.mjs kullanır)."""
import hashlib
import os
import plistlib
import re
import sys

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PROJE = os.path.join(KOK, "ios", "App", "App.xcodeproj", "project.pbxproj")
SAHNE = os.path.join(KOK, "ios", "App", "App", "Base.lproj", "Main.storyboard")
PLIST = os.path.join(KOK, "ios", "App", "App", "Info.plist")
SAHNE_TEMSILCI = os.path.join(KOK, "ios", "App", "App", "SceneDelegate.swift")
KAYNAK = os.path.join(KOK, "ios-kaynak")
KAMERA = ("Umi reads the ingredient list and the barcode from the photo you take. "
          "Text and barcodes are read on your phone; the photo is not stored.")
denetim = "--denetim" in sys.argv
eksik = []


def kimlik(ad, tur):  # pbxproj nesne kimliği: 24 onaltılık, ada göre sabit (her koşuda aynı)
    return hashlib.sha1(f"umi:{tur}:{ad}".encode()).hexdigest()[:24].upper()


def yaz(yol, eski, yeni, ne):
    if eski == yeni:
        return
    eksik.append(ne)
    if not denetim:
        with open(yol, "w", encoding="utf-8") as f:
            f.write(yeni)


# 1) Swift kaynakları
p = open(PROJE, encoding="utf-8").read()
q = p
for ad in sorted(f for f in os.listdir(KAYNAK) if f.endswith(".swift")):
    ref, bf = kimlik(ad, "ref"), kimlik(ad, "bf")
    if ref in q:
        continue
    q = q.replace("/* End PBXBuildFile section */",
                  f"\t\t{bf} /* {ad} in Sources */ = {{isa = PBXBuildFile; fileRef = {ref} /* {ad} */; }};\n/* End PBXBuildFile section */", 1)
    q = q.replace("/* End PBXFileReference section */",
                  f"\t\t{ref} /* {ad} */ = {{isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = ../../ios-kaynak/{ad}; sourceTree = SOURCE_ROOT; }};\n/* End PBXFileReference section */", 1)
    q, n1 = re.subn(r"(/\* App \*/ = \{\s*isa = PBXGroup;\s*children = \()", lambda m: m.group(1) + f"\n\t\t\t\t{ref} /* {ad} */,", q, count=1)
    q, n2 = re.subn(r"(isa = PBXSourcesBuildPhase;\s*buildActionMask = \d+;\s*files = \()", lambda m: m.group(1) + f"\n\t\t\t\t{bf} /* {ad} in Sources */,", q, count=1)
    if not (n1 and n2):
        sys.exit("xcode_ekle: App grubu ya da derleme aşaması bulunamadı (Capacitor şablonu değişmiş olabilir)")
yaz(PROJE, p, q, "Swift kaynakları")

# 2) İlk ekran. Capacitor 8 şablonu kök ekranı SceneDelegate.swift'te kurar (storyboard ancak sahne temsilcisi yoksa okunur):
#    ikisi de UmiViewController'a çevrilir. 17.12.2026: yalnız storyboard çevrilince eklenti kaydedilmedi; simülatör testi yakaladı.
d = open(SAHNE_TEMSILCI, encoding="utf-8").read()
e = d.replace("window?.rootViewController = CAPBridgeViewController()", "window?.rootViewController = UmiViewController()")
if "UmiViewController()" not in e:
    sys.exit("xcode_ekle: SceneDelegate.swift'te kök ekran satırı bulunamadı (Capacitor şablonu değişmiş olabilir)")
yaz(SAHNE_TEMSILCI, d, e, "kök ekran (SceneDelegate)")
s = open(SAHNE, encoding="utf-8").read()
t = s.replace('customClass="CAPBridgeViewController" customModule="Capacitor" sceneMemberID',
              'customClass="UmiViewController" customModule="App" customModuleProvider="target" sceneMemberID')
if 'customClass="UmiViewController"' not in t:
    sys.exit("xcode_ekle: Main.storyboard'da Capacitor ekranı bulunamadı")
yaz(SAHNE, s, t, "ilk ekran")

# 3) Info.plist
with open(PLIST, "rb") as f:
    pl = plistlib.load(f)
if pl.get("NSCameraUsageDescription") != KAMERA:
    pl["NSCameraUsageDescription"] = KAMERA
    eksik.append("kamera izni")
    if not denetim:
        with open(PLIST, "wb") as f:
            plistlib.dump(pl, f)

if denetim:
    print("xcode_ekle denetim: " + ("eksik: " + ", ".join(eksik) if eksik else "tam"))
    sys.exit(1 if eksik else 0)
print("xcode_ekle: " + ("eklendi: " + ", ".join(eksik) if eksik else "zaten tam"))
