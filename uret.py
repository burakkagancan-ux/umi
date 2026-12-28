"""Bütün veri üreteçlerini doğru sırayla çalıştırır (tek komut; CI, aylık iş akışları ve yerel çalıştırma aynı listeyi kullanır).

Kullanım:
  python3 uret.py             üreteçleri çalıştırır; yalnızca "generated" tarih satırı değişen dosyaları eski haline döndürür (gürültü olmasın)
  python3 uret.py --denetle   CI: üreteçleri çalışma ağacının geçici bir kopyasında çalıştırır (ağaca yazmaz, 28.12.2026); data/ ve çeviri
                              çıktıları depodakiyle (git dizini) aynı değilse ya da depoya eklenmemiş üretilmiş dosya varsa hata
                              verir (veri değiştiren PR üretilen JSON'u da içermeli). Testi: test/denetle_uret.py

Yeni üreteç: SIRA listesine bağımlılıklarından sonra eklenir (gen_sw her zaman en son, ayrıca çalışır). Sıra bağımlılıktır: bir üreteç yalnızca kendinden önce gelenlerin
çıktısını okuyabilir (ör. gen_eslesmeler, gen_e_kodlari ve gen_kozmetik'ten sonra; gen_ansiklopedi, gen_temizlik'ten sonra).
"""
import os, re, shutil, subprocess, sys, tempfile, time

HERE = os.path.dirname(os.path.abspath(__file__))   # üreteçlerin koştuğu ağaç; --denetle bunu geçici kopyaya çevirir
SIRA = [
    "gen_e_kodlari",      # data/e_kodlari.json
    "gen_bilesenler",     # data/bilesenler.json (e_kodlari'ni okur)
    "gen_e_aciklama",     # data/e_aciklama.json
    "gen_kozmetik",       # data/kozmetik.json, kozmetik_inci.json
    "gen_eslesmeler",     # data/eslesmeler.json (e_kodlari + kozmetik)
    "gen_temizlik",       # data/temizlik.json (kozmetik_inci)
    "gen_ansiklopedi",    # data/ansiklopedi*.json (e_kodlari, temizlik)
    "gen_rozetler",       # data/rozetler.json (ansiklopedi)
    "gen_ceviri_veri",    # i18n/veri/<dil>.json (bütün veri metinleri)
    "gen_barkod",         # data/barkod_off.json (bağımsız)
    "gen_gs1_onek",       # js/barkod_onek.js (bağımsız; C-10 kısıtlı önekler)
    "gen_besin",          # data/besin.json (bağımsız)
    "gen_ulke",           # data/ulke.json (e_kodlari)
    "gen_manifest",       # manifest.webmanifest, i18n/manifest/ (i18n/<dil>.json)
]
# js/ altındaki üretilmiş modüller de denetlenir (04.11.2026: js/ulke_oz.js denetimin dışındaydı; elle değişirse CI görmüyordu)
CIKTI = ["data/", "i18n/veri/", "i18n/manifest/", "manifest.webmanifest", "sw.js", "js/ulke_oz.js", "js/barkod_onek.js"]
# En son: sw.js CORE ve CACHE (dosya içeriklerinin özeti). Tarih satırı geri alındıktan sonra çalışır ki özet depodaki içerikten hesaplansın.
SON = "gen_sw"


def git(*a):
    return subprocess.run(["git", *a], cwd=HERE, capture_output=True, text=True).stdout


def yalniz_tarih(dosya):
    """Dosyadaki bütün değişiklikler "generated" tarih satırındaysa True"""
    satir = [l for l in git("diff", "-U0", "--", dosya).splitlines()
             if l[:1] in "+-" and not l.startswith(("+++", "---"))]
    return bool(satir) and all('"generated":' in l for l in satir)


def calistir(g):
    t = time.time()
    r = subprocess.run([sys.executable, g + ".py"], cwd=HERE, capture_output=True, text=True)
    if r.returncode:
        print(r.stdout + r.stderr)
        sys.exit("HATA: %s.py çıkış kodu %d" % (g, r.returncode))
    print("%-18s %.1f sn" % (g, time.time() - t))


def kopya(hedef):
    """Çalışma ağacını hedefe kurar: git dizinindeki içerik tek commit olur, commit'lenmemiş değişiklikler onun üstüne yazılır.
    Böylece hedefteki `git diff` asıl ağaçtakiyle aynı şeyi söyler."""
    def kos(*a, cwd=HERE):
        r = subprocess.run(["git", *a], cwd=cwd, capture_output=True, text=True)
        if r.returncode:
            sys.exit("HATA: git %s: %s" % (a[0], r.stderr.strip()))
        return [f for f in r.stdout.split("\0") if f]
    kos("checkout-index", "-a", "--prefix=" + hedef + os.sep)
    kos("init", "-q", cwd=hedef)
    kos("add", "-A", "-f", cwd=hedef)
    kos("-c", "user.name=uret", "-c", "user.email=uret@localhost", "-c", "commit.gpgsign=false", "commit", "-q", "--no-verify", "-m", "taban", cwd=hedef)
    for f in kos("diff", "--name-only", "-z") + kos("ls-files", "--others", "--exclude-standard", "-z"):
        a, b = os.path.join(HERE, f), os.path.join(hedef, f)
        if os.path.lexists(a):
            os.makedirs(os.path.dirname(b), exist_ok=True)
            shutil.copy2(a, b, follow_symlinks=False)
        elif os.path.lexists(b):
            os.remove(b)


def main():
    global HERE
    if "--denetle" not in sys.argv:
        return uret(False)
    with tempfile.TemporaryDirectory(prefix="umi_uret_") as g:
        kopya(g)
        asil, HERE = HERE, g
        try:
            uret(True)
        finally:
            HERE = asil


def uret(denetle):
    bas = time.time()
    for g in SIRA:
        calistir(g)
    tarih = [f for f in git("diff", "--name-only", "--", *CIKTI).splitlines() if f and yalniz_tarih(f)]
    if tarih:
        git("checkout", "--", *tarih)   # yalnızca üretilen dosyalar ve yalnızca tarih satırı değişmişse
    calistir(SON)
    print("toplam %.1f sn" % (time.time() - bas))
    degisen = [f for f in git("diff", "--name-only", "--", *CIKTI).splitlines() if f]
    yeni = [f for f in git("ls-files", "--others", "--exclude-standard", "--", *CIKTI).splitlines() if f]
    if degisen:
        print("Değişen üretilmiş dosyalar:\n  " + "\n  ".join(degisen))
    if yeni:
        print("Depoda olmayan üretilmiş dosyalar:\n  " + "\n  ".join(yeni))
    if denetle and (degisen or yeni):
        print(git("diff", "--stat", "--", *CIKTI))
        sys.exit("HATA: data/ kaynak/ ile uyumlu değil: JSON elle düzenlenmiş ya da üreteç çalıştırılmamış (python3 uret.py, çıktıyı PR'a ekleyin)")


if __name__ == "__main__":
    main()
