#!/usr/bin/env python3
"""Capacitor'ın ürettiği iOS projesine Umi'nin yerel parçalarını bağlar (C-03, C-04). Tekrar koşulabilir: var olanı yeniden eklemez.
`npm run sync` sonunda çalışır; `npx cap add ios` ile ios/ baştan üretilirse de aynı kurulum çıkar. Elle Xcode'da eklenmez.
  1. uygulama/ios-kaynak/*.swift → App hedefinin derleme listesine (dosyalar kopyalanmaz, ../../ios-kaynak yolundan okunur)
  2. İlk ekran UmiViewController (cihaz içi okuma eklentisini kaydeder): SceneDelegate.swift ve Main.storyboard
  3. Info.plist: izin açıklamaları (kamera: fotoğraf çek ve barkod okutma; fotoğraflara kaydetme: paylaşım ekranındaki "Görüntüyü
     Kaydet"); çevirileri ios-kaynak/<dil>.lproj/InfoPlist.strings (bu araç üretir, i18n/diller.json'daki her dil için; projeye
     değişken grup olarak bağlanır). Firebase Analytics toplaması açılışta kapalı (js/arayuz_olcum.js ölçüm ayarı açıksa açar),
     reklam sinyali, reklam ağı kaydı ve IDFV kapalı
  4. uygulama/ios-kaynak/*.plist, *.xcprivacy → App hedefinin Resources aşamasına (FirebaseUmi.plist: Firebase yalnız izinle başlar; PrivacyInfo.xcprivacy)
  5. Tek açılış ekranı (D-ACILIS-MARKA): ios-kaynak/acilis/LaunchScreen.storyboard ve *.imageset → ios/App/App/ (bayt bayt kopya;
     Capacitor'ın varsayılan Splash.imageset'i silinir). Bekleme süresi js/uygulama_acilis.js'te.
Denetim: --denetim ile hiçbir şey yazmaz, eksik varsa 1 döner (test/hazirla_test.mjs kullanır)."""
import hashlib
import json
import os
import plistlib
import re
import sys

KOK = os.environ.get("UMI_UYGULAMA_KOK") or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # test geçici kopyada koşar
DEPO = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))   # dil listesi depodan (test geçici kopyada da)
PROJE = os.path.join(KOK, "ios", "App", "App.xcodeproj", "project.pbxproj")
SAHNE = os.path.join(KOK, "ios", "App", "App", "Base.lproj", "Main.storyboard")
PLIST = os.path.join(KOK, "ios", "App", "App", "Info.plist")
SAHNE_TEMSILCI = os.path.join(KOK, "ios", "App", "App", "SceneDelegate.swift")
KAYNAK = os.path.join(KOK, "ios-kaynak")
# İzin açıklamaları: sistemin izin penceresinde görünür. Info.plist'e İngilizcesi yazılır; her dilin metni <dil>.lproj/InfoPlist.strings'e
# (denetim IOS-12 / cok-dil-5: Türkçe telefonda kamera izni İngilizce çıkıyordu; cok-dil-3: fotoğraflara kaydetme metni hiç yoktu,
# paylaşım ekranından "Görüntüyü Kaydet" uygulamayı kapatabilir). i18n/diller.json'daki her dilin metni burada olmalı; yoksa araç durur.
# Bozma turu 17.12.2026 B8: "metin telefonda okunur" tek başına yanlış vaatti; telefonun okuyamadığı fotoğraf yazı tanıma sunucusuna gider
# (okuma.md §1 ve §6; kural 21.12.2026: Google'a yalnız telefon okuyamazsa gidilir).
IZIN = {
    "NSCameraUsageDescription": {
        "en": "Umi reads the ingredient list and the barcode with the camera. Photos are read on your phone; "
              "if your phone cannot read the text, the photo is sent to our server for text recognition and is not stored.",
        "tr": "Umi içindekiler listesini ve barkodu kamerayla okur. Fotoğraf telefonunuzda okunur; telefonunuz yazıyı okuyamazsa "
              "fotoğraf yazı tanıma için sunucumuza gönderilir ve saklanmaz.",
    },
    "NSPhotoLibraryAddUsageDescription": {
        "en": "Umi saves the result card to your photos only when you choose Save Image while sharing. It does not read your photos.",
        "tr": "Umi, sonuç kartını yalnızca paylaşırken Görüntüyü Kaydet'i seçtiğinizde fotoğraflarınıza kaydeder. Fotoğraflarınızı okumaz.",
    },
}
KAMERA = IZIN["NSCameraUsageDescription"]["en"]
DILLER = sorted(json.load(open(os.path.join(DEPO, "i18n", "diller.json"), encoding="utf-8"))["diller"])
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


