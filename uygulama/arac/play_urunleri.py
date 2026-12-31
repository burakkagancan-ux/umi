#!/usr/bin/env python3
"""Google Play'de Umi Premium ürünlerini açar ve denetler: kaynak urunler.json (App Store ile aynı kimlik, metin, ABD fiyatı).

    python3 -I uygulama/arac/play_urunleri.py --kuru      # ağsız: ürün, kademe fiyatı ve dil sayısı
    python3 -I uygulama/arac/play_urunleri.py --yaz       # ürünleri açar ya da metnini günceller, etkinleştirir, sonra denetler
    python3 -I uygulama/arac/play_urunleri.py --denetim   # yazmaz: mağaza kaynakla aynı mı; fark varsa çıkış 1

Abonelik fiyatı yalnız ilk açılışta yazılır: sonradan değişen fiyat var olan aboneyi etkiler, betik onu değiştirmez.
Kademe tutarı ve oranı App Store'dakiyle aynı kuraldan (bolge_fiyat.usd): A %100, B %75, C %50, D %30; listede olmayan ülke D.
Yerel para karşılığını Play çevirir. Play sınırları okundu 30.12.2026, androidpublisher v3 discovery 20261216: abonelik kimliği
1-40 karakter [a-z0-9_.], ad 55, açıklama 200. Sınaması: uygulama/test/play_test.py.
"""
import argparse
import base64
import json
import os
import re
import subprocess
import sys
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
from decimal import Decimal as D

BURA = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BURA)
import bolge_fiyat  # noqa: E402

PLAY_ANAHTAR = '~/.android-signing/play-service-account.json'
PAKET = 'com.burakkagancan.umi'
PLAY_DIL = json.load(open(os.path.join(BURA, 'magaza_dilleri.json'), encoding='utf-8'))['play']
ULKE = {
    'A': 'US CA GB IE DE AT CH LI LU FR BE NL DK SE NO FI IS AU NZ JP SG HK AE QA KW BH SA',
    'B': 'KR TW ES IT PT GR CY MT SI EE LV LT CZ SK PL HR IL OM MO',
    'C': 'TR BR MX AR CL CO PE UY CR PA DO CN RU KZ MY TH ZA HU RO BG RS BA ME MK AL',
}
KADEME = {u: k for k, us in ULKE.items() for u in us.split()}
PAY = D('0.15')
PLAN = {'P1Y': 'yillik', 'P1M': 'aylik'}


def tanim():
    """urunler.json, betiğin okuduğu biçimde: kaynak dil ürünün kendi alanlarından, öteki diller `metinler`den."""
    t = json.load(open(os.path.join(BURA, 'urunler.json'), encoding='utf-8'))
    return {'urunler': [{'id': u['kimlik'], 'tur': u['tur'], 'usd': u['fiyat_usd'], 'sure': u.get('sure'),
                         'metin': {'en': {'ad': u['ad'], 'aciklama': u['aciklama']}, **t['metinler'][u['kimlik']]}}
                        for u in t['urunler']]}


def fiyatlar(u):
    return {k: bolge_fiyat.usd(u['usd'], k) for k in 'ABCD'}


def satirlar(u):
    """[{languageCode, title, description}], Play dilleri sırasıyla; dil eksikse KeyError ile durur."""
    return [{'languageCode': kod, 'title': u['metin'][dil]['ad'], 'description': u['metin'][dil]['aciklama']}
            for kod, dil in PLAY_DIL.items()]


def abonelik_mi(u):
    return u['tur'] == 'abonelik'


def hatalar(t):
    h = []
    for u in t['urunler']:
        kimlik = u['id']
        if not re.fullmatch(r'[a-z0-9][a-z0-9_.]*', kimlik):
            h.append(f'{kimlik}: Play kimlik kuralına uymuyor')
        if abonelik_mi(u) and len(kimlik) > 40:
            h.append(f'{kimlik}: abonelik kimliği {len(kimlik)} karakter (en çok 40)')
        if fiyatlar(u)['A'] != D(u['usd']) or sorted(fiyatlar(u).values(), reverse=True) != list(fiyatlar(u).values()):
            h.append(f'{kimlik}: kademe tutarları ABD fiyatıyla başlamıyor ya da azalmıyor')
        for s in satirlar(u):
            if not 2 <= len(s['title']) <= 55 or not 1 <= len(s['description']) <= 200:
                h.append(f"{kimlik} {s['languageCode']}: ad ya da açıklama uzunluğu")
    return h


