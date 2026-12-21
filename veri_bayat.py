"""Bakanlık verisi bayat mı: data/durum.json son_kontrol ESIK_GUN günden eskiyse çıkış 1 (VERI-GUNCELLEME).
Günlük iş (update.yml) düşünce uygulama eski listeyi göstermeyi sürdürür; bu nöbetçi (.github/workflows/veri_bayat.yml)
durumu depo sorununa yazar. Kullanım: python3 veri_bayat.py [--gun 3] [--rapor rapor.md]
Çıkış: 0 taze, 1 bayat, 2 dosya okunamıyor ya da tarih geçersiz (gelecek tarih dahil). Test: test/veri_bayat.py
"""
import argparse, datetime, json, os, sys

ESIK_GUN = 3   # seçildi (doğrulanmadı): günlük işin art arda iki düşüşü (hafta sonu, kısa kesinti) alarm sayılmasın


def main():
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--gun", type=float, default=ESIK_GUN)
    p.add_argument("--rapor", help="sonuç metni bu dosyaya da yazılır")
    p.add_argument("--dosya", default=os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "durum.json"))
    a = p.parse_args()
    simdi = datetime.datetime.now(datetime.timezone.utc)
    try:
        with open(a.dosya, encoding="utf-8") as f:
            son = datetime.datetime.fromisoformat(json.load(f)["son_kontrol"])
        gecen = simdi - son                # dilimsiz tarihte TypeError
        if gecen < -datetime.timedelta(hours=1):
            raise ValueError("son_kontrol gelecekte: %s" % son)
    except (OSError, ValueError, KeyError, TypeError) as e:
        kod, metin = 2, "HATA: son kontrol tarihi okunamadı (%s): %r" % (os.path.basename(a.dosya), e)
    else:
        kod = 1 if gecen > datetime.timedelta(days=a.gun) else 0
        metin = "Bakanlık listesi en son %s tarihinde kontrol edildi: %d gün önce (eşik %g gün)." % (
            son.astimezone(datetime.timezone.utc).strftime("%d.%m.%Y %H:%M UTC"), gecen.days, a.gun)
        if kod:
            metin = "BAYAT. " + metin
    print(metin)
    if a.rapor:
        with open(a.rapor, "w", encoding="utf-8") as f:
            f.write(metin + "\n")
    return kod


if __name__ == "__main__":
    sys.exit(main())
