#!/usr/bin/env python3
"""App Store Connect'te Umi Premium ürünlerini açar: tek kaynak arac/urunler.json (29.12.2026; Skeinkeep
arac/appstore_urunleri.py kopyası; storekit_uret.py de aynı dosyayı okur). Adımların tamamı: belgeler/mimari/magaza.md §7.

Ürün türleri: "kalici" (non-consumable), "yenilenmeyen" (non-renewing subscription), "abonelik" (otomatik yenilenen,
urunler.json "grup" adlı abonelik grubunda). Fiyat: ABD dolar fiyatı taban; ürün açılırken öteki ülkeler Apple'ın eşdeğer
fiyat noktasını alır; ardından ülke kademesi ortak araçla yazılır (BOLGE --yaz, 25.12.2026), --denetim onu da koşar. Yerelleştirme: urunler.json "metinler" içindeki diller (mağaza sayfasındaki dillerin hepsi zorunlu).

    python3 -I uygulama/arac/appstore_urunleri.py --kuru      # ağsız: json ve metin sınırları
    python3 -I uygulama/arac/appstore_urunleri.py --apple     # aç / eksiği tamamla (yeniden koşmak güvenli)
    python3 -I uygulama/arac/appstore_urunleri.py --denetim   # yalnız okur: ad, metin, fiyat, ülke, süre, aile; farkta çıkış 1
    python3 -I uygulama/arac/appstore_urunleri.py --inceleme G.png   # her ürüne inceleme görüntüsü (satış ekranı)

Var olan ürün yeniden açılmaz, fiyatı olan ürünün fiyatına dokunulmaz; değişen ad ve açıklama mağazada güncellenir. Ürün kimliği bir kez açılınca silinse de
yeniden kullanılamaz. İlk ürünler uygulamanın ilk sürümüyle birlikte incelemeye gönderilir (app-store-release §2).
"""

import argparse
import base64
import hashlib
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal

BURA = os.path.dirname(os.path.abspath(__file__))
ASC = (os.path.expanduser('~/.appstore/AuthKey_9932Q55QM3.p8'), '9932Q55QM3', 'f3630354-3c05-4637-86d3-6d8e8e6b8ff9')
# Dil → App Store yerel kodları: tek kaynak arac/magaza_dilleri.json (mağaza sayfasıyla aynı küme).
with open(os.path.join(BURA, 'magaza_dilleri.json'), encoding='utf-8') as _f:
    APPLE_DIL = {}
    for _yerel, _dil in json.load(_f)['apple'].items():
        APPLE_DIL.setdefault(_dil, []).append(_yerel)
SURE = {'P1W': 'ONE_WEEK', 'P1M': 'ONE_MONTH', 'P1Y': 'ONE_YEAR'}
REDDEDILEN = []
AILE = False  # tanim() urunler.json 'aile' ile yazar
IAP_TUR = {'kalici': 'NON_CONSUMABLE', 'yenilenmeyen': 'NON_RENEWING_SUBSCRIPTION'}


PAKET = 'com.burakkagancan.umi'
TUR = {'abonelik': 'abonelik', 'tek_sefer': 'kalici'}


def tanim():
    """urunler.json biçimi (kimlik, tur abonelik|tek_sefer, fiyat_usd, ad, aciklama) → betiğin biçimi (id, tur, usd, metin).
    ad/aciklama İngilizcedir (StoreKit dosyası da onu okur); öteki diller üstteki "metinler" içinde."""
    global AILE
    with open(os.path.join(BURA, 'urunler.json'), encoding='utf-8') as f:
        k = json.load(f)
    AILE = bool(k.get('aile', False))
    urunler = [{'id': u['kimlik'], 'tur': TUR.get(u['tur'], u['tur']), 'usd': u['fiyat_usd'],
                **{x: u[x] for x in ('sure', 'seviye') if x in u},
                'metin': {'en': {'ad': u['ad'], 'aciklama': u['aciklama']}, **k['metinler'][u['kimlik']]}} for u in k['urunler']]
    return {'paket': PAKET, 'grup': k['grup'], 'aile': AILE, 'urunler': urunler}