# 1) Swift kaynakları. Derleme aşaması App hedefinin kendi Sources aşamasıdır (PBXNativeTarget "App" › buildPhases); dosyadaki ilk
#    Sources aşaması değil (bozma turu 17.12.2026 B9: şablona ikinci hedef eklenirse kaynaklar ona bağlanıyor, denetim "tam" diyordu).
def app_kaynak(q, isa="PBXSourcesBuildPhase"):
    m = re.search(r"/\* Begin PBXNativeTarget section \*/(.*?)/\* End PBXNativeTarget section \*/", q, re.S)
    hedef = [b for b in re.findall(r"\n\t\t[0-9A-F]{24} /\* [^*]+ \*/ = \{\s*isa = PBXNativeTarget;(.*?)\n\t\t\};", m.group(1) if m else "", re.S)
             if re.search(r"\n\t\t\tname = App;", b)]
    if len(hedef) != 1:
        sys.exit("xcode_ekle: App hedefi (PBXNativeTarget) tek değil: %d (Capacitor şablonu değişmiş olabilir)" % len(hedef))
    asama = re.search(r"buildPhases = \((.*?)\);", hedef[0], re.S)
    for a in re.findall(r"([0-9A-F]{24}) /\*", asama.group(1) if asama else ""):
        k = re.search(r"\n\t\t" + a + r" /\* [^*]+ \*/ = \{\s*isa = " + isa + r";\s*buildActionMask = \d+;\s*files = \(", q)
        if k:
            son = q.index(");", k.end())
            return k.end(), son
    sys.exit("xcode_ekle: App hedefinin %s aşaması bulunamadı (Capacitor şablonu değişmiş olabilir)" % isa)


p = open(PROJE, encoding="utf-8").read()
q = p
for ad in sorted(f for f in os.listdir(KAYNAK) if f.endswith(".swift")):
    ref, bf = kimlik(ad, "ref"), kimlik(ad, "bf")
    if ref not in q:
        q = q.replace("/* End PBXBuildFile section */",
                      f"\t\t{bf} /* {ad} in Sources */ = {{isa = PBXBuildFile; fileRef = {ref} /* {ad} */; }};\n/* End PBXBuildFile section */", 1)
        q = q.replace("/* End PBXFileReference section */",
                      f"\t\t{ref} /* {ad} */ = {{isa = PBXFileReference; lastKnownFileType = sourcecode.swift; path = ../../ios-kaynak/{ad}; sourceTree = SOURCE_ROOT; }};\n/* End PBXFileReference section */", 1)
        q, n1 = re.subn(r"(/\* App \*/ = \{\s*isa = PBXGroup;\s*children = \()", lambda m: m.group(1) + f"\n\t\t\t\t{ref} /* {ad} */,", q, count=1)
        if not n1:
            sys.exit("xcode_ekle: App grubu bulunamadı (Capacitor şablonu değişmiş olabilir)")
    bas, son = app_kaynak(q)
    if bf not in q[bas:son]:
        q = q[:bas] + f"\n\t\t\t\t{bf} /* {ad} in Sources */," + q[bas:]
yaz(PROJE, p, q, "Swift kaynakları")

