#!/usr/bin/env python3
"""arac/xcode_ekle.py testi (C-03): python3 test/xcode_ekle_test.py
Geçici kopyada koşar (depodaki ios/ değişmez). Denetlenen:
  - Umi satırları silinmiş şablonda araç her Swift kaynağını App hedefinin kendi Sources aşamasına bağlar; dosyada App'ten ÖNCE gelen
    başka bir hedefin Sources aşaması boş kalır (bozma turu 17.12.2026 B9: ilk Sources aşamasına bağlıyor, denetim "tam" diyordu)
  - ikinci koşu hiçbir şey değiştirmez, --denetim "tam" ve 0 döner; kaynak başka hedefteyse --denetim eksik der
  - ios-kaynak/ altındaki paket dosyaları (GoogleService-Info.plist, PrivacyInfo.xcprivacy) App hedefinin Resources aşamasına bağlanır
  - Info.plist: Firebase Analytics toplaması açılışta kapalı (ölçüm ayarı açıksa js/arayuz_olcum.js açar), reklam sinyali, reklam ağı
    kaydı ve IDFV kapalı; capacitor.config.json eklentiyi IDFA'sız (AnalyticsWithoutAdIdSupport) bağlar
  - Tek açılış ekranı (D-ACILIS-MARKA): ios-kaynak/acilis/ LaunchScreen.storyboard ve AcilisLogo/AcilisImza görselleri projeye
    bayt bayt kopyalanır, Capacitor'ın varsayılan Splash görseli kalkar; capacitor.config SplashScreen launchAutoHide false
"""
import json, plistlib
import os, re, shutil, subprocess, sys, tempfile, hashlib
U = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
hata = 0
def ok(c, m):
    global hata
    print(("ok   " if c else "HATA ") + m)
    hata += 0 if c else 1
def kimlik(ad, tur): return hashlib.sha1(f"umi:{tur}:{ad}".encode()).hexdigest()[:24].upper()
if not os.path.exists(os.path.join(U, "ios", "App", "App.xcodeproj", "project.pbxproj")):
    print("ATLANDI ios/ yok"); sys.exit(0)
SWIFT = sorted(f for f in os.listdir(os.path.join(U, "ios-kaynak")) if f.endswith(".swift"))
KAYNAKLAR = sorted(f for f in os.listdir(os.path.join(U, "ios-kaynak")) if f.endswith((".plist", ".xcprivacy")))
# Firebase yapılandırması varsayılan adla (GoogleService-Info.plist) pakette OLMAZ: eklenti onu bulunca açılışta Firebase'i başlatıyor ve
# SDK izin verilmeden app_instance_id üretip Installation ID istiyordu (bozma turu 2 Y1, simülatör kabı 17.12.2026). Firebase yalnız izinle,
# FirebaseIzinEklentisi.baslat ile FirebaseUmi.plist'ten başlatılır.
ok(KAYNAKLAR == ["FirebaseUmi.plist", "PrivacyInfo.xcprivacy"], "paket dosyaları ios-kaynak'ta (GoogleService-Info.plist yok): " + ", ".join(KAYNAKLAR))
gs = plistlib.load(open(os.path.join(U, "ios-kaynak", "FirebaseUmi.plist"), "rb")) if "FirebaseUmi.plist" in KAYNAKLAR else {}
ok(gs.get("BUNDLE_ID") == "com.burakkagancan.umi" and gs.get("PROJECT_ID") == "umi-bkc", "FirebaseUmi.plist Umi'nin: " + str(gs.get("BUNDLE_ID")))
EK = open(os.path.join(U, "ios-kaynak", "FirebaseIzinEklentisi.swift"), encoding="utf-8").read() if os.path.exists(os.path.join(U, "ios-kaynak", "FirebaseIzinEklentisi.swift")) else ""
ok('jsName = "FirebaseIzin"' in EK and '"baslat"' in EK and 'forResource: "FirebaseUmi"' in EK and "FirebaseApp.configure(options:" in EK,
   "izinle başlatan eklenti: FirebaseIzin.baslat FirebaseUmi.plist'ten yapılandırır")
