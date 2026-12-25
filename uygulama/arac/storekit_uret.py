#!/usr/bin/env python3
"""arac/urunler.json → ios-test/Umi.storekit (yerel StoreKit yapılandırması; elle yazılmaz). 25.12.2026, Skeinkeep'in storekit_uret.py'sinden.
ios-test/MagazaTests.swift bu dosyayla SKTestSession açar; paylaşılan şemanın Run eylemi de onu kullanır (Xcode'dan çalıştırınca
simülatörde gerçek satın alma penceresi bu ürünlerle açılır, App Store Connect'e gidilmez).

FİYATLAR ONAYLANMAMIŞ YER TUTUCUDUR (urunler.json yer_tutucu_fiyat_usd). Dosya JSON olduğu için açıklama satırı taşıyamaz: her ürünün
referenceName'i "YER TUTUCU FIYAT" ile biter. Bu dosya mağazaya hiçbir şey yazmaz; App Store Connect ürünleri ayrı iştir (belgeler/mimari/magaza.md).

    python3 -I arac/storekit_uret.py            # yazar
    python3 -I arac/storekit_uret.py --denetim  # dosya urunler.json ile aynı değilse çıkış 1 (npm test)

Kimlikler (internalID, grup kimliği) ürün kimliğinden türetilir: aynı girdi aynı dosya (denetim bayt bayt eşler).
"""

import argparse
import hashlib
import json
import os
import sys

BURA = os.path.dirname(os.path.abspath(__file__))
KOK = os.path.dirname(BURA)
HEDEF = os.path.join(KOK, 'ios-test', 'Umi.storekit')


def kimlik(s, n=8):
    return str(int(hashlib.sha256(s.encode()).hexdigest()[:12], 16) % 10 ** n).rjust(n, '1')


def yerellestir(u):
    # Yalnız en_US: fazla yerel adla SKTestSession ürünleri boş döndürüyor (nesim, 23.12.2026). Mağaza metinleri bu dosyadan gitmez.
    return [{'description': u['aciklama'], 'displayName': u['ad'], 'locale': 'en_US'}]


def uret(t):
    grup = kimlik(t['grup'])
    urunler, abonelik = [], []
    for u in t['urunler']:
        fiyat = u.get('yer_tutucu_fiyat_usd')
        if 'fiyat_usd' in u or not fiyat:
            sys.exit(f"storekit_uret: {u['kimlik']}: yalnız yer_tutucu_fiyat_usd olur (fiyatlar onaylanmadı)")
        ortak = {'displayPrice': fiyat, 'familyShareable': False, 'internalID': kimlik(u['kimlik']),
                 'localizations': yerellestir(u), 'productID': u['kimlik'],
                 'referenceName': u['kimlik'] + ' YER TUTUCU FIYAT'}
        if u['tur'] == 'abonelik':
            abonelik.append({**ortak, 'adHocOffers': [], 'codeOffers': [], 'groupNumber': 1, 'introductoryOffer': None,
                             'recurringSubscriptionPeriod': u['sure'], 'subscriptionGroupID': grup,
                             'type': 'RecurringSubscription', 'winbackOffers': []})
        elif u['tur'] == 'tek_sefer':
            urunler.append({**ortak, 'type': 'NonConsumable'})
        else:
            sys.exit(f"storekit_uret: {u['kimlik']}: tür {u['tur']} desteklenmiyor")
    d = {
        'identifier': kimlik('com.burakkagancan.umi'),
        'nonRenewingSubscriptions': [],
        'products': urunler,
        # En küçük ayar kümesi: Xcode 27'nin ek alanları SKTestSession'da ürünleri boşaltıyor (nesim)
        'settings': {'_failTransactionsEnabled': False, '_locale': 'en_US', '_storefront': 'USA', '_storeKitErrors': []},
        'subscriptionGroups': [{'id': grup, 'localizations': [], 'name': t['grup'], 'subscriptions': abonelik}],
        'version': {'major': 4, 'minor': 0},
    }
    return json.dumps(d, ensure_ascii=False, indent=2, sort_keys=True) + '\n'


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--denetim', action='store_true')
    a = ap.parse_args()
    with open(os.path.join(BURA, 'urunler.json'), encoding='utf-8') as f:
        metin = uret(json.load(f))
    if a.denetim:
        try:
            with open(HEDEF, encoding='utf-8') as f:
                var = f.read()
        except FileNotFoundError:
            var = None
        if var != metin:
            print('storekit_uret: Umi.storekit urunler.json ile aynı değil: python3 -I arac/storekit_uret.py', file=sys.stderr)
            return 1
        print('storekit_uret: denetim tamam')
        return 0
    os.makedirs(os.path.dirname(HEDEF), exist_ok=True)
    with open(HEDEF, 'w', encoding='utf-8') as f:
        f.write(metin)
    print(f'storekit_uret: yazıldı {os.path.relpath(HEDEF, KOK)}')
    return 0


if __name__ == '__main__':
    sys.exit(main())