class Play:
    API = f'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{PAKET}'

    def __init__(self):
        a = json.load(open(os.path.expanduser(PLAY_ANAHTAR)))
        simdi = int(time.time())
        def b64(x): return base64.urlsafe_b64encode(x).rstrip(b'=')
        govde = b64(b'{"alg":"RS256","typ":"JWT"}') + b'.' + b64(json.dumps({
            'iss': a['client_email'], 'scope': 'https://www.googleapis.com/auth/androidpublisher',
            'aud': a['token_uri'], 'iat': simdi, 'exp': simdi + 3600}).encode())
        with tempfile.NamedTemporaryFile('w', delete=False) as k:
            k.write(a['private_key'])
        try:
            imza = subprocess.run(['openssl', 'dgst', '-sha256', '-sign', k.name], input=govde, capture_output=True,
                                  check=True).stdout
        finally:
            os.unlink(k.name)
        veri = urllib.parse.urlencode({'grant_type': 'urn:ietf:params:oauth:grant-type:jwt-bearer',
                                       'assertion': (govde + b'.' + b64(imza)).decode()}).encode()
        self.jeton = json.load(urllib.request.urlopen(a['token_uri'], veri, timeout=60))['access_token']
        self.onbellek, self.surum = {}, None

    def ham(self, yontem, adres, veri=None, tur='application/json', sure=60):
        """(durum, yanıt). 429, 5xx ve ağ hatasında en çok 3 deneme; öteki 4xx yeniden denenmez."""
        for deneme in range(3):
            r = urllib.request.Request(adres, method=yontem, data=veri,
                                       headers={'Authorization': f'Bearer {self.jeton}', 'Content-Type': tur})
            try:
                with urllib.request.urlopen(r, timeout=sure) as y:
                    return y.status, json.loads(y.read() or b'{}')
            except urllib.error.HTTPError as e:
                ham = e.read()
                if (e.code == 429 or e.code >= 500) and deneme < 2:
                    time.sleep(3 * 3 ** deneme)
                    continue
                try:
                    return e.code, json.loads(ham or b'{}')
                except ValueError:
                    sys.exit(f'{yontem} {adres}: {e.code}, JSON olmayan yanıt (yol yanlış olabilir)')
            except (urllib.error.URLError, TimeoutError, ConnectionError) as e:
                if deneme == 2:
                    sys.exit(f'{yontem}: ağ hatası, 3 deneme: {e}')
                time.sleep(3 * 3 ** deneme)

    def cagir(self, yontem, yol, govde=None, **q):
        return self.ham(yontem, self.API + yol + ('?' + urllib.parse.urlencode(q) if q else ''),
                        None if govde is None else json.dumps(govde).encode())

    def tamam(self, yontem, yol, govde=None, **q):
        d, y = self.cagir(yontem, yol, govde, **q)
        if d >= 300:
            sys.exit(f'{yontem} {yol}: {d} {json.dumps(y, ensure_ascii=False)[:700]}')
        return y

    def cevir(self, tutar):
        if tutar not in self.onbellek:
            birim, kesir = divmod(tutar, 1)
            y = self.tamam('POST', '/pricing:convertRegionPrices', {'price': {
                'currencyCode': 'USD', 'units': str(int(birim)), 'nanos': int(kesir * 10 ** 9)}})
            self.onbellek[tutar], self.surum = y, y['regionVersion']['version']
        return self.onbellek[tutar]


def bolgesel(p, u):
    """([(ülke, fiyat)], yeni ülkeler fiyatı): her ülke kendi kademesinden."""
    satir = {}
    for k, tutar in fiyatlar(u).items():
        for ulke, c in p.cevir(tutar)['convertedRegionPrices'].items():
            if KADEME.get(ulke, 'D') == k:
                satir[ulke] = c['price']
    return sorted(satir.items()), p.cevir(fiyatlar(u)['D'])['convertedOtherRegionsPrice']


def yol(u):
    """Okuma yolu. Yalnız tek seferlik ürünün PATCH yolu küçük harflidir (discovery 20261216)."""
    return f"/{'subscriptions' if abonelik_mi(u) else 'oneTimeProducts'}/{u['id']}"


def abonelik_yaz(p, u):
    d, y = p.cagir('GET', yol(u))
    sure = u['sure']
    if d == 404:
        bolge, diger = bolgesel(p, u)
        p.tamam('POST', '/subscriptions', {
            'packageName': PAKET, 'productId': u['id'], 'listings': satirlar(u), 'basePlans': [{
                'basePlanId': PLAN[sure], 'autoRenewingBasePlanType': {'billingPeriodDuration': sure},
                'regionalConfigs': [{'regionCode': r, 'newSubscriberAvailability': True, 'price': f} for r, f in bolge],
                'otherRegionsConfig': {'usdPrice': diger['usdPrice'], 'eurPrice': diger['eurPrice'],
                                       'newSubscriberAvailability': True}}]},
                productId=u['id'], **{'regionsVersion.version': p.surum})
    elif d >= 300:
        sys.exit(f"GET {u['id']}: {d} {json.dumps(y, ensure_ascii=False)[:300]}")
    elif metin(y.get('listings', [])) != metin(satirlar(u)):
        p.cevir(D('0.99'))
        p.tamam('PATCH', yol(u), {'packageName': PAKET, 'productId': u['id'], 'listings': satirlar(u)},
                updateMask='listings', **{'regionsVersion.version': p.surum})
    p.tamam('POST', f"{yol(u)}/basePlans/{PLAN[sure]}:activate", {})


