"""cosing_al.py indirme koruması (ağsız): servis INCI adlarının bir kısmını döndürmezse yeniden indirip birleştirir,
birleşimde de %0,5'ten fazla ad düşüyorsa dosya yazmadan durur; --zorla korumayı atlar.
İndirme (cosing_al.fetch) taklit edilir, çıktı geçici bir klasöre yazılır; depodaki kaynak/cosing/ değişmez."""
import contextlib, csv, io, os, shutil, sys, tempfile
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import cosing_al

N = 1000
ADLAR = ["AD %04d" % i for i in range(N)]
hata = 0


def kayit(ad, islev="EMOLLIENT", ref=None):
    return {"inciName": [ad], "functionName": [islev], "substanceId": [str(1000 + ADLAR.index(ad)) if ad in ADLAR else "9"],
            "reference": [ref or ad]}


SUB = [{"annexNo": ["II"], "refNo": ["1"], "inciName": ["X"], "publicationDate": ["2026-10-01T00:00:00"],
        "reference": ["s1"]}]


def kur(onceki):
    """Geçici çıktı klasörü; onceki adlarla bir ingredients.csv yazar (None: dosya yok, ilk indirme)."""
    d = tempfile.mkdtemp()
    cosing_al.OUT = d
    if onceki is not None:
        with open(os.path.join(d, "ingredients.csv"), "w", encoding="utf-8", newline="") as f:
            w = csv.writer(f, lineterminator="\n")
            w.writerow(cosing_al.ING_COLS)
            w.writerows([n, "", "EMOLLIENT", "1"] for n in sorted(onceki))
    return d


def calistir(indirmeler, argv=()):
    """indirmeler: sırayla dönecek ingredient yanıtları. (çıkış kodu, ingredient çağrı sayısı, stderr) döndürür."""
    sira = list(indirmeler)
    sayac = {"ingredient": 0}

    def sahte(tur):
        if tur == "substance":
            return SUB
        sayac["ingredient"] += 1
        return sira.pop(0)
    cosing_al.fetch = sahte
    out, err = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
        kod = cosing_al.main(list(argv))
    return kod or 0, sayac["ingredient"], err.getvalue()


def adlar(d, fn):
    p = os.path.join(d, fn)
    return {r["inci_name"]: r for r in csv.DictReader(open(p, encoding="utf-8"))} if os.path.exists(p) else {}


def bekle(ad, kosul):
    global hata
    print(("  tamam: " if kosul else "  HATA: ") + ad)
    hata += 0 if kosul else 1


tam = [kayit(n) for n in ADLAR]
eksik10 = [kayit(n) for n in ADLAR[10:]]     # %1 düşüş (eşik %0,5)
eksik5 = [kayit(n) for n in ADLAR[5:]]       # %0,5: eşik aşılmıyor (5 > 5 değil)
eksik6 = [kayit(n) for n in ADLAR[6:]]       # %0,6: eşik aşılıyor

# 1. Eşik altı (%0,5): tek indirme, yazılır, düşen 5 ad eskiye geçer
d = kur(ADLAR)
kod, n, _ = calistir([eksik5])
bekle("eşik altında tek indirme yapılır ve yazılır", kod == 0 and n == 1 and len(adlar(d, "ingredients.csv")) == N - 5
      and set(adlar(d, "ingredients_eski.csv")) == set(ADLAR[:5]))
shutil.rmtree(d)

# 2. Eşik aşılır, ikinci indirme eksikleri getirir: birleşim yazılır, eskiye kayan yok
d = kur(ADLAR)
ikinci = [kayit(n) for n in ADLAR[:500]]   # ikinci indirme de eksik ama farklı yerden
kod, n, _ = calistir([eksik10, ikinci])
bekle("eşik aşılınca bir kez daha indirilir ve birleşim yazılır", kod == 0 and n == 2
      and len(adlar(d, "ingredients.csv")) == N and not adlar(d, "ingredients_eski.csv"))
shutil.rmtree(d)

# 3. Aynı ad iki indirmede farklıysa ikincisi kullanılır
d = kur(ADLAR)
ikinci = [kayit(ADLAR[i], "HUMECTANT" if i == 0 else "EMOLLIENT") for i in range(10)]
kod, n, _ = calistir([[kayit(n) for n in ADLAR[:1] + ADLAR[10:]], ikinci])
bekle("aynı ad iki indirmede farklıysa ikincisi", kod == 0 and adlar(d, "ingredients.csv")[ADLAR[0]]["functions"] == "HUMECTANT")
shutil.rmtree(d)