def kuru(t):
    hata = []
    for u in t['urunler']:
        if u['tur'] not in ('abonelik', *IAP_TUR):
            hata.append(f"{u['id']}: tür {u['tur']}")
        if u['tur'] == 'abonelik' and u.get('sure') not in SURE:
            hata.append(f"{u['id']}: süre {u.get('sure')}")
        if u['tur'] == 'abonelik' and not isinstance(u.get('seviye'), int):
            hata.append(f"{u['id']}: grup sırası (seviye) yok")
        if not u['id'].startswith('umi_'):
            hata.append(f"{u['id']}: umi_ ile başlamıyor")
        Decimal(u['usd'])
        eksik = sorted(set(APPLE_DIL) - set(u['metin']))
        if eksik:
            hata.append(f"{u['id']}: metni olmayan dil {eksik}")
        for d, m in u['metin'].items():
            if d not in APPLE_DIL:
                hata.append(f"{u['id']}: bilinmeyen dil {d}")
            if not 2 <= len(m['ad']) <= 30:
                hata.append(f"{u['id']} {d}: ad {len(m['ad'])} karakter (2-30)")
            if not 1 <= len(m['aciklama']) <= 45:
                hata.append(f"{u['id']} {d}: açıklama {len(m['aciklama'])} karakter (≤45)")
    return hata


def b64(x):
    return base64.urlsafe_b64encode(x).rstrip(b'=')


def der_raw(der):
    i, raw = 2 + (der[1] & 0x7f if der[1] & 0x80 else 0), b''
    for _ in range(2):
        n = der[i + 1]
        raw += der[i + 2:i + 2 + n].lstrip(b'\0').rjust(32, b'\0')
        i += 2 + n
    return raw


def ref(t, i):
    return {'type': t, 'id': i}


class Apple:
    API = 'https://api.appstoreconnect.apple.com'

    def __init__(self, paket):
        self.paket, self.tok, self.zaman = paket, None, 0

    def call(self, method, path, body=None, **q):
        if time.time() - self.zaman > 900:
            now = int(time.time())
            h = b64(json.dumps({'alg': 'ES256', 'kid': ASC[1], 'typ': 'JWT'}).encode())
            c = b64(json.dumps({'iss': ASC[2], 'iat': now, 'exp': now + 1200, 'aud': 'appstoreconnect-v1'}).encode())
            der = subprocess.run(['openssl', 'dgst', '-sha256', '-sign', ASC[0]], input=h + b'.' + c,
                                 capture_output=True, check=True).stdout
            self.tok, self.zaman = (h + b'.' + c + b'.' + b64(der_raw(der))).decode(), time.time()
        url = (path if path.startswith('http') else self.API + path) + ('?' + urllib.parse.urlencode(q) if q else '')
        req = urllib.request.Request(url, data=None if body is None else json.dumps(body).encode(), method=method,
                                     headers={'Authorization': f'Bearer {self.tok}', 'Content-Type': 'application/json'})
        for deneme in range(3):
            try:
                with urllib.request.urlopen(req, timeout=60) as r:
                    veri = r.read()
                    return r.status, (json.loads(veri) if veri else {})
            except urllib.error.HTTPError as e:
                veri = e.read()
                if (e.code >= 500 or e.code == 429) and deneme < 2:
                    time.sleep(5 + 15 * deneme)
                    continue
                try:
                    return e.code, json.loads(veri)
                except ValueError:
                    return e.code, {'ham': veri.decode(errors='replace')[:400]}
            except urllib.error.URLError:   # bağlantı kurulamadı: istek gitmedi, yinelemek güvenli (29.12.2026'da görüldü)
                if deneme == 2:
                    raise
                time.sleep(5 + 15 * deneme)

    def ok(self, method, path, body=None, **q):
        s, out = self.call(method, path, body, **q)
        if s >= 300:
            sys.exit(f'{method} {path}: {s} {json.dumps(out, ensure_ascii=False)[:600]}')
        return out

    def varsa(self, path):
        """Kaynak varsa verisi, yoksa None. "Yok" yalnız 404 ya da 200 ile boş veridir: 429, 5xx ya da 401 "yok" sayılırsa
        var olan fiyat takvimi ABD tabanlı yenisiyle değişir, ülke kademesi fiyatları gider (29.12.2026)."""
        s, out = self.call('GET', path)
        if s == 404:
            return None
        if s != 200:
            sys.exit(f'GET {path}: {s} {json.dumps(out, ensure_ascii=False)[:600]}')
        return out.get('data') or None

    def hepsi(self, path, **q):
        out, sayfa = [], self.ok('GET', path, limit=200, **q)
        while True:
            out += sayfa['data']
            n = sayfa.get('links', {}).get('next')
            if not n:
                return out
            sayfa = self.ok('GET', n)

    def yarat(self, tur, attr=None, **rel):
        d = {'type': tur, 'relationships': {k: {'data': v} for k, v in rel.items()}}
        if attr:
            d['attributes'] = attr
        return self.ok('POST', f'/v1/{tur}', {'data': d})['data']

    def uygulama(self):
        bul = self.ok('GET', '/v1/apps', **{'filter[bundleId]': self.paket})['data']
        if not bul:
            sys.exit(f"App Store Connect'te {self.paket} yok")
        return bul[0]['id']


