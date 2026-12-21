"""Bakanlık listesini çeker (fetch_data.py) ve listeden kalkan kayıtları data/arsiv.json'da saklar.

Bakanlık, bir kaydı belli bir süre sonra listeden kaldırıyor. Bu betik her çalıştığında
önceki data/tagsis.json ile yeni listeyi karşılaştırır:
  - önceki listede olup yeni listede olmayan kayıt -> arşive eklenir (kaldırılma tarihiyle),
  - arşivdeki bir kayıt listeye geri dönerse -> arşivden çıkarılır.
data/tagsis.json'un biçimi değişmez; arşiv ayrı bir dosyadır.

Kullanım:  python3 fetch_data_arsivli.py [--zorla]
Koruma (INC-5): bir liste çok kısalmışsa (fetch_data.py) ya da tek koşuda ARSIV_TAVANI'ndan çok kayıt arşive gidecekse
hiçbir dosya yazılmadan çıkış 1. Değişiklik gerçekse --zorla ikisini de atlar (geçersiz veriyi atlamaz).
Arşiv yalnızca betik çalışmaya başladığı günden itibaren dolar; daha önce kalkan kayıtlar bilinemez.
"""
import json, os, sys, hashlib, datetime

import fetch_data
from dogrula_veri import dogrula_arsiv, Gecersiz

OUT = fetch_data.OUT
ARSIV = "data/arsiv.json"
# Seçildi (doğrulanmadı): geçmişte tek commit'te en çok 69 kayıt arşivlendi (okundu: git geçmişi, 31f0f9d, 01.12.2026), kabaca iki katı.
# Sayılar aynı kalıp alan biçimi toptan değişirse (firma adı yazımı gibi) bütün kayıtlar "kalktı" görünür; bunu tavan yakalar.
ARSIV_TAVANI = 150
ANAHTAR_ALANLAR = ["DuyuruTarihi", "FirmaAdi", "Marka", "UrunAdi", "PartiSeriNo", "Uygunsuzluk"]


def anahtar(liste, kayit):
    """Bir kaydı listeler arasında tekil tanımlayan kısa özet (alanlardaki boşluk farkları yok sayılır)."""
    parca = [liste] + [" ".join(str(kayit.get(a) or "").split()) for a in ANAHTAR_ALANLAR]
    return hashlib.sha1("\x1f".join(parca).encode("utf-8")).hexdigest()[:16]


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
    for liste, v in onceki.items():
        for k in v:
            h = anahtar(liste, k)
            if h in yeni_anahtarlar or h in arsivdekiler:
                continue
            kayitlar.append({"anahtar": h, "liste": liste, "kaldirilma": bugun, "kayit": k})
            arsivdekiler.add(h)
            eklenen += 1
    kayitlar.sort(key=lambda a: (a["kaldirilma"], a["anahtar"]), reverse=True)
    return {"guncelleme": bugun, "aciklama": "Bakanlık listesinden kaldırılan kayıtlar. 'kaldirilma', kaydın listede görülmediği ilk gündür.",
            "kayitlar": kayitlar}, {"eklenen": eklenen, "geri_donen": geri_donen, "toplam": len(kayitlar)}


def main(argv=None):
    zorla = "--zorla" in (sys.argv[1:] if argv is None else argv)
    bugun = datetime.datetime.now(datetime.timezone.utc).date().isoformat()
    arsiv = oku(ARSIV, {"kayitlar": []})
    sonuc = []

    def denetle(onceki, yeni):             # fetch_data yazmadan önce çağırır: arşiv sorunluysa tagsis.json da değişmez
        yeni_arsiv, ozet = arsivi_guncelle(onceki, yeni, arsiv, bugun)
        if ozet["eklenen"] > ARSIV_TAVANI and not zorla:
            raise Gecersiz(f"tek koşuda {ozet['eklenen']} kayıt arşive gidecekti (tavan {ARSIV_TAVANI}). "
                           "Bakanlık kayıtları gerçekten kaldırdıysa --zorla ile yeniden çalıştırın")
        dogrula_arsiv(yeni_arsiv)
        sonuc[:] = [yeni_arsiv, ozet]

    fetch_data.main(zorla, denetle)        # hata olursa burada sys.exit ile durur; hiçbir dosya yazılmaz
    yeni_arsiv, ozet = sonuc
    if ozet["eklenen"] == 0 and ozet["geri_donen"] == 0 and os.path.exists(ARSIV):
        print("Arşivde değişiklik yok.")
        return
    fetch_data.yaz_json(ARSIV, yeni_arsiv)
    print(f"Arşiv: {ozet['eklenen']} eklendi, {ozet['geri_donen']} listeye geri döndü, toplam {ozet['toplam']}")


if __name__ == "__main__":
    main()
