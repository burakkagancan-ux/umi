"""Bakanlık listesini çeker (fetch_data.py) ve listeden kalkan kayıtları data/arsiv.json'da saklar.

Bakanlık, bir kaydı belli bir süre sonra listeden kaldırıyor. Bu betik her çalıştığında
önceki data/tagsis.json ile yeni listeyi karşılaştırır:
  - önceki listede olup yeni listede olmayan kayıt -> arşive eklenir (kaldırılma tarihiyle),
  - arşivdeki bir kayıt listeye geri dönerse -> arşivden çıkarılır,
  - Bakanlık kaydı düzeltmişse (firma adı ya da saat değişmiş, DUZELTME_ALANLARI ve gün aynı) -> eski yazım arşive girmez.
data/tagsis.json'un biçimi değişmez; arşiv ayrı bir dosyadır.

Kullanım:  python3 fetch_data_arsivli.py [--zorla]
Koruma (INC-5): bir liste çok kısalmışsa (fetch_data.py) ya da eski kayıtlarının %20'sinden çoğu birden arşive gidecekse
hiçbir dosya yazılmadan çıkış 1. Değişiklik gerçekse --zorla ikisini de atlar (geçersiz veriyi atlamaz).
Arşiv yalnızca betik çalışmaya başladığı günden itibaren dolar; daha önce kalkan kayıtlar bilinemez.
"""
import collections, json, os, sys, hashlib, datetime

import fetch_data
from dogrula_veri import dogrula_arsiv, dogrula_devir, Gecersiz

OUT = fetch_data.OUT
ARSIV = "data/arsiv.json"
ANAHTAR_ALANLAR = ["DuyuruTarihi", "FirmaAdi", "Marka", "UrunAdi", "PartiSeriNo", "Uygunsuzluk"]
DUZELTME_ALANLARI = ["Marka", "UrunAdi", "PartiSeriNo", "Uygunsuzluk", "FirmaIl", "FirmaIlce"]
TURKIYE = datetime.timezone(datetime.timedelta(hours=3))


def anahtar(liste, kayit):
    """Bir kaydı listeler arasında tekil tanımlayan kısa özet (alanlardaki boşluk farkları yok sayılır)."""
    parca = [liste] + [" ".join(str(kayit.get(a) or "").split()) for a in ANAHTAR_ALANLAR]
    return hashlib.sha1("\x1f".join(parca).encode("utf-8")).hexdigest()[:16]


def duzeltme_izi(liste, kayit):
    """Aynı duyurunun iki yazımında ortak olan alanlar: liste, duyuru günü (Türkiye saatiyle), ürün, parti, uygunsuzluk ve yer."""
    gun = datetime.datetime.fromtimestamp(int(kayit["DuyuruTarihi"][6:-2]) / 1000, TURKIYE).date()
    return (liste, gun) + tuple(" ".join(str(kayit.get(a) or "").split()) for a in DUZELTME_ALANLARI)


def oku(yol, bos):
    if not os.path.exists(yol):
        return bos
    with open(yol, encoding="utf-8") as f:
        return json.load(f)


def arsivi_guncelle(onceki, yeni, arsiv, bugun):
    """onceki/yeni: {liste_adi: [kayit, ...]}; arsiv: {"kayitlar": [...]}. Yeni arşivi ve özet döndürür."""
    yeni_anahtarlar = {anahtar(l, k) for l, v in yeni.items() for k in v}
    kayitlar = []
    geri_donen = 0
    for a in arsiv.get("kayitlar", []):
        if a["anahtar"] in yeni_anahtarlar:
            geri_donen += 1          # listeye geri döndü: arşivde tutma
        else:
            kayitlar.append(a)
    arsivdekiler = {a["anahtar"] for a in kayitlar}
    eklenen = 0
    duzeltilen = 0
    onceki_anahtarlar = {anahtar(l, k) for l, v in onceki.items() for k in v}
    yeni_izler = collections.Counter(duzeltme_izi(l, k) for l, v in yeni.items() for k in v if anahtar(l, k) not in onceki_anahtarlar)
    giden = {}                       # liste başına, eski listede olup yenide olmayan kayıt sayısı (devir koruması)
    for liste, v in onceki.items():
        for k in v:
            h = anahtar(liste, k)
            if h in yeni_anahtarlar:
                continue
            iz = duzeltme_izi(liste, k)
            if yeni_izler[iz]:       # bu koşuda gelen bir kayıt bunun düzeltilmişi: duyuru hâlâ listede
                yeni_izler[iz] -= 1
                duzeltilen += 1
                continue
            giden[liste] = giden.get(liste, 0) + 1
            if h in arsivdekiler:
                continue
            kayitlar.append({"anahtar": h, "liste": liste, "kaldirilma": bugun, "kayit": k})
            arsivdekiler.add(h)
            eklenen += 1
    kayitlar.sort(key=lambda a: (a["kaldirilma"], a["anahtar"]), reverse=True)
    return {"guncelleme": bugun, "aciklama": "Bakanlık listesinden kaldırılan kayıtlar. 'kaldirilma', kaydın listede görülmediği ilk gündür.",
            "kayitlar": kayitlar}, {"eklenen": eklenen, "geri_donen": geri_donen, "toplam": len(kayitlar), "giden": giden, "duzeltilen": duzeltilen}


def main(argv=None):
    zorla = "--zorla" in (sys.argv[1:] if argv is None else argv)
    bugun = datetime.datetime.now(datetime.timezone.utc).date().isoformat()
    arsiv = oku(ARSIV, {"kayitlar": []})
    sonuc = []

    def denetle(onceki, yeni):             # fetch_data yazmadan önce çağırır: arşiv sorunluysa tagsis.json da değişmez
        yeni_arsiv, ozet = arsivi_guncelle(onceki, yeni, arsiv, bugun)
        try:
            dogrula_devir(onceki, ozet["giden"])
        except Gecersiz as e:
            if not zorla:
                raise
            print(f"UYARI: --zorla ile kabul edildi: {e}")
        dogrula_arsiv(yeni_arsiv)
        sonuc[:] = [yeni_arsiv, ozet]

    fetch_data.main(zorla, denetle)        # hata olursa burada sys.exit ile durur; hiçbir dosya yazılmaz
    yeni_arsiv, ozet = sonuc
    if ozet["duzeltilen"]:
        print(f"Bakanlık {ozet['duzeltilen']} kaydı düzeltmiş (firma adı ya da saat); eski yazımları arşive girmedi")
    if ozet["eklenen"] == 0 and ozet["geri_donen"] == 0 and os.path.exists(ARSIV):
        print("Arşivde değişiklik yok.")
        return
    fetch_data.yaz_json(ARSIV, yeni_arsiv)
    print(f"Arşiv: {ozet['eklenen']} eklendi, {ozet['geri_donen']} listeye geri döndü, toplam {ozet['toplam']}")


if __name__ == "__main__":
    main()