def metinler(u):
    return {loc: m for d, m in u['metin'].items() for loc in APPLE_DIL[d]}


def yerel(a, tur, ust, yol, u):
    var = {l['attributes']['locale']: l for l in a.hepsi(yol)}
    n = 0
    for loc, m in metinler(u).items():
        oz, eski = {'name': m['ad'], 'description': m['aciklama']}, var.get(loc)
        if eski and all(eski['attributes'].get(k) == v for k, v in oz.items()):
            continue
        if eski:   # metin depoda değişti: mağazadaki de değişir (eskiden atlanıyordu, yalnız --denetim gösteriyordu)
            s, out = a.call('PATCH', f"/v1/{tur}/{eski['id']}", {'data': {'type': tur, 'id': eski['id'], 'attributes': oz}})
        else:
            s, out = a.call('POST', f'/v1/{tur}', {'data': {
                'type': tur, 'attributes': {'locale': loc, **oz},
                'relationships': {k: {'data': v} for k, v in ust.items()}}})
        if s >= 300:
            REDDEDILEN.append(f"{u['id']} {loc}: {s} {json.dumps(out, ensure_ascii=False)[:300]}")
        else:
            n += 1
    return n


def abonelik(a, gid, ulkeler, u):
    pid = u['id']
    bul = a.hepsi(f'/v1/subscriptionGroups/{gid}/subscriptions', **{'filter[productId]': pid})
    sid = bul[0]['id'] if bul else a.yarat('subscriptions', {
        'name': pid, 'productId': pid, 'groupLevel': u['seviye'], 'subscriptionPeriod': SURE[u['sure']],
        'familySharable': AILE}, group=ref('subscriptionGroups', gid))['id']
    n = yerel(a, 'subscriptionLocalizations', {'subscription': ref('subscriptions', sid)},
              f'/v1/subscriptions/{sid}/subscriptionLocalizations', u)
    # Fiyattan önce satış ülkeleri (yoksa her ülke UNSUPPORTED_TERRITORY; Intona 29.10.2026).
    # Boş ülke listesi "yok" değildir: satıştan bilerek kaldırılmış olabilir; --denetim farkı gösterir.
    if not a.varsa(f'/v1/subscriptions/{sid}/subscriptionAvailability'):
        a.yarat('subscriptionAvailabilities', {'availableInNewTerritories': True},
                subscription=ref('subscriptions', sid),
                availableTerritories=[ref('territories', t) for t in sorted(ulkeler)])
    fiyatli = {p['relationships']['territory']['data']['id']
               for p in a.hepsi(f'/v1/subscriptions/{sid}/prices', include='territory')}
    usa = a.hepsi(f'/v1/subscriptions/{sid}/pricePoints', **{'filter[territory]': 'USA'})
    taban = next((p['id'] for p in usa if Decimal(p['attributes']['customerPrice']) == Decimal(u['usd'])), None)
    if not taban:
        sys.exit(f'{pid}: tam {u["usd"]} USD fiyat noktası yok')
    noktalar = {'USA': taban}
    for p in a.hepsi(f'/v1/subscriptionPricePoints/{taban}/equalizations', include='territory'):
        noktalar[p['relationships']['territory']['data']['id']] = p['id']
    def yaz(is_):
        u3, p = is_
        return u3, a.call('POST', '/v1/subscriptionPrices', {'data': {
            'type': 'subscriptionPrices', 'attributes': {'preserveCurrentPrice': False},
            'relationships': {'subscription': {'data': ref('subscriptions', sid)},
                              'territory': {'data': ref('territories', u3)},
                              'subscriptionPricePoint': {'data': ref('subscriptionPricePoints', p)}}}})
    isler = [(x, p) for x, p in sorted(noktalar.items()) if x not in fiyatli and x in ulkeler]
    atlanan = set()
    with ThreadPoolExecutor(4) as havuz:
        for u3, (s, out) in havuz.map(yaz, isler):
            if s == 409 and 'UNSUPPORTED_TERRITORY' in json.dumps(out):
                atlanan.add(u3)
            elif s >= 300:
                REDDEDILEN.append(f'{pid} fiyat {u3}: {s} {json.dumps(out)[:300]}')
            else:
                fiyatli.add(u3)
    print(f'{pid}: {"vardı" if bul else "açıldı"}, {n} yazılan yerelleştirme, {len(fiyatli)} ülke fiyatlı'
          + (f', satılmayan {len(atlanan)}' if atlanan else ''))


