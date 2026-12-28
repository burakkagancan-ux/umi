"""`uret.py --denetle` testi (gözlem 0282): python3 test/denetle_uret.py
Denetim üreteçleri geçici kopyada koşar. Küçük bir depoda, iki yapay üreteçle: temiz ağaç geçer; elle değiştirilmiş, eksik ya da
depoya eklenmemiş üretilmiş dosya düşer; hangi durumda olursa olsun çalışma ağacına tek bayt yazılmaz ve geçici kopya geride kalmaz."""
import os, shutil, subprocess, sys, tempfile
K = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
hata = 0


def ok(k, m):
    global hata
    if not k:
        hata += 1
        print("HATA:", m)


URETEC = '''import json, os, time
H = os.path.dirname(os.path.abspath(__file__))
os.makedirs(os.path.join(H, "data"), exist_ok=True)
v = open(os.path.join(H, "kaynak", "a.tsv"), encoding="utf-8").read().split()
json.dump({"generated": time.strftime("%Y-%m-%d"), "v": v}, open(os.path.join(H, "data", "a.json"), "w"), indent=1)
'''
SON = '''import os
H = os.path.dirname(os.path.abspath(__file__))
open(os.path.join(H, "sw.js"), "w").write("CACHE=" + str(len(open(os.path.join(H, "data", "a.json")).read())))
'''


def yaz(g, ad, s):
    os.makedirs(os.path.dirname(os.path.join(g, ad)) or g, exist_ok=True)
    open(os.path.join(g, ad), "w", encoding="utf-8").write(s)


def oku(g, ad):
    return open(os.path.join(g, ad), encoding="utf-8").read()


def git(g, *a):
    subprocess.run(["git", *a], cwd=g, check=True, capture_output=True)


def agac(g):
    r = {}
    for d, alt, f in os.walk(g):
        alt[:] = [x for x in alt if x != ".git"]
        for x in f:
            y = os.path.join(d, x)
            r[os.path.relpath(y, g)] = (open(y, "rb").read(), os.stat(y).st_mtime_ns)
    return r


with tempfile.TemporaryDirectory() as ust:
    gecici = os.path.join(ust, "tmp")
    os.makedirs(gecici)
    taban = os.path.join(ust, "taban")
    os.makedirs(taban)
    s = oku(K, "uret.py")
    import re
    # Aynı uret.py, yalnız üreteç listesi iki yapay üreteç
    s, n = re.subn(r"(?ms)^SIRA = \[.*?\]\s*(#[^\n]*)?$", 'SIRA = ["gen_a"]', s)
    s, n2 = re.subn(r"(?m)^SON = .*$", 'SON = "gen_sw"', s)
    ok(n == 1 and n2 == 1, "uret.py'deki SIRA/SON bulunamadı (%d, %d)" % (n, n2))
    yaz(taban, "uret.py", s)
    yaz(taban, "gen_a.py", URETEC)
    yaz(taban, "gen_sw.py", SON)
    yaz(taban, "kaynak/a.tsv", "bir iki")
    yaz(taban, ".gitignore", "__pycache__/\nyoksay/\n")
    for f in ("gen_a.py", "gen_sw.py"):
        subprocess.run([sys.executable, f], cwd=taban, check=True)
    # Üretim tarihi eski: denetim yalnız tarihi değişen dosyayı fark saymaz
    yaz(taban, "data/a.json", re.sub(r'"generated": "[^"]*"', '"generated": "2020-01-01"', oku(taban, "data/a.json")))
    git(taban, "init", "-q")
    git(taban, "add", ".")
    git(taban, "-c", "user.name=t", "-c", "user.email=t@localhost", "-c", "commit.gpgsign=false", "commit", "-q", "-m", "ilk")

    def dene(ad, degistir, beklenen, iceren=None):
        g = os.path.join(ust, "d")
        shutil.rmtree(g, ignore_errors=True)
        shutil.copytree(taban, g)
        degistir(g)
        once = agac(g)
        r = subprocess.run([sys.executable, "-B", "uret.py", "--denetle"], cwd=g, capture_output=True, text=True, env={**os.environ, "TMPDIR": gecici})
        cikti = r.stdout + r.stderr
        ok((r.returncode == 0) == beklenen, "%s: çıkış %d, beklenen %s\n%s" % (ad, r.returncode, "0" if beklenen else "≠0", cikti))
        if iceren:
            ok(iceren in cikti, "%s: iletide '%s' yok\n%s" % (ad, iceren, cikti))
        ok(agac(g) == once, "%s: çalışma ağacı değişti: %s" % (ad, [k for k in set(agac(g)) | set(once) if agac(g).get(k) != once.get(k)]))
        ok(os.listdir(gecici) == [], "%s: geçici kopya silinmedi: %s" % (ad, os.listdir(gecici)))
        return g

    dene("temiz", lambda g: None, True)
    dene("elle değiştirilmiş, commit'lenmemiş data", lambda g: yaz(g, "data/a.json", oku(g, "data/a.json").replace("iki", "üç")), True)

    def commitli(g):
        yaz(g, "data/a.json", oku(g, "data/a.json").replace("iki", "uc"))
        git(g, "add", ".")
    dene("elle değiştirilmiş data", commitli, False, "a.json")
    dene("kaynak değişti, üreteç koşmadı", lambda g: yaz(g, "kaynak/a.tsv", "bir iki uc"), False, "a.json")
    dene("kaynak dosya silindi", lambda g: os.remove(os.path.join(g, "kaynak/a.tsv")), False)

    def cikar(g):
        git(g, "rm", "-q", "--cached", "data/a.json")
    dene("üretilmiş dosya depoda değil", cikar, False, "a.json")

    def yeni(g):
        yaz(g, "gen_a.py", URETEC + 'open(os.path.join(H, "data", "yeni.json"), "w").write("{}")\n')
    g = dene("yeni üretilmiş dosya eklenmemiş", yeni, False, "yeni.json")
    ok(not os.path.exists(os.path.join(g, "data/yeni.json")), "yeni üretilmiş dosya çalışma ağacına düştü")
    # Denetimsiz koşu eskisi gibi ağaca yazar
    g = os.path.join(ust, "d")
    shutil.rmtree(g)
    shutil.copytree(taban, g)
    yaz(g, "kaynak/a.tsv", "bir iki uc")
    r = subprocess.run([sys.executable, "-B", "uret.py"], cwd=g, capture_output=True, text=True)
    ok(r.returncode == 0 and '"uc"' in oku(g, "data/a.json"), "denetimsiz koşu data/ yazmadı: %s" % (r.stdout + r.stderr))
print("uret --denetle: %d hata" % hata)
sys.exit(1 if hata else 0)
