#!/usr/bin/env python3
"""Google Play mağaza sayfası: 19 dilde metin, iletişim, simge, öne çıkan grafik, telefon görüntüleri.

    python3 -I uygulama/arac/play_sayfasi.py             # kuru: taslağa yazar (görüntüler de yüklenir), Play'e doğrulatır, atar
    python3 -I uygulama/arac/play_sayfasi.py --metin     # yalnız metin (kuru; --commit eklenebilir)
    python3 -I uygulama/arac/play_sayfasi.py --commit    # kaydeder, sonra yerelle karşılaştırır
    python3 -I uygulama/arac/play_sayfasi.py --denetim   # yazmaz: mağazadaki sayfa yerelle aynı mı

Metin play_metin.py yükünden; görüntüler ve grafikler `node uygulama/arac/play_goruntu.mjs` çıktısından
(uygulama/build/magaza_goruntu/play, git'te değil). Aynı olan görüntü kümesi (sha256, sırayla) yeniden yüklenmez. es-ES ve es-419
aynı klasörü kullanır. Sınaması: uygulama/test/play_test.py.
"""
import argparse
import concurrent.futures as cf
import hashlib
import json
import os
import struct
import sys

BURA = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BURA)
import play_metin  # noqa: E402
from play_urunleri import PAKET, Play  # noqa: E402

KOK = os.path.dirname(BURA)
GORUNTU = os.path.join(KOK, 'build', 'magaza_goruntu', 'play')
ILETISIM = {'defaultLanguage': 'en-US', 'contactEmail': 'hello@littlehazelnut.com',
            'contactWebsite': 'https://littlehazelnut.com/umi/destek/'}
YUKLE = f'https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/{PAKET}'


def png_boyu(yol):
    with open(yol, 'rb') as f:
        b = f.read(26)
    if b[:8] != b'\x89PNG\r\n\x1a\n':
        raise ValueError(f'PNG değil: {yol}')
    return struct.unpack('>II', b[16:24]) + (b[25] in (4, 6),)


def metinler():
    return play_metin.yuk()


def kumeler(kok=None):
    """[(Play dili, tür, dosyalar)]"""
    kok = kok or GORUNTU
    k = [('en-US', 'icon', [os.path.join(kok, 'grafik', 'simge_512.png')]),
         ('en-US', 'featureGraphic', [os.path.join(kok, 'grafik', 'one_cikan_1024x500.png')])]
    for kod, d in play_metin.PLAY.items():
        kl = os.path.join(kok, d)
        k.append((kod, 'phoneScreenshots',
                  [os.path.join(kl, x) for x in sorted(os.listdir(kl)) if x.endswith('.png')] if os.path.isdir(kl) else []))
    return k


def goruntu_hatalari(k):
    """Boy sınırları kardeş depodaki yayınlardan (SoClose 30.12.2026 kabul edildi); oran 2:1'i geçemez."""
    h = []
    for dil, tur, yollar in k:
        if tur == 'phoneScreenshots' and not 4 <= len(yollar) <= 8:
            h.append(f'{dil}: {len(yollar)} telefon görüntüsü (4-8)')
        for y in yollar:
            if not os.path.exists(y):
                h.append(f'yok: {y}')
                continue
            w, b, alfa = png_boyu(y)
            if tur == 'icon' and (w, b) != (512, 512) or tur == 'featureGraphic' and ((w, b) != (1024, 500) or alfa):
                h.append(f'{y}: {w}x{b} alfa {alfa}')
            if tur == 'phoneScreenshots' and (min(w, b) < 1080 or max(w, b) > 3840 or max(w, b) > 2 * min(w, b) or alfa):
                h.append(f'{y}: {w}x{b} alfa {alfa}')
    return h