# 4) Paket dosyaları (Firebase yapılandırması, gizlilik manifesti): kaynak ios-kaynak/'ta, Resources aşamasından pakete kopyalanır.
p = q
TUR = {".plist": "text.plist.xml", ".xcprivacy": "text.xml"}
for ad in sorted(f for f in os.listdir(KAYNAK) if f.endswith(tuple(TUR))):
    ref, bf = kimlik(ad, "ref"), kimlik(ad, "bf")
    if ref not in q:
        q = q.replace("/* End PBXBuildFile section */",
                      f"\t\t{bf} /* {ad} in Resources */ = {{isa = PBXBuildFile; fileRef = {ref} /* {ad} */; }};\n/* End PBXBuildFile section */", 1)
        q = q.replace("/* End PBXFileReference section */",
                      f"\t\t{ref} /* {ad} */ = {{isa = PBXFileReference; lastKnownFileType = {TUR[os.path.splitext(ad)[1]]}; path = ../../ios-kaynak/{ad}; sourceTree = SOURCE_ROOT; }};\n/* End PBXFileReference section */", 1)
        q, n1 = re.subn(r"(/\* App \*/ = \{\s*isa = PBXGroup;\s*children = \()", lambda m: m.group(1) + f"\n\t\t\t\t{ref} /* {ad} */,", q, count=1)
        if not n1:
            sys.exit("xcode_ekle: App grubu bulunamadı (Capacitor şablonu değişmiş olabilir)")
    bas, son = app_kaynak(q, "PBXResourcesBuildPhase")
    if bf not in q[bas:son]:
        q = q[:bas] + f"\n\t\t\t\t{bf} /* {ad} in Resources */," + q[bas:]
# 4b) İzin açıklamalarının çevirileri: ios-kaynak/<dil>.lproj/InfoPlist.strings üretilir (elle düzenlenmez) ve tek değişken grup
#     (PBXVariantGroup "InfoPlist.strings") olarak App hedefinin Resources aşamasına bağlanır; diller knownRegions'a eklenir.
for anahtar, metinler in IZIN.items():
    yok = [dl for dl in DILLER if not (metinler.get(dl) or "").strip()]
    if yok:
        sys.exit("xcode_ekle: %s için metin yok: %s (arac/xcode_ekle.py IZIN; i18n/diller.json'daki her dil gerekir)" % (anahtar, ", ".join(yok)))
for dl in DILLER:
    yol = os.path.join(KAYNAK, dl + ".lproj", "InfoPlist.strings")
    kacis = lambda v: v.replace("\\", "\\\\").replace('"', '\\"')
    icerik = "/* Üretilir: uygulama/arac/xcode_ekle.py IZIN (elle düzenlenmez) */\n" + "".join(
        '"%s" = "%s";\n' % (a, kacis(IZIN[a][dl])) for a in sorted(IZIN))
    eski = open(yol, encoding="utf-8").read() if os.path.exists(yol) else None
    if eski != icerik:
        eksik.append("izin metni (" + dl + ")")
        if not denetim:
            os.makedirs(os.path.dirname(yol), exist_ok=True)
            with open(yol, "w", encoding="utf-8") as f:
                f.write(icerik)
VG, VG_BF = kimlik("InfoPlist.strings", "vg"), kimlik("InfoPlist.strings", "bf")
if VG not in q:
    if "/* End PBXVariantGroup section */" not in q:
        sys.exit("xcode_ekle: PBXVariantGroup bölümü bulunamadı (Capacitor şablonu değişmiş olabilir)")
    q = q.replace("/* End PBXVariantGroup section */",
                  f"\t\t{VG} /* InfoPlist.strings */ = {{\n\t\t\tisa = PBXVariantGroup;\n\t\t\tchildren = (\n\t\t\t);\n\t\t\tname = InfoPlist.strings;\n"
                  f"\t\t\tsourceTree = \"<group>\";\n\t\t}};\n/* End PBXVariantGroup section */", 1)
    q = q.replace("/* End PBXBuildFile section */",
                  f"\t\t{VG_BF} /* InfoPlist.strings in Resources */ = {{isa = PBXBuildFile; fileRef = {VG} /* InfoPlist.strings */; }};\n/* End PBXBuildFile section */", 1)
    q, n1 = re.subn(r"(/\* App \*/ = \{\s*isa = PBXGroup;\s*children = \()", lambda m: m.group(1) + f"\n\t\t\t\t{VG} /* InfoPlist.strings */,", q, count=1)
    if not n1:
        sys.exit("xcode_ekle: App grubu bulunamadı (Capacitor şablonu değişmiş olabilir)")
