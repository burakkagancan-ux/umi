"""Yerel CI komutunun testi (gözlem 0343): python3 test/ci_yerel.py
ci_yerel.py test.yml'in adımlarını gerçekten oradan mı okuyor: CI'daki bütün denetimler listede, yeni eklenen adım kendiliğinden
giriyor, atlanan adım nedeniyle görünüyor, düşen adım çıkış kodunu düşürüyor, tanınmayan biçim sessizce atlanmıyor."""
import contextlib, io, os, subprocess, sys, tempfile
K = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
sys.path.insert(0, K)
import ci_yerel as C

hata = 0


def ok(k, m):
    global hata
    if not k:
        hata += 1
        print("HATA:", m)


def duser(f, *a):
    try:
        with contextlib.redirect_stdout(io.StringIO()):
            f(*a)
    except SystemExit as e:
        return str(e.code)
    return ""


gercek = open(C.YML, encoding="utf-8").read()
p = C.plan(gercek)
ok([(x[0], x[2]) for x in p if x[2]] == [
    ("test", "node test/hepsi.js"), ("test", "python3 uret.py --denetle"), ("test", "python3 degisiklik_kaydi.py"),
    ("kabul", 'python3 kabul_denetle.py "origin/main"'), ("arayuz", "node test/arayuz.js")],
   "test.yml'den okunan komutlar beklenenden farklı: %s" % [x[2] for x in p])
ok(all(x[3] == {} for x in p), "arayüz takımı yerelde parçasız koşmalı: %s" % [x[3] for x in p])
ok(len([x for x in p if not x[2]]) == 5 and all(x[4] for x in p if not x[2]), "atlanan adımlar nedeniyle listelenmeli")
ok([x[0] for x in C.plan(gercek, ["kabul"])] == ["kabul"], "iş seçimi yalnız o işi vermeli")
ok("yok" in duser(C.plan, gercek, ["olmayan"]), "olmayan iş adı hata vermeli")

YML = """name: x
on:
  push:
jobs:
  a:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - name: Süre (ölçüm)
        run: exit 9
      - name: Süreç denetimi
        run: echo surec
      - run: echo adsiz
      - name: Çok satır
        env:
          X: "5"
        run: |
          echo bir

          if true; then
            echo $X
          fi
  b:
    steps:
      - name: Son
        run: echo ${{ github.base_ref }}
"""
q = C.plan(YML)
ok([(x[0], x[2]) for x in q] == [("a", None), ("a", "echo surec"), ("a", "echo adsiz"),
                                ("a", "echo bir\n\nif true; then\n  echo $X\nfi"), ("b", "echo main")], "yapay test.yml yanlış okundu: %s" % q)
ok(q[3][3] == {"X": "5"}, "adımın ortam değişkeni okunmalı: %s" % q[3][3])
ok("karşılığı yok" in duser(C.plan, YML.replace("github.base_ref", "secrets.GIZLI")), "karşılığı olmayan ifade hata vermeli")
ok("run:" in duser(C.plan, YML.replace("  b:\n    steps:\n      - name", "  b:\n    steps:\n     -  name")), "okunamayan adım sessizce atlanmamalı")
ok("biçimi" in duser(C.plan, YML.replace("run: echo surec", "run: >")), "tanınmayan run biçimi hata vermeli")
ok("desteklenmiyor" in duser(C.plan, YML.replace("        run: echo surec", "        working-directory: x\n        run: echo surec")), "çalışma dizini olan adım hata vermeli")

# Uçtan uca: küçük bir depoda gerçek koşu; düşen adım sonrakileri durdurmaz, çıkış kodunu düşürür
with tempfile.TemporaryDirectory() as g:
    os.makedirs(os.path.join(g, ".github", "workflows"))
    open(os.path.join(g, "ci_yerel.py"), "w", encoding="utf-8").write(open(os.path.join(K, "ci_yerel.py"), encoding="utf-8").read())

    def kos(yml, *a):
        open(os.path.join(g, ".github", "workflows", "test.yml"), "w", encoding="utf-8").write(yml)
        r = subprocess.run([sys.executable, "ci_yerel.py", *a], cwd=g, capture_output=True, text=True)
        return r.returncode, r.stdout
    c, o = kos(YML)
    ok(c == 0 and "\n5\n" in o and "\nmain\n" in o and "KOŞULMADI a       Süre" in o, "temiz koşu 0 ile bitmeli: %s %s" % (c, o))
    c, o = kos(YML.replace("echo surec", "false; echo surmesin"))
    ok(c == 1 and "DÜŞTÜ" in o and "surmesin\n" not in o.split("==")[1:][0] and "adsiz" in o, "düşen adım 1 ile bitmeli, ötekiler koşmalı: %s %s" % (c, o))
    c, o = kos(YML.replace("echo surec", "touch iz"), "--liste")
    ok(c == 0 and "touch iz" in o and not os.path.exists(os.path.join(g, "iz")), "--liste koşmamalı")
print("yerel CI: %d hata" % hata)
sys.exit(1 if hata else 0)
