"""Bakanlık listesi korumaları (fetch_data.py, fetch_data_arsivli.py, dogrula_veri.py; INC-5), ağsız: kısalmış liste ya da
bir listenin kayıtları toptan değişmiş görünürse hiçbir dosya yazılmadan çıkış 1; --zorla atlar. Çekme hatası HTTP durumunu ve
gövdenin başını yazar. İndirme (fetch_data.fetch) taklit edilir, geçici klasörde çalışılır; depodaki data/ değişmez."""
import contextlib, copy, io, json, os, shutil, subprocess, sys, tempfile, urllib.error
KOK = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
sys.path.insert(0, KOK)
import dogrula_veri, fetch_data, fetch_data_arsivli

hata = 0
fetch_data.time.sleep = lambda s: None
GERCEK_FETCH, GERCEK_URLOPEN = fetch_data.fetch, fetch_data.urllib.request.urlopen


def bekle(ad, kosul, ek=""):
    global hata
    print(("  tamam: " if kosul else "  HATA: ") + ad + ("" if kosul else "  " + str(ek)[:400]))
    hata += 0 if kosul else 1


def kayit(liste, i, **k):
    return dict({"DuyuruTarihi": "/Date(1760000000000)/", "FirmaAdi": "FİRMA %s %d" % (liste, i), "Marka": "M%d" % i, "UrunAdi": "Ü",
                 "Uygunsuzluk": "U", "PartiSeriNo": str(i), "FirmaIlce": "", "FirmaIl": "", "UrunGrupAdi": ""}, **k)


def listeler(**n):
    return {ad.lstrip("_"): [kayit(ad, i) for i in range(s)] for ad, s in n.items() if s}


TAM = listeler(saglik=107, _304=335, _305=166)   # 21.12.2026'daki depo sayıları (okundu: data/durum.json)


def kos(yeni, *arg, onceki=TAM):
    """Geçici klasörde fetch_data_arsivli.main; (çıkış kodu, ileti, dosyalar değişmedi mi, {dosya: json})"""
    d, eski_cwd = tempfile.mkdtemp(), os.getcwd()
    os.chdir(d)
    try:
        os.mkdir("data")
        for yol, v in (("data/tagsis.json", {"guncelleme": "2026-12-09T00:00:00+00:00", "listeler": onceki}),
                       ("data/arsiv.json", {"kayitlar": []}), ("data/durum.json", {"son_kontrol": "eski"})):
            json.dump(v, open(yol, "w", encoding="utf-8"), ensure_ascii=False)
        oku = lambda: {f: open("data/" + f, encoding="utf-8").read() for f in sorted(os.listdir("data"))}
        once = oku()
        fetch_data.fetch = lambda lid: {"data": copy.deepcopy(yeni.get(lid or "saglik", [])), "recordsTotal": len(yeni.get(lid or "saglik", []))}
        cikti, kod = io.StringIO(), 0
        with contextlib.redirect_stdout(cikti):
            try:
                fetch_data_arsivli.main(*([list(arg)] if arg else []))
            except SystemExit as e:
                kod = 0 if e.code in (None, 0) else 1
                print(e.code)
        sonra = oku()
        return kod, cikti.getvalue(), once == sonra, {k: json.loads(v) for k, v in sonra.items()}
    finally:
        os.chdir(eski_cwd)
        fetch_data.fetch = GERCEK_FETCH
        shutil.rmtree(d)


# 1. INC-5'in senaryosu: sağlık listesi 107 yerine 3 kayıt
kisa = dict(TAM, saglik=TAM["saglik"][:3])
kod, m, ayni, _ = kos(kisa)
bekle("3 kayıtlık sağlık listesi: çıkış 1", kod == 1, m)
bekle("3 kayıtlık sağlık listesi: dosyalar değişmez", ayni)
bekle("ileti listeyi ve sayıları söyler", "saglik" in m and "107" in m and "--zorla" in m, m)

# 2. Eşik (0,8): sınırda geçer, bir altında durur
kod, m, _, j = kos(dict(TAM, **{"304": TAM["304"][:268]}))     # 268 = 335 x 0,8
bekle("tam eşikte kabul edilir", kod == 0 and len(j["tagsis.json"]["listeler"]["304"]) == 268 and len(j["arsiv.json"]["kayitlar"]) == 67, m)
kod, m, ayni, _ = kos(dict(TAM, **{"304": TAM["304"][:267]}))
bekle("eşiğin bir altında durur", kod == 1 and ayni, m)

# 3. Küçük listede oran tek başına yanlış alarm vermez (birkaç kayıtlık yıl listesi kalkabilir); büyükte liste tümden kalkarsa durur
kucuk = dict(TAM, **listeler(_316=4))
kod, m, _, j = kos(TAM, onceki=kucuk)
bekle("4 kayıtlık listenin kalkması kabul edilir", kod == 0 and len(j["arsiv.json"]["kayitlar"]) == 4, m)
kod, m, ayni, _ = kos(TAM, onceki=dict(TAM, **listeler(_316=6)))
bekle("6 kayıtlık listenin tümden kalkması durdurur", kod == 1 and ayni, m)