ok("registerPluginInstance(FirebaseIzinEklentisi())" in open(os.path.join(U, "ios-kaynak", "UmiViewController.swift"), encoding="utf-8").read(),
   "UmiViewController izin eklentisini kaydeder")
GERCEK = open(os.path.join(U, "ios", "App", "App.xcodeproj", "project.pbxproj"), encoding="utf-8").read()
ok("GoogleService-Info.plist" not in GERCEK, "gerçek Xcode projesinde GoogleService-Info.plist bağlantısı kalmadı (eski bağ silinir)")
yap = json.load(open(os.path.join(U, "capacitor.config.json"), encoding="utf-8"))
ok(yap.get("experimental", {}).get("ios", {}).get("spm", {}).get("packageTraits", {}).get("@capacitor-firebase/analytics") == ["AnalyticsWithoutAdIdSupport"], "eklenti IDFA'sız bağlanır")
def res_faz(q):  # App hedefinin Resources aşamasının dosya listesi
    m = re.search(r"\n\t\t([0-9A-F]{24}) /\* Resources \*/ = \{\s*isa = PBXResourcesBuildPhase;.*?files = \((.*?)\);", q, re.S)
    return m.group(2) if m else ""
IKINCI = """\t\tAAAAAAAAAAAAAAAAAAAAAAA1 /* Ikinci */ = {
\t\t\tisa = PBXNativeTarget;
\t\t\tbuildPhases = (
\t\t\t\tAAAAAAAAAAAAAAAAAAAAAAA2 /* Sources */,
\t\t\t);
\t\t\tname = Ikinci;
\t\t};
"""
ASAMA = """\t\tAAAAAAAAAAAAAAAAAAAAAAA2 /* Sources */ = {
\t\t\tisa = PBXSourcesBuildPhase;
\t\t\tbuildActionMask = 2147483647;
\t\t\tfiles = (
\t\t\t);
\t\t\trunOnlyForDeploymentPostprocessing = 0;
\t\t};
"""
def kos(kok, *a):
    r = subprocess.run([sys.executable, os.path.join(U, "arac", "xcode_ekle.py"), *a], env={**os.environ, "UMI_UYGULAMA_KOK": kok}, capture_output=True, text=True)
    return r.returncode, (r.stdout + r.stderr).strip()
def faz(q, kimlik_):
    m = re.search(r"\n\t\t" + kimlik_ + r" /\* Sources \*/ = \{.*?files = \((.*?)\);", q, re.S)
    return m.group(1) if m else None