def ozet(yol):
    with open(yol, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def govde(kod, m):
    return {'language': kod, **{a: m[a] for a in ('title', 'shortDescription', 'fullDescription')}}


def canli_kume(p, e, dil, tur):
    return [x['sha256'] for x in p.tamam('GET', f'/edits/{e}/listings/{dil}/{tur}').get('images', [])]


def kume_yaz(p, e, dil, tur, yollar):
    if canli_kume(p, e, dil, tur) == [ozet(y) for y in yollar]:
        return f'{dil} {tur}: aynı'
    p.tamam('DELETE', f'/edits/{e}/listings/{dil}/{tur}')
    for y in yollar:
        with open(y, 'rb') as f:
            d, r = p.ham('POST', f'{YUKLE}/edits/{e}/listings/{dil}/{tur}?uploadType=media', f.read(), 'image/png', 120)
        if d >= 300:
            sys.exit(f'{dil} {tur} {os.path.basename(y)}: {d} {json.dumps(r, ensure_ascii=False)[:300]}')
    return f'{dil} {tur}: {len(yollar)} yüklendi'


def farklar(p, e, metin, k):
    """Taslaktaki ya da mağazadaki sayfanın yerelden farkları."""
    h = []
    canli = {x['language']: x for x in p.tamam('GET', f'/edits/{e}/listings').get('listings', [])}
    h += [f'dil fazla ya da eksik: {x}' for x in sorted(canli.keys() ^ metin.keys())]
    for kod in canli.keys() & metin.keys():
        for ad, deger in govde(kod, metin[kod]).items():
            if canli[kod].get(ad, '').strip() != deger.strip():
                h.append(f'{kod} {ad}')
    ayrinti = p.tamam('GET', f'/edits/{e}/details')
    h += [f'iletişim {a}: {ayrinti.get(a)}' for a, v in ILETISIM.items() if ayrinti.get(a) != v]
    with cf.ThreadPoolExecutor(4) as havuz:
        for (dil, tur, y), c in zip(k, havuz.map(lambda x: canli_kume(p, e, x[0], x[1]), k)):
            if c != [ozet(z) for z in y]:
                h.append(f'{dil} {tur}: {len(c)} görüntü yerelden farklı')
    return h


def main():
    ap = argparse.ArgumentParser()
    for x in ('commit', 'metin', 'denetim'):
        ap.add_argument('--' + x, action='store_true')
    a = ap.parse_args()
    if a.commit and a.denetim:
        ap.error('--commit ile --denetim birlikte verilmez: denetim yazmaz')
    metin = metinler()
    k = [] if a.metin else kumeler()
    h = goruntu_hatalari(k)
    if h:
        sys.exit('\n'.join('HATA: ' + x for x in h))
    p = Play()
    e = p.tamam('POST', '/edits', {})['id']
    try:
        if not a.denetim:
            p.tamam('PATCH', f'/edits/{e}/details', ILETISIM)
            for kod, m in metin.items():
                p.tamam('PUT', f'/edits/{e}/listings/{kod}', govde(kod, m))
            with cf.ThreadPoolExecutor(4) as havuz:
                for satir in havuz.map(lambda x: kume_yaz(p, e, *x), k):
                    print(satir, flush=True)
        h = farklar(p, e, metin, k)
        if h:
            sys.exit('\n'.join('FARK: ' + x for x in h))
        if a.commit and not a.denetim:
            p.tamam('POST', f'/edits/{e}:commit')
            e = None
        elif not a.denetim:
            p.tamam('POST', f'/edits/{e}:validate')
    finally:
        if e:
            p.cagir('DELETE', f'/edits/{e}')
    if a.commit and not a.denetim:
        e = p.tamam('POST', '/edits', {})['id']
        try:
            h = farklar(p, e, metin, k)
        finally:
            p.cagir('DELETE', f'/edits/{e}')
        if h:
            sys.exit('\n'.join('KAYITTAN SONRA FARK: ' + x for x in h))
    print(f"play_sayfasi: {'kaydedildi ve geri okundu' if a.commit else ('metinler aynı, görüntülere bakılmadı' if a.metin else 'mağaza yerelle aynı') if a.denetim else 'kuru, doğrulandı'}: "
          f'{len(metin)} dil, {len(k)} görüntü kümesi')


if __name__ == '__main__':
    main()
