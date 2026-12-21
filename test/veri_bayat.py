"""Bayatlık nöbetçisi (veri_bayat.py): son_kontrol 3 günden eskiyse çıkış 1, okunamıyorsa 2. Ağsız; geçici durum.json ile."""
import datetime, json, os, subprocess, sys, tempfile
KOK = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
hata = 0
SIMDI = datetime.datetime.now(datetime.timezone.utc)


def bekle(ad, icerik, kod, *metinler, ek=()):
    global hata
    with tempfile.TemporaryDirectory() as d:
        yol = os.path.join(d, "durum.json")
        if icerik is not None:
            with open(yol, "w", encoding="utf-8") as f:
                f.write(icerik)
        r = subprocess.run([sys.executable, os.path.join(KOK, "veri_bayat.py"), "--dosya", yol] + list(ek), capture_output=True, text=True)
    m = r.stdout + r.stderr
    tamam = r.returncode == kod and all(x in m for x in metinler) and "Traceback" not in m
    print(("  tamam: " if tamam else "  HATA: ") + ad + ("" if tamam else "  çıkış %d: %s" % (r.returncode, m[:300])))
    hata += 0 if tamam else 1


def durum(**fark):
    return json.dumps({"son_kontrol": (SIMDI - datetime.timedelta(**fark)).isoformat(timespec="seconds"), "guncelleme": "x"})


bekle("bugün kontrol edilmiş: taze", durum(hours=2), 0)
bekle("3 günden bir saat az: taze", durum(days=3, hours=-1), 0)
bekle("3 günden bir saat çok: bayat", durum(days=3, hours=1), 1, "3 gün")
bekle("13 gün: bayat, gün sayısı ve son kontrol yazılır", durum(days=13), 1, "13 gün", (SIMDI - datetime.timedelta(days=13)).strftime("%d.%m.%Y"))
bekle("--gun ile eşik değişir", durum(days=4), 0, ek=("--gun", "5"))
bekle("dosya yok: 2", None, 2, "HATA:")
bekle("bozuk JSON: 2", "{", 2, "HATA:")
bekle("son_kontrol yok: 2", "{}", 2, "HATA:")
bekle("tarih değil: 2", '{"son_kontrol": "dün"}', 2, "HATA:")
bekle("dilimsiz tarih: 2", '{"son_kontrol": "2026-12-01T00:00:00"}', 2, "HATA:")
bekle("gelecek tarih taze sayılmaz: 2", durum(days=-2), 2, "HATA:")

print("bayatlık nöbetçisi: %d hata" % hata)
sys.exit(1 if hata else 0)