for dl in DILLER:
    ad = dl + ".lproj/InfoPlist.strings"
    ref = kimlik(ad, "ref")
    if ref not in q:
        q = q.replace("/* End PBXFileReference section */",
                      f"\t\t{ref} /* {dl} */ = {{isa = PBXFileReference; fileEncoding = 4; lastKnownFileType = text.plist.strings; name = {dl}; path = ../../ios-kaynak/{ad}; sourceTree = SOURCE_ROOT; }};\n/* End PBXFileReference section */", 1)
    g = re.search(r"\n\t\t" + VG + r" /\* InfoPlist\.strings \*/ = \{\s*isa = PBXVariantGroup;\s*children = \(", q)
    if not g:
        sys.exit("xcode_ekle: InfoPlist.strings grubu bulunamadı")
    if ref not in q[g.end():q.index(");", g.end())]:
        q = q[:g.end()] + f"\n\t\t\t\t{ref} /* {dl} */," + q[g.end():]
    bolge = re.search(r"knownRegions = \((.*?)\);", q, re.S)
    if not bolge:
        sys.exit("xcode_ekle: knownRegions bulunamadı (Capacitor şablonu değişmiş olabilir)")
    if not re.search(r"\n\s*" + re.escape(dl) + r",", bolge.group(1)):
        q = q[:bolge.end(1)].rstrip("\t") + f"\t\t\t\t{dl},\n\t\t\t" + q[bolge.end(1):]
bas, son = app_kaynak(q, "PBXResourcesBuildPhase")
if VG_BF not in q[bas:son]:
    q = q[:bas] + f"\n\t\t\t\t{VG_BF} /* InfoPlist.strings in Resources */," + q[bas:]
# ios-kaynak'tan kalkmış (adı değişmiş) dosyanın eski bağları silinir (17.12.2026: GoogleService-Info.plist → FirebaseUmi.plist;
# eski ad pakette kalırsa eklenti Firebase'i izinsiz başlatır)
for ad in sorted(set(re.findall(r"path = \.\./\.\./ios-kaynak/([^;]+);", q))):
    if not os.path.exists(os.path.join(KAYNAK, ad)):
        for k in (kimlik(ad, "ref"), kimlik(ad, "bf")):
            q = re.sub(r"\n[^\n]*" + k + r"[^\n]*", "", q)