# 4. Sayılar aynı ama kayıtların içeriği değişmiş (ör. uygunsuzluk yazımı): eski kayıtların kaçının kaldığına liste başına bakılır
def yazimi_degis(n, ad):
    return dict(TAM, **{ad: [dict(k, Uygunsuzluk="Yeni yazım") if i < n else k for i, k in enumerate(TAM[ad])]})


baska = {ad: [dict(k, Uygunsuzluk="Yeni yazım") for k in v] for ad, v in TAM.items()}
kod, m, ayni, _ = kos(baska)
bekle("tek koşuda 608 kaydın arşive gitmesi: çıkış 1", kod == 1 and "--zorla" in m, m)
bekle("arşiv korumasında dosyalar değişmez", ayni)
kod, m, ayni, _ = kos(yazimi_degis(107, "saglik"))   # bozma turu, 22.12.2026: eski toplam tavan (150) bunu geçiriyordu
bekle("sağlık listesinin 107 kaydının hepsi değişmişse durur", kod == 1 and ayni and "saglik" in m and "107" in m, m)
for ad, n, beklenen in (("304", 67, 0), ("304", 68, 1), ("saglik", 21, 0), ("saglik", 22, 1)):   # sınır: eskinin %80'i kalmalı
    kod, m, ayni, _ = kos(yazimi_degis(n, ad))
    bekle("%s: arşive %d kayıt: çıkış %d" % (ad, n, beklenen), kod == beklenen and ayni == bool(beklenen), m)

# 4b. Bakanlık kaydı düzeltti (firma adı ve saat): kayıt hâlâ listede, "listeden çıktı" görünmemeli. Gerçek örnek, 22.12.2026:
# "ADANA TUYAP FUAR … STANDI-…" adı "FUAR ALANI … STANDI-…" oldu, eski adıyla arşive yazılmıştı.
ilk = kayit("304", 0, DuyuruTarihi="/Date(1796396323583)/", FirmaIl="ADANA", FirmaIlce="ÇUKUROVA")
onceki = dict(TAM, **{"304": [ilk] + TAM["304"][1:]})


def arsive(*yeni_kayitlar, onceki=onceki):
    kod, m, _, j = kos(dict(TAM, **{"304": list(yeni_kayitlar) + TAM["304"][1:]}), onceki=onceki)
    return [a["kayit"]["FirmaAdi"] for a in j["arsiv.json"]["kayitlar"]] if kod == 0 else m


yeni_ad = dict(ilk, FirmaAdi="DÜZELTİLMİŞ AD", DuyuruTarihi="/Date(1796331600000)/")   # aynı gün (Türkiye saatiyle 04.12.2026)
bekle("adı düzeltilen kayıt arşive gitmez", arsive(yeni_ad) == [], arsive(yeni_ad))
for ad, fark in (("parti", {"PartiSeriNo": "x"}), ("ürün", {"UrunAdi": "x"}), ("uygunsuzluk", {"Uygunsuzluk": "x"}), ("marka", {"Marka": "x"}),
                 ("ilçe", {"FirmaIlce": "x"}), ("gün", {"DuyuruTarihi": "/Date(1796418000000)/"})):
    bekle("%s farklıysa düzeltme sayılmaz, eskisi arşivde" % ad, arsive(dict(yeni_ad, **fark)) == [ilk["FirmaAdi"]], arsive(dict(yeni_ad, **fark)))
iki = dict(ilk, FirmaAdi="İKİNCİ FİRMA")
o2 = dict(TAM, **{"304": [ilk, iki] + TAM["304"][1:]})
bekle("zaten listede olan başka firma düzeltme sayılmaz", arsive(iki, onceki=o2) == [ilk["FirmaAdi"]], arsive(iki, onceki=o2))
bekle("bir yeni kayıt iki eskiyi birden karşılamaz", len(arsive(yeni_ad, onceki=o2)) == 1, arsive(yeni_ad, onceki=o2))

# 5. --zorla ikisini de atlar; geçersiz veriyi atlamaz
kod, m, _, j = kos(kisa, "--zorla")
bekle("--zorla ile kısalmış liste yazılır, kalkanlar arşivde", kod == 0 and len(j["tagsis.json"]["listeler"]["saglik"]) == 3
      and len(j["arsiv.json"]["kayitlar"]) == 104 and j["durum.json"]["kayit"]["saglik"] == 3, m)
kod, m, _, j = kos(baska, "--zorla")
bekle("--zorla arşiv korumasını da atlar", kod == 0 and len(j["arsiv.json"]["kayitlar"]) == 608, m)
kod, m, ayni, _ = kos(dict(TAM, saglik=[kayit("s", 1, FirmaAdi="")]), "--zorla")
bekle("--zorla geçersiz kaydı kabul etmez", kod == 1 and ayni, m)

