#!/usr/bin/env python3
"""Mağaza görüntülerinin sayımı, ölçüsü, alfası ve kopyaları (29.12.2026).

Diller arac/magaza_dilleri.json "apple" değerleri, ölçü ve sayı yayin_kapisi/asc_sayfa.py CIHAZ düzeniyle aynı.
  python3 -I arac/goruntu_denetim.py [klasör]      # varsayılan build/magaza_goruntu; eksik ya da bozukta çıkış 1
Alfa PNG başlığındaki renk türünden (4, 6) ya da tRNS parçasından okunur. İki dosya birebir aynıysa hatadır;
tek istisna, aynı sıradaki başlığın iki dilde de aynı yazılmasıdır (pt ve pt-BR 03, 04)."""
import collections, hashlib, json, pathlib, struct, sys

KOK = pathlib.Path(__file__).resolve().parent.parent
CIHAZ = {"ios_iphone_69": (1320, 2868, 5), "ios_ipad_13": (2064, 2752, 5)}
kok = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else KOK / "build/magaza_goruntu"
diller = sorted(set(json.loads((KOK / "arac/magaza_dilleri.json").read_text())["apple"].values()))
baslik = json.loads((KOK / "arac/goruntu_basliklar.json").read_text(encoding="utf-8"))
hata, toplam = [], 0
for cihaz, (g, y, sayi) in CIHAZ.items():
    ozet, iyi = collections.defaultdict(list), 0
    fazla = {p.name for p in (kok / cihaz).iterdir() if p.is_dir()} - set(diller) if (kok / cihaz).is_dir() else set()
    if fazla:
        hata.append(f"{cihaz}: bilinmeyen klasör {sorted(fazla)}")
    for d in diller:
        dosyalar = sorted(p.name for p in (kok / cihaz / d).glob("*.png"))
        if dosyalar != [f"0{i}.png" for i in range(1, sayi + 1)]:
            hata.append(f"{cihaz}/{d}: {dosyalar}")
        for ad in dosyalar:
            v = (kok / cihaz / d / ad).read_bytes()
            w, h, _, tur = struct.unpack(">IIBB", v[16:26])
            if v[:8] != b"\x89PNG\r\n\x1a\n" or (w, h) != (g, y):
                hata.append(f"{cihaz}/{d}/{ad}: ölçü {w}x{h}")
            elif tur in (4, 6) or b"tRNS" in v[:4096]:
                hata.append(f"{cihaz}/{d}/{ad}: alfa (renk türü {tur})")
            else:
                iyi += 1
            ozet[hashlib.md5(v).hexdigest()].append(f"{d}/{ad}")
    toplam += iyi
    print(f"{cihaz}: {iyi}/{len(diller) * sayi} dosya {g}x{y}, alfasız")
    for yerler in ozet.values():
        # (sıra, başlık) çifti tekse görüntülerin aynı olması beklenir
        if len({(y.split("/")[1], baslik[y.split("/")[0]][int(y[-5]) - 1]) for y in yerler}) > 1 or len(yerler) != len({y.split("/")[0] for y in yerler}):
            hata.append(f"{cihaz}: birebir aynı görüntü {yerler}")
beklenen = len(diller) * sum(c[2] for c in CIHAZ.values())
print(f"toplam {toplam}/{beklenen} ({len(diller)} dil)")
if hata:
    sys.exit("HATA\n" + "\n".join(hata))
