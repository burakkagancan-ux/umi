"""Açılış ekranındaki Little Hazelnut imzasının boyu ve yerleşimi (kabul testi).

LaunchScreen.storyboard'daki Auto Layout kısıtlarından iki görselin (AcilisLogo, AcilisImza) çerçevesini hesaplar,
PNG'lerin saydam olmayan sınır kutusunu aspect-fit ile çerçeveye oturtur ve ekranda GÖRÜNEN dikdörtgeni ölçer.
  K1 393x852: imza içeriği 88-104 pt      K2 öteki dikey telefonlar: 72-104 pt (72 türetildi: 88 x 320/393 = 71,7)
  K3 yatay telefon + iPad: 88-104 pt      K4 logo ile imza arası dikeyde en az 8 pt (8: seçildi, doğrulanmadı)
  K4b alt güvenli alan 34 iken de logo ile imza kesişmez (sağlamlık, her boy)
  K5 ekran / güvenli alan içinde, ortalı  K6 kopyalar bayt bayt aynı      K7 açık/koyu imza içerik kutusu aynı

K4'ün alt güvenli alanları: dikey telefon 0/34, yatay telefon 0/21, iPad 0/20.
  20: okundu (iPhone 16e simülatörü, iOS 27.0, açılış ekran görüntüsünün piksel ölçümü, 25.12.2026; yatay
  844x390'da yaklaşık 20 pt çıktı: 20 + 28 + 37,2 = 85,2; ölçülen 85,0). 21: seçildi (ölçülenin 1 pt üstü, pay).

Tanınan kısıt ailesi: genişlik/yükseklik = üst görünüm x çarpan (+sabit), sabit sınır, en-boy oranı,
centerX/centerY = üst görünüm, alt kenar = güvenli alan (ya da üst görünüm) altı - sabit. Başkası HATA.
imageView'ın kendi (intrinsic) boyu modele katılmaz; bunun geçerli olması için sıkışma direnci önceliği (yazılmamışsa
750) o görünümün zorunlu olmayan her boyut kısıtının önceliğinden KÜÇÜK olmalı, yoksa model geçersiz sayılır
(okundu, 25.12.2026, aynı simülatör: 750'ye 750'de görünüm üst sınıra dayandı; imza 61,8 yerine 74,7 pt çıktı).

Yollar ortam değişkeniyle değiştirilebilir (deneme için): ACILIS_STORYBOARD, ACILIS_KOPYA, ACILIS_KAYNAK,
ACILIS_VARLIK. Yalnız standart kitaplık."""
import json, os, struct, sys, zlib
import xml.etree.ElementTree as ET

os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))

STORYBOARD = os.environ.get("ACILIS_STORYBOARD", "uygulama/ios-kaynak/acilis/LaunchScreen.storyboard")
KOPYA = os.environ.get("ACILIS_KOPYA", "uygulama/ios/App/App/Base.lproj/LaunchScreen.storyboard")
KAYNAK = os.environ.get("ACILIS_KAYNAK", "uygulama/ios-kaynak/acilis")
VARLIK = os.environ.get("ACILIS_VARLIK", "uygulama/ios/App/App/Assets.xcassets")

ALFA_ESIGI = 8          # alfa > 8/255 olan piksel "saydam değil" sayılır
BOSLUK = 8.0            # K4, pt (seçildi, doğrulanmadı)
PAY = 1e-6
ICERIK_PAYI_PX = 2      # K7

TELEFON = [(320, 568), (375, 667), (375, 812), (390, 844), (393, 852), (402, 874), (414, 896), (430, 932), (440, 956)]
IPAD = [(768, 1024), (820, 1180), (1024, 1366)]
YATAY = [(y, g) for g, y in TELEFON]
BOYLAR = TELEFON + YATAY + IPAD + [(y, g) for g, y in IPAD]
ALT_PAYLAR = [0, 21, 34]          # K1-K3 ölçümü ve K5
DIRENC_VARSAYILAN = 750.0         # UIKit: sıkışma direncinin varsayılan önceliği

hata = 0
say = 0


def bak(ad, kosul, deger=""):
    global hata, say
    say += 1
    if not kosul:
        hata += 1
    print("  %s %s%s" % ("tamam:" if kosul else "HATA: ", ad, " -> " + deger if deger else ""))