def iap(a, app, ulkeler, u):
    pid = u['id']
    bul = a.hepsi(f'/v1/apps/{app}/inAppPurchasesV2', **{'filter[productId]': pid})
    iid = bul[0]['id'] if bul else a.ok('POST', '/v2/inAppPurchases', {'data': {
        'type': 'inAppPurchases',
        'attributes': {'name': pid, 'productId': pid, 'inAppPurchaseType': IAP_TUR[u['tur']], 'familySharable': AILE},
        'relationships': {'app': {'data': ref('apps', app)}}}})['data']['id']
    n = yerel(a, 'inAppPurchaseLocalizations', {'inAppPurchaseV2': ref('inAppPurchases', iid)},
              f'/v2/inAppPurchases/{iid}/inAppPurchaseLocalizations', u)
    if not a.varsa(f'/v2/inAppPurchases/{iid}/iapPriceSchedule'):
        usa = a.hepsi(f'/v2/inAppPurchases/{iid}/pricePoints', **{'filter[territory]': 'USA'})
        taban = next((p['id'] for p in usa if Decimal(p['attributes']['customerPrice']) == Decimal(u['usd'])), None)
        if not taban:
            sys.exit(f'{pid}: tam {u["usd"]} USD fiyat noktası yok')
        a.ok('POST', '/v1/inAppPurchasePriceSchedules', {
            'data': {'type': 'inAppPurchasePriceSchedules', 'relationships': {
                'inAppPurchase': {'data': ref('inAppPurchases', iid)},
                'baseTerritory': {'data': ref('territories', 'USA')},
                'manualPrices': {'data': [ref('inAppPurchasePrices', '${p0}')]}}},
            'included': [{'type': 'inAppPurchasePrices', 'id': '${p0}', 'attributes': {'startDate': None},
                          'relationships': {'inAppPurchaseV2': {'data': ref('inAppPurchases', iid)},
                                            'inAppPurchasePricePoint': {'data': ref('inAppPurchasePricePoints', taban)}}}]})
    if not a.varsa(f'/v2/inAppPurchases/{iid}/inAppPurchaseAvailability'):
        a.yarat('inAppPurchaseAvailabilities', {'availableInNewTerritories': True},
                inAppPurchase=ref('inAppPurchases', iid),
                availableTerritories=[ref('territories', t) for t in sorted(ulkeler)])
    print(f'{pid}: {"vardı" if bul else "açıldı"}, {n} yazılan yerelleştirme, fiyat taban USA {u["usd"]}')


def apple(t):
    a = Apple(t['paket'])
    app = a.uygulama()
    ulkeler = {x['id'] for x in a.hepsi('/v1/territories')}
    abone = [u for u in t['urunler'] if u['tur'] == 'abonelik']
    if abone:
        grup = t['grup']
        gid = next((g['id'] for g in a.hepsi(f'/v1/apps/{app}/subscriptionGroups')
                    if g['attributes']['referenceName'] == grup), None)
        if not gid:
            gid = a.yarat('subscriptionGroups', {'referenceName': grup}, app=ref('apps', app))['id']
            print(f'abonelik grubu "{grup}" açıldı')
        var = {l['attributes']['locale'] for l in a.hepsi(f'/v1/subscriptionGroups/{gid}/subscriptionGroupLocalizations')}
        for loc in metinler(abone[0]):
            if loc in var:
                continue
            s, out = a.call('POST', '/v1/subscriptionGroupLocalizations', {'data': {
                'type': 'subscriptionGroupLocalizations', 'attributes': {'locale': loc, 'name': grup},
                'relationships': {'subscriptionGroup': {'data': ref('subscriptionGroups', gid)}}}})
            if s >= 300:
                REDDEDILEN.append(f'grup {loc}: {s} {json.dumps(out, ensure_ascii=False)[:300]}')
    for u in t['urunler']:
        abonelik(a, gid, ulkeler, u) if u['tur'] == 'abonelik' else iap(a, app, ulkeler, u)
    if REDDEDILEN:
        sys.exit('REDDEDİLEN:\n' + '\n'.join(REDDEDILEN))


