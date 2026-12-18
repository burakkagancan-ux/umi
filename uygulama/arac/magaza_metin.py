#!/usr/bin/env python3
"""belgeler/MAGAZA_METINLERI.md → App Store yükü. Tek ayrıştırıcı: test (test/magaza_metinleri.py), ad aracı
(appstore_ad.py) ve ileride sayfayı mağazaya yazacak araç metni yalnız buradan okur; ikinci bir ayrıştırıcı yazılmaz.
Systolo arac/magaza_metin.py kalıbı. Ağa çıkmaz, App Store Connect'e yazmaz.

    python3 -I uygulama/arac/magaza_metin.py --dok [dosya]   # yerel kod → App Store alan adı → değer (JSON)

Ayrıştırma katıdır:
- Dil bölümü yalnız magaza_dilleri.json'daki dil adıyla açılır; başka her `## ` başlığı bölümü kapatır.
- Dil bölümünün dışında alan başlığı (`### name` vb.) hata verir, sessizce atlanmaz.
- Bilinmeyen alan, iki kez yazılan alan ya da dil hata verir.
- Her dil bölümünün alan kümesi kaynak dille (ilk bölüm) aynı olmalı; eksik ya da fazla alan hata verir.
Sürüm notu (whatsNew) ilk sürümde mağazada yoktur (okundu 16.12.2026, Systolo belgeler/MAGAZA_METINLERI.md:
developer.apple.com/help/app-store-connect/reference/app-information/platform-version-information); 1.0'da alan
kabul edilmez. 1.1'de ALANLAR'a 'whats-new' eklenir (sınır 4000 karakter) ve test her dilde arar.
"""
import json
import os
import sys

KOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
METIN = os.path.join(KOK, 'belgeler', 'MAGAZA_METINLERI.md')
APPLE = json.load(open(os.path.join(KOK, 'uygulama', 'arac', 'magaza_dilleri.json'), encoding='utf-8'))['apple']
# Mağazadaki gizlilik ve destek bağlantıları (her yerelde aynı; sayfalar littlehazelnut deposunda, arac/yasal_araclar.py, EN + TR tek sayfa).
# appstore_metin.py privacyPolicyUrl/supportUrl olarak yazar; test/magaza_metinleri.py açıklamanın son satırlarıyla eşleştirir.
GIZLILIK = 'https://littlehazelnut.com/umi/gizlilik/'
DESTEK = 'https://littlehazelnut.com/umi/destek/'
ALANLAR = ('name', 'subtitle', 'promo', 'keywords', 'description')
APPLE_ALAN = {'name': 'name', 'subtitle': 'subtitle', 'promo': 'promotionalText', 'keywords': 'keywords',
              'description': 'description'}


def ayristir(yol=METIN):
    """Dil → alan → metin. Biçim bozuksa SystemExit (ileti satır numarasıyla)."""
    metin = open(yol, encoding='utf-8').read()
    if '\n---\n' not in metin:
        sys.exit('ayraç (---) yok')
    diller = set(APPLE.values())
    out, dil, alan = {}, None, None
    for no, s in enumerate(metin.split('\n---\n', 1)[1].split('\n'), 1):
        if s.startswith('## '):
            ad = s[3:].strip()
            dil, alan = (ad, None) if ad in diller else (None, None)
            if dil is not None:
                if dil in out:
                    sys.exit(f'satır {no}: {dil} iki kez')
                out[dil] = {}
        elif s.startswith('### '):
            ad = s[4:].strip()
            if dil is None:
                sys.exit(f'satır {no}: "### {ad}" dil bölümünün dışında')
            if ad not in ALANLAR:
                sys.exit(f'satır {no}: {dil} bilinmeyen alan "{ad}"')
            if ad in out[dil]:
                sys.exit(f'satır {no}: {dil} {ad} iki kez')
            alan = ad
            out[dil][alan] = []
        elif dil is not None and alan is not None:
            out[dil][alan].append(s)
        elif dil is not None and s.strip():
            sys.exit(f'satır {no}: {dil} bölümünde alan başlığından önce metin')
    if not out:
        sys.exit('hiç dil bölümü yok')
    kaynak = next(iter(out))
    for d, f in out.items():
        if set(f) != set(out[kaynak]):
            fark = sorted(set(f) ^ set(out[kaynak]))
            sys.exit(f'{d}: alan kümesi kaynak dilden ({kaynak}) farklı: {fark}')
    return {d: {a: '\n'.join(v).strip() for a, v in f.items()} for d, f in out.items()}


def yuk(t):
    """Yerel kod → App Store alan adı → değer; bölümü olmayan dil boş sözlük (test düşürür)."""
    return {yerel: {APPLE_ALAN[a]: v for a, v in t.get(dil, {}).items()} for yerel, dil in APPLE.items()}


if __name__ == '__main__':
    arg = sys.argv[1:]
    if arg[:1] == ['--dok']:
        print(json.dumps(yuk(ayristir(arg[1] if len(arg) > 1 else METIN)), ensure_ascii=False, indent=1))
    else:
        sys.exit(__doc__)