class ModelHatasi(Exception):
    pass


# ---------------------------------------------------------------- storyboard okuma

IZINLI = {"id", "firstItem", "firstAttribute", "secondItem", "secondAttribute", "relation", "constant",
          "multiplier", "priority"}


def carpan_oku(s):
    if ":" in s:
        a, b = s.split(":")
        return float(a) / float(b)
    return float(s)


def oku(metin):
    """Storyboard metni -> {"gorunum": {görsel adı: {"boyut": [...], "x": ..., "y": ...}}}."""
    kok = ET.fromstring(metin)
    if next(kok.iter("variation"), None) is not None:
        raise ModelHatasi("tanınmayan kısıt: boyut sınıfı değişkesi (variation)")
    ustler = [v for v in kok.iter("view") if v.get("key") == "view"]
    if len(ustler) != 1:
        raise ModelHatasi("tek bir kök görünüm bekleniyor, bulunan %d" % len(ustler))
    ust = ustler[0]
    uid = ust.get("id")
    guvenli = None
    for g in ust.findall("viewLayoutGuide"):
        if g.get("key") == "safeArea":
            guvenli = g.get("id")
    gorunumler = {}
    kimlikten = {}
    for v in ust.findall("./subviews/imageView"):
        ad = v.get("image")
        if ad in gorunumler:
            raise ModelHatasi("aynı görsel iki kez: %s" % ad)
        if v.get("contentMode") != "scaleAspectFit":
            raise ModelHatasi("%s scaleAspectFit çizmiyor" % ad)
        if v.get("translatesAutoresizingMaskIntoConstraints") != "NO":
            raise ModelHatasi("%s Auto Layout kullanmıyor" % ad)
        gorunumler[ad] = {"boyut": [], "oran": [], "x": [], "y": [], "direnc": [
            (eksen, float(v.get(eksen + "CompressionResistancePriority", DIRENC_VARSAYILAN)))
            for eksen in ("horizontal", "vertical")]}
        kimlikten[v.get("id")] = gorunumler[ad]

    sahipler = [(ust, uid)] + [(v, v.get("id")) for v in ust.findall("./subviews/imageView")]
    taranan = 0
    for eleman, sahip in sahipler:
        for k in eleman.findall("./constraints/constraint"):
            taranan += 1
            kisit_ekle(k, sahip, uid, guvenli, kimlikten)
    if taranan != len(list(kok.iter("constraint"))):
        raise ModelHatasi("tanınmayan kısıt: beklenmeyen bir öğenin altında kısıt var")
    return gorunumler


def kisit_ekle(k, sahip, uid, guvenli, kimlikten):
    def red(neden):
        raise ModelHatasi("tanınmayan kısıt %s (%s): %s" % (
            k.get("id"), neden, " ".join('%s="%s"' % (a, b) for a, b in k.attrib.items() if a != "id")))

    if set(k.attrib) - IZINLI:
        red("bilinmeyen öznitelik")
    a1 = k.get("firstAttribute")
    a2 = k.get("secondAttribute")
    o1 = k.get("firstItem", sahip)
    o2 = k.get("secondItem", sahip if a2 else None)
    iliski = {None: "==", "equal": "==", "lessThanOrEqual": "<=", "greaterThanOrEqual": ">="}.get(k.get("relation"))
    if iliski is None:
        red("bilinmeyen ilişki")
    sabit = float(k.get("constant", "0"))
    carpan = carpan_oku(k.get("multiplier", "1"))
    oncelik = float(k.get("priority", "1000"))
    boyutlar = ("width", "height")

    if a1 in boyutlar:
        if o1 not in kimlikten:
            red("boyutu kısıtlanan öğe görsel değil")
        g = kimlikten[o1]
        if a2 is None and o2 is None:
            g["boyut"].append((a1, iliski, None, 0.0, sabit, oncelik))
        elif a2 in boyutlar and o2 == uid:
            g["boyut"].append((a1, iliski, a2, carpan, sabit, oncelik))
        elif a2 in boyutlar and o2 == o1 and a1 != a2:
            if iliski != "==" or sabit != 0 or oncelik < 1000 or carpan <= 0:
                red("en-boy oranı yalnız zorunlu, sabitsiz eşitlik olabilir")
            g["oran"].append(carpan if a1 == "width" else 1.0 / carpan)   # genişlik / yükseklik
        else:
            red("boyut bağıntısı")
        return

    if carpan != 1 or iliski != "==" or a2 is None:
        red("konum kısıtı yalnız çarpansız eşitlik olabilir")
    if o1 not in kimlikten:          # ters yazım: üst.a = görsel.a + c  ->  görsel.a = üst.a - c
        o1, o2, a1, a2, sabit = o2, o1, a2, a1, -sabit
    if o1 not in kimlikten or a1 != a2:
        red("konum bağıntısı")
    g = kimlikten[o1]
    if a1 == "centerX" and o2 == uid:
        g["x"].append(sabit)
    elif a1 == "centerY" and o2 == uid:
        g["y"].append(("orta", sabit))
    elif a1 == "bottom" and o2 is not None and o2 in (guvenli, uid):
        g["y"].append(("guvenli_alt" if o2 == guvenli else "alt", sabit))
    else:
        red("konum bağıntısı")