# 4. Birleşimde de eşik aşılıyor: dosya yazılmaz, sıfır olmayan çıkış, örnek adlar basılır
d = kur(ADLAR)
once = open(os.path.join(d, "ingredients.csv"), encoding="utf-8").read()
kod, n, err = calistir([eksik6, eksik6])
bekle("birleşimde de düşüş varsa sıfır olmayan çıkış kodu", kod == cosing_al.DUR_KODU and kod != 0 and n == 2)
bekle("durunca ingredients.csv değişmez", open(os.path.join(d, "ingredients.csv"), encoding="utf-8").read() == once)
bekle("durunca başka dosya yazılmaz", sorted(os.listdir(d)) == ["ingredients.csv"])
bekle("düşen adlardan örnek basılır", ADLAR[0] in err and ADLAR[5] in err and "--zorla" in err)
shutil.rmtree(d)

# 5. --zorla: düşüş kabul edilir, düşen adlar eskiye geçer
d = kur(ADLAR)
kod, n, _ = calistir([eksik10, eksik10], ["--zorla"])
bekle("--zorla ile yazılır", kod == 0 and len(adlar(d, "ingredients.csv")) == N - 10
      and set(adlar(d, "ingredients_eski.csv")) == set(ADLAR[:10]))
shutil.rmtree(d)

# 6. İlk indirme (önceki dosya yok): karşılaştırma yok, tek indirme
d = kur(None)
kod, n, _ = calistir([eksik10])
bekle("önceki dosya yoksa koruma devreye girmez", kod == 0 and n == 1 and len(adlar(d, "ingredients.csv")) == N - 10)
shutil.rmtree(d)

# 7. Ek (yasak/sınırlı madde) satırları: "substance" yanıtı eksikse (INC-7: Ek II 1758 -> 1, III-VI -> 0 oluyordu)
def ek_sub(**n):
    return [{"annexNo": [ek], "refNo": [str(i + 1)], "inciName": ["%s %d" % (ek, i)], "publicationDate": ["2026-10-01T00:00:00"],
             "reference": ["%s-%d" % (ek, i)]} for ek, s in n.items() for i in range(s)]


def ek_calistir(subs, argv=()):
    sira, sayac = list(subs), [0]

    def sahte(tur):
        if tur == "ingredient":
            return tam
        sayac[0] += 1
        return sira.pop(0)
    cosing_al.fetch = sahte
    out, err = io.StringIO(), io.StringIO()
    with contextlib.redirect_stdout(out), contextlib.redirect_stderr(err):
        kod = cosing_al.main(list(argv))
    return kod or 0, sayac[0], err.getvalue()


def dosyalar(d):
    return {f: open(os.path.join(d, f), encoding="utf-8").read() for f in sorted(os.listdir(d))}


def satir(d, ek):
    return len(list(csv.reader(open(os.path.join(d, "annex.%s.csv" % ek), encoding="utf-8")))) - 1


SAY = dict(II=400, III=100, IV=50, V=40, VI=34)
TAMSUB = ek_sub(**SAY)
d = kur(None)
ek_calistir([TAMSUB])   # önceki indirme: bütün ekler dolu
once = dosyalar(d)
kod, n, err = ek_calistir([TAMSUB[:1], TAMSUB[:1]])
bekle("eksik ek yanıtı: bir kez daha indirilir, sıfır olmayan çıkış", kod == cosing_al.DUR_KODU and n == 2)
bekle("eksik ek yanıtı: hiçbir dosya değişmez", dosyalar(d) == once)
bekle("ileti eki ve sayıları söyler", "Ek II: 400 -> 1" in err and "Ek VI: 34 -> 0" in err and "--zorla" in err)
kod, n, _ = ek_calistir([TAMSUB[:300], TAMSUB[250:]])
bekle("iki eksik indirmenin birleşimi yeterse yazılır", kod == 0 and n == 2 and all(satir(d, e) == s for e, s in SAY.items()))
kod, n, err = ek_calistir([ek_sub(**dict(SAY, VI=31))] * 2)
bekle("yalnız küçük ek eksikse de durur (34 -> 31)", kod == cosing_al.DUR_KODU and "Ek VI" in err and "Ek II:" not in err)
kod, n, _ = ek_calistir([ek_sub(**dict(SAY, II=380, VI=32))])   # II tam eşikte (%95), VI'da 2 satır
bekle("eşik altında kalan azalma tek indirmeyle yazılır", kod == 0 and n == 1 and satir(d, "II") == 380 and satir(d, "VI") == 32)
once = dosyalar(d)
for ad, sub in (("bütün ekler boş", []), ("Ek IV boş", ek_sub(**dict(SAY, IV=0)))):
    try:
        kod, n, err = ek_calistir([sub] * 2, ["--zorla"])
    except ValueError as e:   # max() boş listede
        kod, err = str(e), ""
    bekle("--zorla boş eki kabul etmez (%s): dosya değişmez" % ad, kod == cosing_al.DUR_KODU and dosyalar(d) == once)
kod, n, _ = ek_calistir([ek_sub(**dict(SAY, II=5))] * 2, ["--zorla"])
bekle("--zorla ile ekler yazılır", kod == 0 and satir(d, "II") == 5)
shutil.rmtree(d)

print("cosing indirme koruması: %d hata" % hata)
sys.exit(1 if hata else 0)
