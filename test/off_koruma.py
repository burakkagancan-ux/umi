"""Open Food Facts indirme koruması (off_al.py, INC-7), ağsız: bir veritabanı eksik ya da boş dönerse eski kayıtları korunur ve
çıkış 1; hiçbiri alınamazsa dosya yazılmaz. İndirme (off_al.indir) taklit edilir, çıktı geçici klasöre yazılır."""
import contextlib, io, json, os, shutil, sys, tempfile, urllib.error
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import off_al

hata = 0
off_al.time.sleep = lambda s: None


def bekle(ad, kosul, ek=""):
    global hata
    print(("  tamam: " if kosul else "  HATA: ") + ad + ("" if kosul else "  " + str(ek)[:400]))
    hata += 0 if kosul else 1


def urun(db, i, metin=True, ad="Ürün"):
    return {"kod": "%d%06d" % ({"food": 1, "beauty": 2, "products": 3}[db], i), "ad": ad, "marka": "", "dil": "tr",
            "metin": {"tr": "su"} if metin else {}, "t": 1, "besin": {"kcal": 1}}


def liste(db, n, **k):
    return [urun(db, i, **k) for i in range(n)]


ESKI = {"food": 1000, "beauty": 0, "products": 29}


def kos(yanit, argv=()):
    """yanit: {db: liste ya da Exception}; (çıkış kodu, yazılan veri ya da None (dosya değişmedi), stderr, indirme sırası)"""
    d = tempfile.mkdtemp()
    off_al.OUT = d
    yol = os.path.join(d, "urunler.json")
    json.dump({"surum": "2026-10-13", "urunler": [dict(u, db=db) for db, n in ESKI.items() for u in liste(db, n)]}, open(yol, "w"))
    once, sira = open(yol).read(), []

    def sahte(db, alan):
        sira.append(db)
        if isinstance(yanit[db], Exception):
            raise yanit[db]
        return [dict(u) for u in yanit[db]]
    off_al.indir = sahte
    err, kod = io.StringIO(), 0
    try:
        with contextlib.redirect_stderr(err), contextlib.redirect_stdout(err):
            try:
                off_al.main(*([list(argv)] if argv else []))
            except SystemExit as e:
                kod = 1 if isinstance(e.code, str) else e.code or 0   # sys.exit(ileti) süreçte 1 demektir
            except TypeError as e:   # --zorla tanımıyor
                kod = str(e)
        sonra = open(yol).read()
        return kod, None if sonra == once else json.loads(sonra), err.getvalue(), sira
    finally:
        shutil.rmtree(d)


def say(v, db):
    return sum(1 for u in v["urunler"] if u["db"] == db)


TAM = {"food": liste("food", 1100, ad="Yeni"), "beauty": liste("beauty", 50), "products": liste("products", 41)}

kod, v, m, sira = kos(TAM)
bekle("tam indirme yazılır, çıkış 0", kod == 0 and v and say(v, "food") == 1100 and say(v, "beauty") == 50, m)
bekle("binlerce sorgu yapan gıda en son indirilir", sira[-1:] == ["food"], sira)

kod, v, m, _ = kos({db: [] for db in ESKI})
bekle("üç veritabanı da boş dönerse çıkış 1 ve eski ürünler kalır", kod == 1 and (v is None or len(v["urunler"]) == 1029), (kod, m))

kod, v, m, _ = kos({db: OSError("503") for db in ESKI})
bekle("hiçbiri alınamazsa dosya yazılmaz", kod == 1 and v is None, m)

kod, v, m, _ = kos(dict(TAM, food=liste("food", 799, ad="Yeni")))
bekle("gıda eskinin %80'inin altında: çıkış 1, eski gıda korunur, ötekiler yenilenir", kod == 1 and v and say(v, "food") == 1000
      and say(v, "beauty") == 50 and v["urunler"][0]["ad"] == "Ürün" and v["sayim"]["food"].get("hata"), m)
kod, v, m, _ = kos(dict(TAM, food=liste("food", 800, ad="Yeni")))
bekle("tam eşikte kabul edilir", kod == 0 and v and say(v, "food") == 800, m)

yarim = liste("food", 1000, metin=False, ad="Yeni")   # ürün listesi tam, tek tek ürün sorguları düşmüş: içerik metni yok
kod, v, m, _ = kos(dict(TAM, food=yarim))
bekle("sayı aynı ama içerik metni kaybolmuşsa da eski korunur", kod == 1 and v and sum(bool(u["metin"]) for u in v["urunler"] if u["db"] == "food") == 1000, m)

kod, v, m, _ = kos(dict(TAM, products=liste("products", 24)))
bekle("küçük veritabanında 5 ürünlük oynama kabul edilir", kod == 0 and v and say(v, "products") == 24, m)
kod, v, m, _ = kos(dict(TAM, products=liste("products", 23)))
bekle("6 ürün ve %20'den çok azalma kabul edilmez", kod == 1 and v and say(v, "products") == 29, m)

kod, v, m, _ = kos(dict(TAM, food=liste("food", 10)), ["--zorla"])
bekle("--zorla ile azalma yazılır", kod == 0 and v and say(v, "food") == 10, kod)

kod, v, m, _ = kos(dict(TAM, food=[], beauty=liste("beauty", 10)), ["--zorla"])   # zorla kozmetik için verildi, gıda o gün boş döndü
bekle("--zorla boş yanıtı kabul etmez: gıda korunur, çıkış 1", kod == 1 and v and say(v, "food") == 1000 and say(v, "beauty") == 10, kod)

kod, v, m, _ = kos(dict(TAM, food=OSError("503")))
bekle("alınamayan veritabanı: eskisi korunur, çıkış 1", kod == 1 and v and say(v, "food") == 1000 and say(v, "beauty") == 50, m)

ortak = dict(liste("beauty", 1)[0], kod="1000000", ad="Kozmetikteki")
kod, v, m, _ = kos(dict(TAM, beauty=TAM["beauty"] + [ortak]))
bekle("aynı barkodda gıda kaydı kalır (indirme sırası değişse de)", v and [u["db"] for u in v["urunler"] if u["kod"] == "1000000"] == ["food"], m)


# Hata iletisi: OFF'un yanıt gövdesi günlüğe yazılır (22.12.2026: 503'ün gövdesi "hesap gerekli" sayfasıydı, günlükte görünmüyordu)
def urlopen(*a, **k):
    raise urllib.error.HTTPError("https://x", 503, "Service Temporarily Unavailable", {}, io.BytesIO(b"<title>Page accessible to users with an account</title>"))


gercek = off_al.urllib.request.urlopen
off_al.urllib.request.urlopen = urlopen
try:
    with contextlib.redirect_stderr(io.StringIO()):
        off_al.get("https://x")
    m = ""
except Exception as e:
    m = str(e)
finally:
    off_al.urllib.request.urlopen = gercek
bekle("HTTP hatasında durum ve gövdenin başı yazılır", "503" in m and "accessible to users" in m, m)

print("OFF indirme koruması: %d hata" % hata)
sys.exit(1 if hata else 0)