def kapi(g):
    """Model geçerlilik kapısı: görselin kendi boyu hangi eksende zorunlu olmayan bir boyut kısıtını ezebilir."""
    yumusak = [o for *_, o in g["boyut"] if o < 1000]
    return ["%s direnç %g >= kısıt önceliği %g" % (eksen, direnc, min(yumusak))
            for eksen, direnc in g["direnc"] if yumusak and direnc >= min(yumusak)]


# ---------------------------------------------------------------- yerleşim

def genislik_coz(ad, kisitlar):
    """Tek bilinmeyen (genişlik). kisitlar: (ilişki, değer, öncelik). Zorunlular aralığı kurar, zorunlu olmayanlar
    öncelik sırasıyla aralığın izin verdiği ölçüde sağlanır."""
    alt, ust = 0.0, float("inf")
    for oncelik in sorted({o for _, _, o in kisitlar}, reverse=True):
        grup = [(i, v) for i, v, o in kisitlar if o == oncelik]
        if oncelik >= 1000:
            for i, v in grup:
                if i in ("==", ">="):
                    alt = max(alt, v)
                if i in ("==", "<="):
                    ust = min(ust, v)
            if alt > ust + PAY:
                raise ModelHatasi("%s: zorunlu kısıtlar çelişiyor (%.2f > %.2f)" % (ad, alt, ust))
            continue
        for i, v in [x for x in grup if x[0] != "=="]:
            if i == "<=":
                if v >= alt:
                    ust = min(ust, v)
                else:
                    ust = alt
            else:
                if v <= ust:
                    alt = max(alt, v)
                else:
                    alt = ust
        hedefler = [min(max(v, alt), ust) for i, v in grup if i == "=="]
        if hedefler:
            if max(hedefler) - min(hedefler) > PAY:
                raise ModelHatasi("%s: aynı öncelikte (%g) çelişen eşitlikler, sonuç belirsiz" % (ad, oncelik))
            alt = ust = hedefler[0]
    if ust - alt > PAY:
        raise ModelHatasi("%s: boyut kısıtlardan tek değere inmiyor (%.2f .. %.2f)" % (ad, alt, ust))
    return alt


def cerceve(ad, g, gen, yuk, alt_pay):
    """(sol, üst, genişlik, yükseklik), pt."""
    ust_boyut = {"width": float(gen), "height": float(yuk)}
    if g["oran"]:
        oran = g["oran"][0]
        if any(abs(o - oran) > PAY for o in g["oran"]):
            raise ModelHatasi("%s: çelişen en-boy oranları" % ad)
        w_kisit = []
        for boyut, iliski, ref, carpan, sabit, oncelik in g["boyut"]:
            v = sabit + (carpan * ust_boyut[ref] if ref else 0)
            w_kisit.append((iliski, v if boyut == "width" else v * oran, oncelik))
        w = genislik_coz(ad, w_kisit)
        h = w / oran
    else:
        def tek(boyut):
            return genislik_coz(ad + " " + boyut, [
                (i, s + (c * ust_boyut[r] if r else 0), o) for b, i, r, c, s, o in g["boyut"] if b == boyut])
        w, h = tek("width"), tek("height")
    if w <= 0 or h <= 0:
        raise ModelHatasi("%s: boyut sıfır" % ad)
    if len(g["x"]) != 1 or len(g["y"]) != 1:
        raise ModelHatasi("%s: yatay/dikey konum tek kısıtla verilmiyor (%d/%d)" % (ad, len(g["x"]), len(g["y"])))
    x = gen / 2.0 + g["x"][0] - w / 2.0
    tur, sabit = g["y"][0]
    if tur == "orta":
        y = yuk / 2.0 + sabit - h / 2.0
    else:
        y = yuk - (alt_pay if tur == "guvenli_alt" else 0) + sabit - h
    return (x, y, w, h)