with tempfile.TemporaryDirectory() as d:
    shutil.copytree(os.path.join(U, "ios"), os.path.join(d, "ios"), ignore=shutil.ignore_patterns("public", "build", "DerivedData", ".build"))
    shutil.copytree(os.path.join(U, "ios-kaynak"), os.path.join(d, "ios-kaynak"))
    P = os.path.join(d, "ios", "App", "App.xcodeproj", "project.pbxproj")
    q = open(P, encoding="utf-8").read()
    idler = [kimlik(a, t) for a in SWIFT + KAYNAKLAR for t in ("ref", "bf")]
    AC = os.path.join(U, "ios-kaynak", "acilis"); APP = os.path.join(d, "ios", "App", "App")
    SB = os.path.join(APP, "Base.lproj", "LaunchScreen.storyboard"); open(SB, "w").write("<!-- Capacitor varsayılanı -->")
    for g in ("AcilisLogo.imageset", "AcilisImza.imageset"): shutil.rmtree(os.path.join(APP, "Assets.xcassets", g), ignore_errors=True)
    os.makedirs(os.path.join(APP, "Assets.xcassets", "Splash.imageset"), exist_ok=True)
    PL = os.path.join(d, "ios", "App", "App", "Info.plist"); pl = plistlib.load(open(PL, "rb"))
    for a in [a for a in pl if a.startswith(("FIREBASE_", "GOOGLE_ANALYTICS_")) or a in ("CFBundleLocalizations", "ITSAppUsesNonExemptEncryption", "FirebaseAutomaticScreenReportingEnabled", "FirebaseDataCollectionDefaultEnabled") or a.startswith("GOOGLE_ANALYTICS_DEFAULT_ALLOW_")]: del pl[a]
    pl["FirebaseDataCollectionDefaultEnabled"] = False   # eski paketteki kaldırılmış anahtar: araç silmeli
    plistlib.dump(pl, open(PL, "wb"))
    q = "\n".join(l for l in q.split("\n") if not any(i in l for i in idler))
    q = q.replace("/* Begin PBXNativeTarget section */\n", "/* Begin PBXNativeTarget section */\n" + IKINCI, 1)
    q = q.replace("/* Begin PBXSourcesBuildPhase section */\n", "/* Begin PBXSourcesBuildPhase section */\n" + ASAMA, 1)
    open(P, "w", encoding="utf-8").write(q)
    ok(all(i not in q for i in idler) and faz(q, "AAAAAAAAAAAAAAAAAAAAAAA2") is not None, "ön koşul: Umi satırları silindi, App'ten önce ikinci hedefin Sources aşaması var")
    k, cikti = kos(d, "--denetim"); ok(k == 1 and "Swift" in cikti, "silinmiş şablonda denetim eksik der: " + cikti)
    k, cikti = kos(d); ok(k == 0, "araç koştu: " + cikti)
    q = open(P, encoding="utf-8").read()
    ok(faz(q, "AAAAAAAAAAAAAAAAAAAAAAA2").strip() == "", "ikinci hedefin Sources aşaması boş kaldı")
    for a in SWIFT:
        bf = kimlik(a, "bf")
        ok(q.count(bf) == 2, a + ": derleme satırı bir kez tanımlı, bir aşamada (App) listeli")
    for a in KAYNAKLAR:
        bf = kimlik(a, "bf")
        ok(q.count(bf) == 2 and bf in res_faz(q), a + ": App'in Resources aşamasında bir kez")
    pl = plistlib.load(open(PL, "rb"))
    for a, v in [("FIREBASE_ANALYTICS_COLLECTION_ENABLED", False), ("GOOGLE_ANALYTICS_DEFAULT_ALLOW_AD_PERSONALIZATION_SIGNALS", False),
                 ("GOOGLE_ANALYTICS_REGISTRATION_WITH_AD_NETWORK_ENABLED", False), ("GOOGLE_ANALYTICS_IDFV_COLLECTION_ENABLED", False)]:
        ok(pl.get(a) is v, "Info.plist " + a + " = " + str(pl.get(a)))
    ok(open(SB, "rb").read() == open(os.path.join(AC, "LaunchScreen.storyboard"), "rb").read(), "LaunchScreen.storyboard kaynaktan kopyalandı")
    sb = open(SB, encoding="utf-8").read()
    ok('image="AcilisLogo"' in sb and 'image="AcilisImza"' in sb, "açılış ekranında logo ve imza var")
    for g in ("AcilisLogo.imageset", "AcilisImza.imageset"):
        kay = sorted(os.listdir(os.path.join(AC, g))) if os.path.isdir(os.path.join(AC, g)) else []
        ok(len(kay) == 3 and all(open(os.path.join(AC, g, f), "rb").read() == open(os.path.join(APP, "Assets.xcassets", g, f), "rb").read()
                                 for f in kay if os.path.exists(os.path.join(APP, "Assets.xcassets", g, f))) and
           all(os.path.exists(os.path.join(APP, "Assets.xcassets", g, f)) for f in kay), g + " bayt bayt kopyalandı (" + str(len(kay)) + " dosya)")
    ok(not os.path.exists(os.path.join(APP, "Assets.xcassets", "Splash.imageset")), "Capacitor'ın varsayılan Splash görseli kalktı")
    diller = sorted(json.load(open(os.path.join(os.path.dirname(U), "i18n", "diller.json"), encoding="utf-8"))["diller"])
    ok(pl.get("CFBundleLocalizations") == diller, "Info.plist CFBundleLocalizations = i18n/diller.json: " + str(pl.get("CFBundleLocalizations")))
    ok(pl.get("ITSAppUsesNonExemptEncryption") is False, "Info.plist şifreleme beyanı (yalnız HTTPS, muaf): " + str(pl.get("ITSAppUsesNonExemptEncryption")))
    ss = yap.get("plugins", {}).get("SplashScreen", {})
    ok(ss.get("launchAutoHide") is True and 3000 <= (ss.get("launchShowDuration") or 0) <= 6000,
       "açılışın yerel yedeği: JS gizlemezse 3–6 sn'de kendiliğinden kalkar (bozma turu B5): " + str(ss))
    pm = plistlib.load(open(os.path.join(U, "ios-kaynak", "PrivacyInfo.xcprivacy"), "rb"))
    tur = {c["NSPrivacyCollectedDataType"]: c for c in pm.get("NSPrivacyCollectedDataTypes", [])}
    kk = tur.get("NSPrivacyCollectedDataTypeCoarseLocation", {})
    ok(kk.get("NSPrivacyCollectedDataTypeLinked") is False and kk.get("NSPrivacyCollectedDataTypeTracking") is False and
       kk.get("NSPrivacyCollectedDataTypePurposes") == ["NSPrivacyCollectedDataTypePurposeAnalytics"],
       "manifestte kaba konum (Analytics IP'den türetir; bozma turu B3): " + str(kk))
    ok(pl.get("FirebaseAutomaticScreenReportingEnabled") is False, "otomatik ekran raporu kapalı (bozma turu B6)")
    for k in ("GOOGLE_ANALYTICS_DEFAULT_ALLOW_ANALYTICS_STORAGE", "GOOGLE_ANALYTICS_DEFAULT_ALLOW_AD_STORAGE",
              "GOOGLE_ANALYTICS_DEFAULT_ALLOW_AD_USER_DATA"):
        ok(pl.get(k) is False, "izin yokken kimlik/depolama yok (bozma turu 2, Y1): " + k + "=" + str(pl.get(k)))
    ok("FirebaseDataCollectionDefaultEnabled" not in pl, "Firebase genel veri toplama anahtarı yok (izin sonrası veriyi sessizce engellemesin; bozma turu 3)")
    k, cikti = kos(d, "--denetim"); ok(k == 0 and cikti.endswith("tam"), "sonra denetim tam: " + cikti)
    once = open(P, encoding="utf-8").read(); kos(d); ok(open(P, encoding="utf-8").read() == once, "ikinci koşu dosyayı değiştirmez")
    # Kaynak yanlış hedefte: App'ten silinip ikinci hedefe taşınırsa denetim yakalar
    bf = kimlik(SWIFT[0], "bf"); s = open(P, encoding="utf-8").read()
    satir = f"\n\t\t\t\t{bf} /* {SWIFT[0]} in Sources */,"
    s = s.replace(satir, "", 1).replace("AAAAAAAAAAAAAAAAAAAAAAA2 /* Sources */ = {\n\t\t\tisa = PBXSourcesBuildPhase;\n\t\t\tbuildActionMask = 2147483647;\n\t\t\tfiles = (", "AAAAAAAAAAAAAAAAAAAAAAA2 /* Sources */ = {\n\t\t\tisa = PBXSourcesBuildPhase;\n\t\t\tbuildActionMask = 2147483647;\n\t\t\tfiles = (" + satir, 1)
    open(P, "w", encoding="utf-8").write(s)
    k, cikti = kos(d, "--denetim"); ok(k == 1, "kaynak yalnız başka hedefteyse denetim eksik der: " + cikti)
print("\n%d HATA" % hata if hata else "\ntüm testler geçti")
sys.exit(1 if hata else 0)