def hedefler(a):
    app = a.uygulama()
    out = [('inAppPurchaseAppStoreReviewScreenshots', 'inAppPurchaseV2', 'inAppPurchases', x['id'],
            x['attributes']['productId'], f"/v2/inAppPurchases/{x['id']}/appStoreReviewScreenshot", x['attributes']['state'])
           for x in a.hepsi(f'/v1/apps/{app}/inAppPurchasesV2')]
    for g in a.hepsi(f'/v1/apps/{app}/subscriptionGroups'):
        for x in a.hepsi(f"/v1/subscriptionGroups/{g['id']}/subscriptions"):
            out.append(('subscriptionAppStoreReviewScreenshots', 'subscription', 'subscriptions', x['id'],
                        x['attributes']['productId'], f"/v1/subscriptions/{x['id']}/appStoreReviewScreenshot",
                        x['attributes']['state']))
    return out


def inceleme(t, yol):
    a = Apple(t['paket'])
    veri = open(yol, 'rb').read()
    for tur, iliski, ust, oid, pid, mevcut, _ in hedefler(a):
        s, out = a.call('GET', mevcut)
        if s < 300 and out.get('data'):
            eski = out['data']['attributes'].get('sourceFileChecksum')
            if eski == hashlib.md5(veri).hexdigest():
                print(f'{pid}: görüntü aynı')
                continue
            # Apple ürün başına tek görüntü tutar, eskisi önce silinir. Yarıda kalırsa komut yeniden koşulur: olmayan ya da
            # özeti yazılmamış görüntü yeniden yüklenir; --denetim eksik görüntüyü gösterir.
            a.ok('DELETE', f"/v1/{tur}/{out['data']['id']}")
        d = a.ok('POST', f'/v1/{tur}', {'data': {'type': tur,
                 'attributes': {'fileName': os.path.basename(yol), 'fileSize': len(veri)},
                 'relationships': {iliski: {'data': ref(ust, oid)}}}})['data']
        for op in d['attributes']['uploadOperations']:
            r = urllib.request.Request(op['url'], data=veri[op['offset']:op['offset'] + op['length']], method=op['method'],
                                       headers={h['name']: h['value'] for h in op['requestHeaders']})
            urllib.request.urlopen(r, timeout=120).read()
        a.ok('PATCH', f"/v1/{tur}/{d['id']}", {'data': {'type': tur, 'id': d['id'], 'attributes': {
            'uploaded': True, 'sourceFileChecksum': hashlib.md5(veri).hexdigest()}}})
        print(f'{pid}: inceleme görüntüsü yüklendi')


# Ülke kademeleri bütün uygulamalarda ortak: A %100, B %75, C %50, D %30. Pay, yazımdan sonraki kur oynamasıdır.
BOLGE = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'bolge_fiyat.py')


