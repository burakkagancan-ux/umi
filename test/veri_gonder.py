"""Günlük veri commit'ini gönderen veri_gonder.sh (INC-5 / E13): araya başka commit girince rebase edip yeniden dener, en çok 3
deneme; aynı veri dosyası değişmişse ezmeden durur. Geçici yerel depolarla, ağsız (iş akışındaki gibi sığ klondan)."""
import os, shutil, subprocess, sys, tempfile
BETIK = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "veri_gonder.sh"))
hata = 0
ORTAM = dict(os.environ, BEKLE="0", GIT_AUTHOR_NAME="t", GIT_AUTHOR_EMAIL="t@t", GIT_COMMITTER_NAME="t", GIT_COMMITTER_EMAIL="t@t",
             GIT_CONFIG_GLOBAL=os.devnull)


def bekle(ad, kosul, ek=""):
    global hata
    print(("  tamam: " if kosul else "  HATA: ") + ad + ("" if kosul else "  " + str(ek)[:600]))
    hata += 0 if kosul else 1


def git(d, *a):
    return subprocess.run(["git"] + list(a), cwd=d, env=ORTAM, check=True, capture_output=True, text=True).stdout.strip()


def yaz(d, f, s):
    with open(os.path.join(d, f), "w", encoding="utf-8") as h:
        h.write(s)


def kur():
    t = tempfile.mkdtemp()
    git(t, "init", "-q", "--bare", "-b", "main", "uzak.git")
    git(t, "clone", "-q", "uzak.git", "baska")
    b = os.path.join(t, "baska")
    git(b, "checkout", "-q", "-B", "main")
    for f in ("veri.json", "kod.txt"):
        yaz(b, f, "ilk\n")
    git(b, "add", "."); git(b, "commit", "-qm", "ilk")
    yaz(b, "kod.txt", "iki\n"); git(b, "commit", "-qam", "iki"); git(b, "push", "-q", "origin", "main")
    git(t, "clone", "-q", "--depth", "1", "file://" + os.path.join(t, "uzak.git"), "is")
    return t, b, os.path.join(t, "is")


def gonder(d, yol=""):
    r = subprocess.run(["bash", BETIK, "Veri güncellendi", "veri.json"], cwd=d, env=dict(ORTAM, PATH=yol + ORTAM["PATH"]), capture_output=True, text=True)
    return r.returncode, r.stdout + r.stderr


uzakta = lambda t, f: git(os.path.join(t, "uzak.git"), "show", "main:" + f)

# 1. Araya başka dosyaya dokunan bir commit girdi
t, b, d = kur()
yaz(b, "kod.txt", "yarış\n"); git(b, "commit", "-qam", "yarış"); git(b, "push", "-q")
yaz(d, "veri.json", "yeni\n")
kod, m = gonder(d)
bekle("araya commit girince rebase edip gönderir", kod == 0 and uzakta(t, "veri.json") == "yeni" and uzakta(t, "kod.txt") == "yarış", m)
shutil.rmtree(t)

# 2. Aynı veri dosyası uzakta da değişti: ezmez, yarım rebase bırakmaz
t, b, d = kur()
yaz(b, "veri.json", "başka\n"); git(b, "commit", "-qam", "yarış"); git(b, "push", "-q")
yaz(d, "veri.json", "yeni\n")
kod, m = gonder(d)
bekle("çakışmada durur, uzaktaki veri ezilmez", kod != 0 and uzakta(t, "veri.json") == "başka", m)
bekle("çakışmada yarım rebase kalmaz", not os.path.exists(os.path.join(d, ".git", "rebase-merge")))
shutil.rmtree(t)

# 3. Uzak hep reddediyor: tam 3 deneme, sonra sıfır olmayan çıkış
t, b, d = kur()
kanca = os.path.join(t, "uzak.git", "hooks", "pre-receive")
os.makedirs(os.path.dirname(kanca), exist_ok=True)
yaz(t, "uzak.git/hooks/pre-receive", "#!/bin/sh\necho x >> \"%s\"\nexit 1\n" % os.path.join(t, "sayac"))
os.chmod(kanca, 0o755)
yaz(d, "veri.json", "yeni\n")
kod, m = gonder(d)
n = len(open(os.path.join(t, "sayac")).read().split()) if os.path.exists(os.path.join(t, "sayac")) else 0
bekle("sürekli ret: 3 deneme ve sıfır olmayan çıkış", kod != 0 and n == 3, "kod %s, deneme %s\n%s" % (kod, n, m))
shutil.rmtree(t)

# 3b. Çekme (pull) sırasında geçici ağ hatası da yeniden denenir; sürerse 3 denemede durur ve nedeni "birleştirilemedi" diye yazılmaz
for dusus, beklenen in ((1, 0), (99, 1)):
    t, b, d = kur()
    os.mkdir(os.path.join(t, "bin"))
    yaz(t, "bin/git", """#!/bin/bash
if [ "$1" = pull ]; then echo x >> "%s/cek"; if [ $(wc -l < "%s/cek") -le %d ]; then echo "fatal: Could not resolve host" >&2; exit 1; fi; fi
exec "%s" "$@"
""" % (t, t, dusus, shutil.which("git")))
    os.chmod(os.path.join(t, "bin", "git"), 0o755)
    yaz(d, "veri.json", "yeni\n")
    kod, m = gonder(d, os.path.join(t, "bin") + os.pathsep)
    n = len(open(os.path.join(t, "cek")).read().split())
    if beklenen:
        bekle("çekme hep düşerse 3 denemede durur, çakışma demez", kod == 1 and n == 3 and "birleştirilemedi" not in m, (kod, n, m))
    else:
        bekle("çekme bir kez düşerse yeniden dener ve gönderir", kod == 0 and uzakta(t, "veri.json") == "yeni", (kod, n, m))
    shutil.rmtree(t)

# 4. Değişiklik yok: commit yok, çıkış 0
t, b, d = kur()
once = git(d, "rev-parse", "HEAD")
kod, m = gonder(d)
bekle("değişiklik yoksa commit atılmaz", kod == 0 and git(d, "rev-parse", "HEAD") == once, m)
shutil.rmtree(t)

print("veri gönderme: %d hata" % hata)
sys.exit(1 if hata else 0)