yaz(PROJE, p, q, "paket dosyaları")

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
# Firebase: toplama açılışta kapalı; ölçüm ayarı açıksa js/arayuz_olcum.js setEnabled(true) der (ayar kapalıyken ilk açılış bile gitmez).
ISTENEN = {"NSCameraUsageDescription": KAMERA, "NSPhotoLibraryAddUsageDescription": IZIN["NSPhotoLibraryAddUsageDescription"]["en"],
           "FIREBASE_ANALYTICS_COLLECTION_ENABLED": False,
           "GOOGLE_ANALYTICS_DEFAULT_ALLOW_AD_PERSONALIZATION_SIGNALS": False,
           "GOOGLE_ANALYTICS_REGISTRATION_WITH_AD_NETWORK_ENABLED": False, "GOOGLE_ANALYTICS_IDFV_COLLECTION_ENABLED": False,
           # Uygulama içi diller (gözlem 0141, kapı D-DIL-LISTESI): web katmanının dilleri pakete de bildirilir; tek kaynak i18n/diller.json
           "CFBundleLocalizations": DILLER,
           # İhracat uyumu (kapı L-SIFRELEME): yalnız işletim sisteminin HTTPS'i kullanılır, muaf şifreleme
           "ITSAppUsesNonExemptEncryption": False,
           # Yalnız elle verilen ekran adları gitsin; UIViewController sınıfına dayalı otomatik screen_view yok (bozma turu B6)
           "FirebaseAutomaticScreenReportingEnabled": False,
           # İzin verilene dek analitik kimliği ve depolama yok (Consent Mode varsayılanı reddedilmiş; bozma turu 2 Y1: izinsiz
           # ilk açılışta app_instance_id üretildi ve Installation ID istendi). "İzin ver" → js/uygulama_olcum.js setConsent GRANTED.
           "GOOGLE_ANALYTICS_DEFAULT_ALLOW_ANALYTICS_STORAGE": False, "GOOGLE_ANALYTICS_DEFAULT_ALLOW_AD_STORAGE": False,
           "GOOGLE_ANALYTICS_DEFAULT_ALLOW_AD_USER_DATA": False,
}
# Kaldırılan anahtarlar: FirebaseDataCollectionDefaultEnabled false (17.12.2026'da eklenip aynı gün kaldırıldı): Firebase artık yalnız izinle
# başladığı için gizliliğe katkısı yok, izin sonrası Firebase bileşenlerinin veri göndermesini sessizce engelleyebilirdi (bozma turu 3).
ISTENMEYEN = ("FirebaseDataCollectionDefaultEnabled",)
fark = [a for a, v in ISTENEN.items() if pl.get(a) is not v and pl.get(a) != v or type(pl.get(a)) is not type(v)]
fark += [a + " (silindi)" for a in ISTENMEYEN if a in pl]
if fark:
    pl.update(ISTENEN)
    for a in ISTENMEYEN: pl.pop(a, None)
    eksik.append("Info.plist: " + ", ".join(fark))
    if not denetim:
        with open(PLIST, "wb") as f:
            plistlib.dump(pl, f)

# 5) Açılış ekranı
import shutil
ACILIS = os.path.join(KAYNAK, "acilis")
APP = os.path.join(KOK, "ios", "App", "App")
VARLIK = os.path.join(APP, "Assets.xcassets")


def kopya(kaynak, hedef, ne):
    a = open(kaynak, "rb").read()
    if not os.path.exists(hedef) or open(hedef, "rb").read() != a:
        eksik.append(ne)
        if not denetim:
            os.makedirs(os.path.dirname(hedef), exist_ok=True)
            with open(hedef, "wb") as f:
                f.write(a)


kopya(os.path.join(ACILIS, "LaunchScreen.storyboard"), os.path.join(APP, "Base.lproj", "LaunchScreen.storyboard"), "açılış ekranı")
for g in sorted(x for x in os.listdir(ACILIS) if x.endswith(".imageset")):
    hedef_g = os.path.join(VARLIK, g)
    fazla = set(os.listdir(hedef_g)) - set(os.listdir(os.path.join(ACILIS, g))) if os.path.isdir(hedef_g) else set()
    if fazla:
        eksik.append(g + " fazla dosya")
        if not denetim:
            for f in fazla:
                os.remove(os.path.join(hedef_g, f))
    for f in sorted(os.listdir(os.path.join(ACILIS, g))):
        kopya(os.path.join(ACILIS, g, f), os.path.join(hedef_g, f), g)
if os.path.isdir(os.path.join(VARLIK, "Splash.imageset")):
    eksik.append("varsayılan Splash görseli")
    if not denetim:
        shutil.rmtree(os.path.join(VARLIK, "Splash.imageset"))

if denetim:
    print("xcode_ekle denetim: " + ("eksik: " + ", ".join(eksik) if eksik else "tam"))
    sys.exit(1 if eksik else 0)
print("xcode_ekle: " + ("eklendi: " + ", ".join(eksik) if eksik else "zaten tam"))