def denetim(t):
    kademe = subprocess.Popen([sys.executable, '-I', BOLGE, '--denetim', '--pay', '25', t['paket']], stdout=subprocess.PIPE,
                              stderr=subprocess.STDOUT, text=True)
    a = Apple(t['paket'])
    app = a.uygulama()
    fark = []

    def esit(ad, okunan, beklenen):
        if okunan != beklenen:
            fark.append(f'{ad}: okunan {okunan}, beklenen {beklenen}')

    ulke = len(a.hepsi('/v1/territories'))
    gruplar = [g for g in a.hepsi(f'/v1/apps/{app}/subscriptionGroups') if g['attributes']['referenceName'] == t['grup']]
    esit('abonelik grubu sayısı', len(gruplar), 1)
    abone = {x['attributes']['productId']: x for g in gruplar for x in a.hepsi(f"/v1/subscriptionGroups/{g['id']}/subscriptions")}
    kalici = {x['attributes']['productId']: x for x in a.hepsi(f'/v1/apps/{app}/inAppPurchasesV2')}
    esit('mağazadaki ürünler', sorted([*abone, *kalici]), sorted(u['id'] for u in t['urunler']))
    for g in gruplar:
        yer = {l['attributes']['locale']: l['attributes']['name']
               for l in a.hepsi(f"/v1/subscriptionGroups/{g['id']}/subscriptionGroupLocalizations")}
        esit('grup adları', yer, {loc: t['grup'] for loc in metinler(t['urunler'][0])})
    for u in t['urunler']:
        pid, ab = u['id'], u['tur'] == 'abonelik'
        x = (abone if ab else kalici).get(pid)
        if not x:
            fark.append(f'{pid}: YOK')
            continue
        oz, i = x['attributes'], x['id']
        esit(f'{pid} aile', oz['familySharable'], AILE)
        if ab:
            esit(f'{pid} süre', oz['subscriptionPeriod'], SURE[u['sure']])
            esit(f'{pid} grup sırası', oz['groupLevel'], u['seviye'])
            yol, uy = f'/v1/subscriptions/{i}/subscriptionLocalizations', f'/v1/subscriptions/{i}/subscriptionAvailability'
            uyy, nk = 'subscriptionAvailabilities', 'subscriptionPricePoints'
            fiyat = a.ok('GET', f'/v1/subscriptions/{i}/prices',
                         **{'filter[territory]': 'USA', 'include': 'subscriptionPricePoint'})
            n = len({p['relationships']['territory']['data']['id']
                     for p in a.hepsi(f'/v1/subscriptions/{i}/prices', include='territory')})
            esit(f'{pid} fiyatlı ülke', n, ulke)
        else:
            esit(f'{pid} tür', oz['inAppPurchaseType'], IAP_TUR[u['tur']])
            yol, uy = f'/v2/inAppPurchases/{i}/inAppPurchaseLocalizations', f'/v2/inAppPurchases/{i}/inAppPurchaseAvailability'
            uyy, nk = 'inAppPurchaseAvailabilities', 'inAppPurchasePricePoints'
            ps = a.ok('GET', f'/v2/inAppPurchases/{i}/iapPriceSchedule')['data']['id']
            fiyat = a.ok('GET', f'/v1/inAppPurchasePriceSchedules/{ps}/manualPrices',
                         **{'filter[territory]': 'USA', 'include': 'inAppPurchasePricePoint'})
            n = sum(len(a.hepsi(f'/v1/inAppPurchasePriceSchedules/{ps}/{x}')) for x in ('automaticPrices', 'manualPrices'))
            esit(f'{pid} fiyatlı ülke', n, ulke)
        usd = [str(Decimal(p['attributes']['customerPrice'])) for p in fiyat.get('included', []) if p['type'] == nk]
        esit(f'{pid} ABD fiyatı', usd, [u['usd']])
        yer = {l['attributes']['locale']: (l['attributes']['name'], l['attributes']['description']) for l in a.hepsi(yol)}
        esit(f'{pid} metinler', yer, {loc: (m['ad'], m['aciklama']) for loc, m in metinler(u).items()})
        kok = f'/v1/subscriptions/{i}' if ab else f'/v2/inAppPurchases/{i}'
        g = (a.call('GET', f'{kok}/appStoreReviewScreenshot')[1].get('data') or {}).get('attributes', {})
        esit(f'{pid} inceleme görüntüsü', (g.get('assetDeliveryState') or {}).get('state'), 'COMPLETE')
        if oz['state'] == 'MISSING_METADATA':
            fark.append(f'{pid}: durum MISSING_METADATA')
        uid = a.ok('GET', uy)['data']['id']
        acik = len(a.hepsi(f'/v1/{uyy}/{uid}/availableTerritories'))
        esit(f'{pid} satış ülkesi', acik, ulke)
        print(f"{pid}: {oz['state']}, ABD {usd} USD, {len(yer)} dil, {acik} ülke, {n} fiyatlı ülke")
    cikti = kademe.communicate(timeout=150)[0]
    print(cikti, end='')
    esit('ülke kademesi denetimi', kademe.returncode, 0)
    for f in fark:
        print('FARK', f)
    return len(fark)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--kuru', action='store_true')
    ap.add_argument('--apple', action='store_true')
    ap.add_argument('--denetim', action='store_true')
    ap.add_argument('--inceleme')
    o = ap.parse_args()
    t = tanim()
    hata = kuru(t)
    if hata:
        sys.exit('\n'.join(hata))
    if o.kuru:
        print(f"kuru: {len(t['urunler'])} ürün, sınırlar tamam")
    if o.apple:
        apple(t)
    if o.inceleme:
        inceleme(t, o.inceleme)
    if o.denetim:
        sys.exit(1 if denetim(t) else 0)


if __name__ == '__main__':
    main()