def icerik(c, resim):
    """Çerçeveye aspect-fit oturan görselin saydam olmayan dikdörtgeni: (sol, üst, sağ, alt)."""
    x, y, w, h = c
    iw, ih, (s, u, sa, al) = resim
    o = min(w / iw, h / ih)
    bx, by = x + (w - iw * o) / 2.0, y + (h - ih * o) / 2.0
    return (bx + s * o, by + u * o, bx + sa * o, by + al * o)


# ---------------------------------------------------------------- PNG

def alfa_kutusu(veri):
    """8 bit RGBA, taramasız PNG -> (genişlik, yükseklik, (sol, üst, sağ, alt)); sağ/alt hariç sınır.
    Süzgeçler kanal başına işlediği için yalnız alfa kanalı çözülür."""
    if veri[:8] != b"\x89PNG\r\n\x1a\n":
        raise ModelHatasi("PNG değil")
    i, idat, bas = 8, [], None
    while i < len(veri):
        n = struct.unpack(">I", veri[i:i + 4])[0]
        tur, govde = veri[i + 4:i + 8], veri[i + 8:i + 8 + n]
        if tur == b"IHDR":
            bas = struct.unpack(">IIBBBBB", govde)
        elif tur == b"IDAT":
            idat.append(govde)
        i += 12 + n
    gen, yuk, derinlik, renk, _, _, tarama = bas
    if (derinlik, renk, tarama) != (8, 6, 0):
        raise ModelHatasi("yalnız 8 bit RGBA taramasız PNG okunur")
    ham = zlib.decompress(b"".join(idat))
    adim = gen * 4 + 1
    if len(ham) != adim * yuk:
        raise ModelHatasi("PNG veri boyu tutmuyor")
    onceki = bytearray(gen)
    sol, ust, sag, alt = gen, yuk, 0, 0
    for y in range(yuk):
        suzgec = ham[y * adim]
        sira = bytearray(ham[y * adim + 4:(y + 1) * adim:4])
        if suzgec == 1:
            a = 0
            for x in range(gen):
                a = sira[x] = (sira[x] + a) & 255
        elif suzgec == 2:
            for x in range(gen):
                sira[x] = (sira[x] + onceki[x]) & 255
        elif suzgec == 3:
            a = 0
            for x in range(gen):
                a = sira[x] = (sira[x] + ((a + onceki[x]) >> 1)) & 255
        elif suzgec == 4:
            a = c = 0
            for x in range(gen):
                b = onceki[x]
                p = a + b - c
                pa, pb, pc = abs(p - a), abs(p - b), abs(p - c)
                a = sira[x] = (sira[x] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
                c = b
        elif suzgec != 0:
            raise ModelHatasi("bilinmeyen PNG süzgeci %d" % suzgec)
        onceki = sira
        if max(sira) > ALFA_ESIGI:
            ust, alt = min(ust, y), y + 1
            sol = min(sol, next(x for x in range(gen) if sira[x] > ALFA_ESIGI))
            sag = max(sag, next(x for x in range(gen - 1, -1, -1) if sira[x] > ALFA_ESIGI) + 1)
    if sag == 0:
        raise ModelHatasi("görsel tümüyle saydam")
    return (gen, yuk, (sol, ust, sag, alt))


def gorsel_oku(ad):
    """imageset -> {"açık": (g, y, kutu), "koyu": ...}"""
    klasor = os.path.join(KAYNAK, ad + ".imageset")
    sonuc = {}
    for r in json.load(open(os.path.join(klasor, "Contents.json"), encoding="utf-8"))["images"]:
        if "filename" not in r:
            continue
        koyu = any(a.get("value") == "dark" for a in r.get("appearances", []))
        sonuc["koyu" if koyu else "açık"] = alfa_kutusu(open(os.path.join(klasor, r["filename"]), "rb").read())
    if set(sonuc) != {"açık", "koyu"}:
        raise ModelHatasi("%s: açık ve koyu görsel bekleniyor" % ad)
    return sonuc


# ---------------------------------------------------------------- modelin kendi sınaması (elle hesaplanmış)

def ornek(kisitlar):
    return ('<d><view key="view" id="U"><subviews><imageView id="G" image="R" contentMode="scaleAspectFit" '
            'translatesAutoresizingMaskIntoConstraints="NO"/></subviews><viewLayoutGuide key="safeArea" id="S"/>'
            '<constraints>%s</constraints></view></d>' % kisitlar)


def k(ozellik):
    return "<constraint %s/>" % ozellik


def yakin(a, b):
    return all(abs(p - q) < 1e-6 for p, q in zip(a, b))


def oz_sinama():
    orta = k('firstItem="G" firstAttribute="centerX" secondItem="U" secondAttribute="centerX"')
    orta_y = k('firstItem="G" firstAttribute="centerY" secondItem="U" secondAttribute="centerY"')
    alttan = k('firstItem="S" firstAttribute="bottom" secondItem="G" secondAttribute="bottom" constant="28"')
    yarim = k('firstItem="G" firstAttribute="width" secondItem="U" secondAttribute="width" multiplier="0.5" '
              'priority="750"')
    tavan = k('firstItem="G" firstAttribute="width" relation="lessThanOrEqual" constant="200"')
    taban = k('firstItem="G" firstAttribute="width" relation="greaterThanOrEqual" constant="240"')
    oran = k('firstItem="G" firstAttribute="width" secondItem="G" secondAttribute="height" multiplier="5:2"')
    boy_tavan = k('firstItem="G" firstAttribute="height" secondItem="U" secondAttribute="height" multiplier="0.1" '
                  'relation="lessThanOrEqual"')

    def c(kisitlar, gen, yuk, pay):
        return cerceve("R", oku(ornek(kisitlar))["R"], gen, yuk, pay)

    # 1) 300 genişlik: 0,5 x 300 = 150 (tavanın altında), boy 60; alt = 600-34-28 = 538, üst 478
    bak("model 1: oran + yumuşak eşitlik + alt güvenli alan",
        yakin(c(orta + alttan + yarim + tavan + oran, 300, 600, 34), (75, 478, 150, 60)))
    # 2) 1000 genişlik: 500 istenir, zorunlu tavan 200; boy 80; üst = 400-40 = 360
    bak("model 2: zorunlu üst sınır yumuşak eşitliği keser",
        yakin(c(orta + orta_y + yarim + tavan + oran, 1000, 800, 0), (400, 360, 200, 80)))
    # 3) yatay 800x300: boy sınırı 30 -> genişlik 75; üst = 300-21-28-30 = 221
    bak("model 3: yükseklik sınırı oran üzerinden genişliğe geçer",
        yakin(c(orta + alttan + yarim + boy_tavan + oran, 800, 300, 21), (362.5, 221, 75, 30)))
    # 4) 200 genişlik: 100 istenir, zorunlu taban 240
    bak("model 4: zorunlu alt sınır", yakin(c(orta + orta_y + yarim + taban + oran, 200, 400, 0),
                                            (-20, 152, 240, 96)))
    # 5) 200x80 görselin içeriği (50,20)-(150,60); 100x100 çerçevede ölçek 0,5, dikey boşluk 30
    bak("model 5: aspect-fit içerik dikdörtgeni",
        yakin(icerik((10, 10, 100, 100), (200, 80, (50, 20, 150, 60))), (35, 50, 85, 70)))
    try:
        oku(ornek(orta + k('firstItem="G" firstAttribute="top" secondItem="U" secondAttribute="top"')))
        red = False
    except ModelHatasi as e:
        red = "tanınmayan kısıt" in str(e)
    bak("model 6: tanınmayan kısıt sessiz geçmez", red)
    def direncli(ozellik):
        xml = ornek(orta + orta_y + yarim + oran).replace('id="G" image', 'id="G" %s image' % ozellik)
        return kapi(oku(xml)["R"])

    bak("model 7: kapı düşer (direnç yazılmamış = 750, kısıt 750)", len(direncli("")) == 2)
    bak("model 8: kapı geçer (iki eksende direnç 749, kısıt 750)",
        direncli('horizontalCompressionResistancePriority="749" verticalCompressionResistancePriority="749"') == [])
    bak("model 9: kapı tek eksende de düşer",
        len(direncli('horizontalCompressionResistancePriority="749"')) == 1)
    # PNG: 3x5, her satır ayrı süzgeç (0-4); süzülmemiş alfa yalnız (1,1),(2,2),(1,3) dolu
    alfa = [[0, 0, 0], [0, 200, 0], [0, 0, 90], [0, 255, 0], [0, 0, 0]]
    ham, once = bytearray(), [0] * 12
    for suzgec, satir in enumerate(alfa):
        duz = [v for a in satir for v in (7, 8, 9, a)]
        ham.append(suzgec)
        for i, v in enumerate(duz):
            a = duz[i - 4] if i >= 4 else 0
            b, ck = once[i], once[i - 4] if i >= 4 else 0
            p = a + b - ck
            pa, pb, pc = abs(p - a), abs(p - b), abs(p - ck)
            tahmin = [0, a, b, (a + b) // 2, a if pa <= pb and pa <= pc else b if pb <= pc else ck][suzgec]
            ham.append((v - tahmin) & 255)
        once = duz

    def parca(t, g):
        return struct.pack(">I", len(g)) + t + g + struct.pack(">I", zlib.crc32(t + g) & 0xffffffff)

    png = (b"\x89PNG\r\n\x1a\n" + parca(b"IHDR", struct.pack(">IIBBBBB", 3, 5, 8, 6, 0, 0, 0))
           + parca(b"IDAT", zlib.compress(bytes(ham))) + parca(b"IEND", b""))
    bak("model 10: PNG çözücü, 5 süzgeç", alfa_kutusu(png) == (3, 5, (1, 1, 3, 4)))


# ---------------------------------------------------------------- denetimler

def dosyalar(kok):
    sonuc = {}
    for ad in sorted(os.listdir(kok)):
        if ad.endswith(".imageset"):
            for d in sorted(os.listdir(os.path.join(kok, ad))):
                if not d.startswith("."):
                    sonuc[ad + "/" + d] = open(os.path.join(kok, ad, d), "rb").read()
    return sonuc


def kopya_denetimi():
    bak("K6 storyboard kopyaları bayt bayt aynı", open(STORYBOARD, "rb").read() == open(KOPYA, "rb").read())
    kaynak = dosyalar(KAYNAK)
    bak("K6 kaynakta imageset dosyası var", bool(kaynak))
    for ad, veri in kaynak.items():
        es = os.path.join(VARLIK, ad)
        bak("K6 %s varlık kataloğundakiyle aynı" % ad, os.path.isfile(es) and open(es, "rb").read() == veri)
    for ad in sorted({a.split("/")[0] for a in kaynak}):
        fazla = sorted(d for d in os.listdir(os.path.join(VARLIK, ad))
                       if not d.startswith(".") and ad + "/" + d not in kaynak) if os.path.isdir(
            os.path.join(VARLIK, ad)) else []
        bak("K6 %s varlık kataloğunda fazladan dosya yok" % ad, not fazla, ", ".join(fazla))


def yerlesim_denetimi():
    gorunumler = oku(open(STORYBOARD, "rb").read())
    if set(gorunumler) != {"AcilisLogo", "AcilisImza"}:
        raise ModelHatasi("AcilisLogo ve AcilisImza imageView'ları bekleniyor: %s" % sorted(gorunumler))
    resim = {ad: gorsel_oku(ad) for ad in gorunumler}

    gecerli = True
    for ad, g in sorted(gorunumler.items()):
        sorun = kapi(g)
        gecerli = gecerli and not sorun
        bak("M %s: model geçerli (görselin kendi boyu kısıtı ezemez)" % ad, not sorun,
            "model geçersiz: görselin kendi boyu kısıtı ezebilir (%s)" % "; ".join(sorun) if sorun else "")
    if not gecerli:
        print("  UYARI: aşağıdaki K1-K5 sayıları model değeridir; cihazdaki yerleşimi göstermez.")

    a, ko = resim["AcilisImza"]["açık"], resim["AcilisImza"]["koyu"]
    bak("K7 açık/koyu imza içerik kutusu aynı (en çok %d px)" % ICERIK_PAYI_PX,
        a[:2] == ko[:2] and all(abs(p - q) <= ICERIK_PAYI_PX for p, q in zip(a[2], ko[2])),
        "açık %dx%d %s, koyu %dx%d %s" % (a[0], a[1], a[2], ko[0], ko[1], ko[2]))

    def yerlesim(gen, yuk, pay):
        return {ad: cerceve(ad, g, gen, yuk, pay) for ad, g in gorunumler.items()}

    # K1-K3: imza içeriğinin genişliği (her alt güvenli alanda, açık ve koyu)
    for gen, yuk in BOYLAR:
        if (gen, yuk) == (393, 852):
            olcut, en_az = "K1", 88
        elif (gen, yuk) in TELEFON:
            olcut, en_az = "K2", 72
        else:
            olcut, en_az = "K3", 88
        olculen = []
        for pay in ALT_PAYLAR:
            c = yerlesim(gen, yuk, pay)["AcilisImza"]
            for gorunus in ("açık", "koyu"):
                r = icerik(c, resim["AcilisImza"][gorunus])
                olculen.append(r[2] - r[0])
        bak("%s %dx%d imza içeriği %d-104 pt" % (olcut, gen, yuk, en_az),
            min(olculen) >= en_az - PAY and max(olculen) <= 104 + PAY,
            "%.1f pt" % min(olculen) if max(olculen) - min(olculen) < 0.05
            else "%.1f-%.1f pt" % (min(olculen), max(olculen)))

    # K4, K4b, K5
    def bosluk_olc(gen, yuk, pay):
        f = yerlesim(gen, yuk, pay)
        return min(icerik(f["AcilisImza"], resim["AcilisImza"][g])[1]
                   - icerik(f["AcilisLogo"], resim["AcilisLogo"][g])[3] for g in ("açık", "koyu"))

    def yaz(b):
        return "%.1f pt%s" % (b, " (%.1f pt ÇAKIŞIYOR)" % -b if b < 0 else "")

    for gen, yuk in BOYLAR:
        if (gen, yuk) in TELEFON:
            paylar = [0, 34]
        elif (gen, yuk) in YATAY:
            paylar = [0, 21]
        else:
            paylar = [0, 20]
        for pay in paylar:
            b = bosluk_olc(gen, yuk, pay)
            bak("K4 %dx%d alt %d: logo-imza boşluğu >= %g pt" % (gen, yuk, pay, BOSLUK), b >= BOSLUK - PAY, yaz(b))
        b = bosluk_olc(gen, yuk, 34)
        bak("K4b %dx%d alt 34: logo ile imza kesişmez" % (gen, yuk), b > PAY, yaz(b))
        for pay in ALT_PAYLAR:
            f = yerlesim(gen, yuk, pay)
            logo_icinde = True
            for gorunus in ("açık", "koyu"):
                logo = icerik(f["AcilisLogo"], resim["AcilisLogo"][gorunus])
                logo_icinde = logo_icinde and (logo[0] >= -PAY and logo[1] >= -PAY and logo[2] <= gen + PAY
                                               and logo[3] <= yuk + PAY)
            x, y, w, h = f["AcilisImza"]
            sorun = []
            if not (x >= -PAY and y >= -PAY and x + w <= gen + PAY):
                sorun.append("imza çerçevesi ekrandan taşıyor")
            if y + h > yuk - pay + PAY:
                sorun.append("imza güvenli alana %.1f pt giriyor" % (y + h - (yuk - pay)))
            if not logo_icinde:
                sorun.append("logo içeriği ekrandan taşıyor")
            for ad, (cx, _, cw, _) in f.items():
                if abs(cx + cw / 2.0 - gen / 2.0) > PAY:
                    sorun.append("%s ortalı değil" % ad)
            bak("K5 %dx%d alt %d: ekran/güvenli alan içinde ve ortalı" % (gen, yuk, pay), not sorun,
                "; ".join(sorun))


for adim in (oz_sinama, kopya_denetimi, yerlesim_denetimi):
    try:
        adim()
    except (ModelHatasi, OSError, ET.ParseError, ValueError, KeyError) as e:
        bak("%s yürütülemedi" % adim.__name__, False, str(e))

print("acilis_imza: %s (%d denetim)" % ("tamam" if not hata else "%d HATA" % hata, say))
sys.exit(1 if hata else 0)