kod, m, _, _ = kos(dict(kisa, **{"304": TAM["304"][:200]}), "--zorla")   # biri bilinçli, öteki eksik yanıt olabilir: ikisi de yazılmalı
bekle("--zorla neyi kabul ettiğini listeler", kod == 0 and "saglik: 107 -> 3" in m and "304: 335 -> 200" in m, m)
kod, m, _, _ = kos(baska, "--zorla")
bekle("--zorla devir korumasında da neyi kabul ettiğini yazar", kod == 0 and "saglik: 107 kaydın 107" in m, m)
kod, m, _, _ = kos(TAM, "--zorla")
bekle("itiraz yoksa --zorla uyarı yazmaz", kod == 0 and "zorla" not in m, m)

# 6. Olağan koşu: büyüyen liste, değişmeyen liste
kod, m, _, j = kos(listeler(saglik=120, _304=335, _305=166))
bekle("büyüyen liste yazılır", kod == 0 and j["durum.json"]["kayit"]["saglik"] == 120 and not j["arsiv.json"]["kayitlar"], m)
kod, m, _, j = kos(TAM)
bekle("değişmeyen listede yalnız son kontrol yenilenir", kod == 0 and j["durum.json"]["son_kontrol"] != "eski"
      and j["tagsis.json"]["guncelleme"].startswith("2026-12-09"), m)

# 7. dogrula_veri.py (commit'ten önce koşar) aynı küçülmeyi git'teki sürüme göre yakalar
d = tempfile.mkdtemp()
try:
    git = lambda *a: subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@t"] + list(a), cwd=d, check=True, capture_output=True)
    def yaz(l):
        os.makedirs(os.path.join(d, "data"), exist_ok=True)
        for f, v in (("tagsis.json", {"guncelleme": "x", "listeler": l}), ("arsiv.json", {"kayitlar": []}),
                     ("durum.json", {"son_kontrol": "x", "kayit": {k: len(v) for k, v in l.items()}})):
            json.dump(v, open(os.path.join(d, "data", f), "w", encoding="utf-8"))
    def dogrula(*a):
        r = subprocess.run([sys.executable, os.path.join(KOK, "dogrula_veri.py")] + list(a), cwd=d, capture_output=True, text=True)
        return r.returncode, r.stdout + r.stderr
    yaz(TAM)
    bekle("dogrula_veri: git yoksa küçülme denetimi atlanır, veri yine doğrulanır", dogrula()[0] == 0, dogrula()[1])
    git("init", "-q"); git("add", "."); git("commit", "-qm", "ilk")
    bekle("dogrula_veri: değişmeyen veri geçer", dogrula()[0] == 0, dogrula()[1])
    yaz(kisa)
    kod, m = dogrula()
    bekle("dogrula_veri: kısalmış liste çıkış 1", kod == 1 and "saglik" in m, m)
    bekle("dogrula_veri: --zorla geçer", dogrula("--zorla")[0] == 0, dogrula("--zorla")[1])
finally:
    shutil.rmtree(d)


# 8. Çekme hatası: HTTP durumu ve gövdenin ilk 200 karakteri (VERI-GUNCELLEME: günlükte yalnız "Expecting value" vardı)
class Yanit(io.BytesIO):
    status = 200
    headers = {"Content-Type": "text/html"}


def cek_hatasi(urlopen):
    fetch_data.urllib.request.urlopen = urlopen
    try:
        fetch_data.fetch("")
    except Exception as e:
        return str(e)
    finally:
        fetch_data.urllib.request.urlopen = GERCEK_URLOPEN
    return ""


govde = ("<html><title>Request Rejected</title>" + "x" * 500).encode()
m = cek_hatasi(lambda *a, **k: Yanit(govde))
bekle("JSON olmayan yanıtta durum ve gövde", "200" in m and "Request Rejected" in m and "text/html" in m, m)
bekle("gövdenin yalnız ilk 200 karakteri", "x" * 163 in m and "x" * 164 not in m, m)
m = cek_hatasi(lambda *a, **k: Yanit(b""))
bekle("boş gövde açıkça yazılır", "boş" in m, m)

for ad, g in (("null", b"null"), ("dizi", b"[]"), ("hata nesnesi", b'{"Message": "Bir hata olustu"}'), ("data null", b'{"data": null, "recordsTotal": 0}')):
    m = cek_hatasi(lambda *a, **k: Yanit(g))
    bekle("liste içermeyen JSON (%s) boş liste sayılmaz, gövdesi yazılır" % ad, "data" in m and g.decode()[:10] in m, m)
bekle("boş liste geçerli yanıttır (kullanılmayan yıl)", cek_hatasi(lambda *a, **k: Yanit(b'{"data": [], "recordsTotal": 0}')) == "")


def http403(*a, **k):
    raise urllib.error.HTTPError("https://x", 403, "Forbidden", {}, io.BytesIO(b"Erisim engellendi"))


m = cek_hatasi(http403)
bekle("HTTP hatasında durum ve gövde", "403" in m and "Erisim engellendi" in m, m)

print("Bakanlık listesi korumaları: %d hata" % hata)
sys.exit(1 if hata else 0)
