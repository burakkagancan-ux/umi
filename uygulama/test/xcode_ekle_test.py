#!/usr/bin/env python3
"""arac/xcode_ekle.py testi (C-03): python3 test/xcode_ekle_test.py
Geçici kopyada koşar (depodaki ios/ değişmez). Denetlenen:
  - Umi satırları silinmiş şablonda araç her Swift kaynağını App hedefinin kendi Sources aşamasına bağlar; dosyada App'ten ÖNCE gelen
    başka bir hedefin Sources aşaması boş kalır (bozma turu 17.12.2026 B9: ilk Sources aşamasına bağlıyor, denetim "tam" diyordu)
  - ikinci koşu hiçbir şey değiştirmez, --denetim "tam" ve 0 döner; kaynak başka hedefteyse --denetim eksik der
"""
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
    idler = [kimlik(a, t) for a in SWIFT for t in ("ref", "bf")]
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
