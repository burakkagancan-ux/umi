#!/usr/bin/env python3
"""Google Play sayfa metinleri: belgeler/MAGAZA_METINLERI.md + play_metinleri.json → Play alanları. Ağ yok.

    python3 -I uygulama/arac/play_metin.py    # denetler, dil başına uzunlukları basar

Ad ve açıklama App Store kaynağından gelir (magaza_metin.ayristir). Tek fark kullanım koşulları satırıdır: Apple'ın standart
sözleşmesi yalnız App Store içindir, Play'de o satır yazılmaz. Kısa açıklama ve sürüm notu yalnız Play'dedir. Sınırlar okundu 30.12.2026 (Play Console
Help ve androidpublisher v3): ad 30, kısa açıklama 80, tam açıklama 4000, sürüm notu 500 karakter.
"""
import json
import os
import re
import sys

BURA = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BURA)
import magaza_metin  # noqa: E402

PLAY = json.load(open(os.path.join(BURA, 'magaza_dilleri.json'), encoding='utf-8'))['play']
EK = json.load(open(os.path.join(BURA, 'play_metinleri.json'), encoding='utf-8'))
SINIR = {'title': 30, 'shortDescription': 80, 'fullDescription': 4000, 'whatsNew': 500}
# Play sayfasında App Store'un sözcükleri olmaz; Apple adı da (koşul satırı çıkınca geriye kalmamalı).
APPLE_KOSUL = 'apple.com/legal/'
YASAK = re.compile(r'app store|apple|i-?cloud|iphone|ipad|\bios\b|testflight', re.I)


def yuk(t=None, ek=None):
    """{Play dili: {title, shortDescription, fullDescription, whatsNew}}; eksik, boş, uzun ya da Apple adı taşıyan alan durdurur."""
    t, ek = magaza_metin.ayristir() if t is None else t, EK if ek is None else ek
    out, h = {}, []
    for kod, dil in PLAY.items():
        a, e = t.get(dil, {}), ek.get(dil, {})
        satir = a.get('description', '').split('\n')
        kalan = [x for x in satir if APPLE_KOSUL not in x]
        if len(satir) - len(kalan) != 1:
            h.append(f'{kod}: açıklamada {APPLE_KOSUL} satırı tam bir kez geçmeli')
        govde = '\n'.join(kalan)
        out[kod] = {'title': a.get('name', ''), 'shortDescription': e.get('kisa', ''), 'fullDescription': govde,
                    'whatsNew': e.get('notlar', '')}
        h += [f'{kod} {x}: {len(out[kod][x])} / {s}' for x, s in SINIR.items() if not 0 < len(out[kod][x]) <= s]
        h += [f'{kod} {x}: "{YASAK.search(m).group()}"' for x, m in out[kod].items() if YASAK.search(m)
              and not (h and h[-1].startswith(kod))]
    if h:
        sys.exit('\n'.join('HATA: ' + x for x in h))
    return out


if __name__ == '__main__':
    for kod, m in yuk().items():
        print(kod, ' '.join(f'{a} {len(x)}' for a, x in m.items()))