def tek_yaz(p, u):
    bolge, diger = bolgesel(p, u)
    p.tamam('PATCH', f"/onetimeproducts/{u['id']}", {
        'packageName': PAKET, 'productId': u['id'], 'listings': satirlar(u), 'purchaseOptions': [{
            'purchaseOptionId': 'buy', 'buyOption': {'legacyCompatible': True},
            'regionalPricingAndAvailabilityConfigs': [{'regionCode': r, 'price': f, 'availability': 'AVAILABLE'}
                                                      for r, f in bolge],
            'newRegionsConfig': {'usdPrice': diger['usdPrice'], 'eurPrice': diger['eurPrice'],
                                 'availability': 'AVAILABLE'}}]},
            allowMissing='true', updateMask='listings,purchaseOptions', **{'regionsVersion.version': p.surum})
    p.tamam('POST', f"{yol(u)}/purchaseOptions:batchUpdateStates", {'requests': [{'activatePurchaseOptionRequest': {
        'packageName': PAKET, 'productId': u['id'], 'purchaseOptionId': 'buy'}}]})


def metin(liste):
    return {x['languageCode']: (x['title'], x.get('description', '')) for x in liste}


def usd(f):
    return D(f.get('units', '0')) + D(f.get('nanos', 0)) / 10 ** 9


def denetim(p, t):
    h = []
    for u in t['urunler']:
        d, y = p.cagir('GET', yol(u))
        if d == 404:
            h.append(f"{u['id']}: mağazada yok")
            continue
        if d >= 300:
            sys.exit(f"GET {u['id']}: {d} {json.dumps(y, ensure_ascii=False)[:300]}")
        canli, kaynak = metin(y.get('listings', [])), metin(satirlar(u))
        fark = sorted(k for k in canli.keys() | kaynak.keys() if canli.get(k) != kaynak.get(k))
        if fark:
            h.append(f"{u['id']}: metin farklı: {' '.join(fark)}")
        planlar = y.get('basePlans' if abonelik_mi(u) else 'purchaseOptions', [])
        if len(planlar) != 1 or planlar[0].get('state') != 'ACTIVE':
            h.append(f"{u['id']}: etkin tek plan beklenir, görülen {[x.get('state') for x in planlar]}")
            continue
        acik = 'newSubscriberAvailability' if abonelik_mi(u) else 'availability'
        satir = planlar[0].get('regionalConfigs' if abonelik_mi(u) else 'regionalPricingAndAvailabilityConfigs', [])
        fiyat = {x['regionCode']: x['price'] for x in satir if x.get(acik) in (True, 'AVAILABLE')}
        beklenen = dict(bolgesel(p, u)[0])
        eksik = sorted(beklenen.keys() - fiyat.keys())
        if eksik:
            h.append(f"{u['id']}: satışta olmayan ülke: {' '.join(eksik)}")
        # Kur günden güne oynar: %15 payla yanlış kademe (kademeler en az %20 ayrı) ya da para birimi aranır.
        for r in sorted(beklenen.keys() & fiyat.keys()):
            b, c = beklenen[r], fiyat[r]
            if b['currencyCode'] != c['currencyCode'] or abs(usd(c) / usd(b) - 1) > PAY:
                h.append(f"{u['id']}: {r} {usd(c)} {c['currencyCode']}, beklenen {usd(b)} {b['currencyCode']}")
        if fiyat.get('US') and usd(fiyat['US']) != D(u['usd']):
            h.append(f"{u['id']}: ABD {usd(fiyat['US'])}, kaynak {u['usd']}")
        print(f"{u['id']}: {len(canli)} dil, {len(fiyat)} ülke, plan {planlar[0]['state']}")
    beklenen = {u['id'] for u in t['urunler']}
    canli = {x['productId'] for x in p.tamam('GET', '/subscriptions').get('subscriptions', [])} \
        | {x['productId'] for x in p.tamam('GET', '/oneTimeProducts').get('oneTimeProducts', [])}
    h += [f'{x}: mağazada var, kaynakta yok' for x in sorted(canli - beklenen)]
    return h


def main():
    a = argparse.ArgumentParser()
    g = a.add_mutually_exclusive_group(required=True)
    for ad in ('kuru', 'yaz', 'denetim'):
        g.add_argument('--' + ad, action='store_true')
    a = a.parse_args()
    t = tanim()
    h = hatalar(t)
    if not h and a.kuru:
        for u in t['urunler']:
            print(u['id'], len(u['id']), u['tur'], ' '.join(f'{k} {v}' for k, v in fiyatlar(u).items()), len(satirlar(u)), 'dil')
    if not h and not a.kuru:
        p = Play()
        if a.yaz:
            for u in t['urunler']:
                (abonelik_yaz if abonelik_mi(u) else tek_yaz)(p, u)
        h = denetim(p, t)
    print('\n'.join('HATA: ' + x for x in h) or 'play_urunleri: TAMAM')
    sys.exit(1 if h else 0)


if __name__ == '__main__':
    main()
