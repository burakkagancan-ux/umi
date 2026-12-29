#!/usr/bin/env python3
"""App Store ürünlerine ülke kademesi fiyatı: planlar, yazar, geri okuyup denetler (25.12.2026, bütün uygulamalar için ortak).

Neden: Apple'ın eşitlemesi yalnız kuru ve vergiyi çevirir, alım gücünü değil (14,99 USD → Türkiye 999,99 TL).
Kademe: tabandaki ABD fiyatı MAĞAZADAN okunur; ülke A %100, B %75, C %50, D %30 (listede olmayan her ülke D).
Oranlar ve ülke listesi okundu: tuner/docs/MAGAZA_KONTROL.md §3a (Intona, kullanıcı onaylı). Yerel fiyat = kademenin USD
tutarının Apple eşdeğeri. ABD ve A ülkelerinin fiyatına dokunulmaz.

    python3 -I bolge_fiyat.py --kuru    PAKET…              # yazmaz: ürün × örnek ülke, bugünkü → yeni
    python3 -I bolge_fiyat.py --denetim PAKET… [--pay 25]   # yazmaz: her ülke kademesinde mi; fark varsa çıkış 1
    python3 -I bolge_fiyat.py --yaz     PAKET [--ulke TUR]  # yalnız YAZILABILIR'deki paket; sonra --denetim koşulur

Onaylı abonelikte Apple hemen geçerli fiyatı reddeder (409 "Initial price cannot be created again", 25.12.2026): fiyat
bugünden --gun gün sonrasına (varsayılan 2, seçildi) tarihlenir. O gün gelene dek denetim --ileri ile koşulur: planlı fiyat sayılır.
--pay N: kurdan doğan %N'e kadar sapma fark sayılmaz (ileri tarihli denetim için; yazımın hemen ardından kullanılmaz).
Bir uygulamaya yazmadan önce kullanıcı onayı alınır, sonra paket tarih ve onayla YAZILABILIR'e eklenir. Yayında abonesi olan
abonelikte fiyat değişikliği var olan aboneleri etkileyebilir: betik yayında olan aboneliğe --yayinda-abonelik olmadan yazmaz.
Sınaması: bolge_fiyat_test.py (ağsız).
"""
import argparse
import base64
import datetime
import json
import os
import subprocess
import sys
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from decimal import Decimal as D

ASC = (os.path.expanduser('~/.appstore/AuthKey_9932Q55QM3.p8'), '9932Q55QM3', 'f3630354-3c05-4637-86d3-6d8e8e6b8ff9')
ORAN = {'A': D('1'), 'B': D('0.75'), 'C': D('0.50'), 'D': D('0.30')}
# Intona listesindeki LI (Liechtenstein) App Store'da ayrı ülke değil (okundu: /v1/territories, 25.12.2026).
ULKE = {
    'A': 'USA CAN GBR IRL DEU AUT CHE LUX FRA BEL NLD DNK SWE NOR FIN ISL AUS NZL JPN SGP HKG ARE QAT KWT BHR SAU',
    'B': 'KOR TWN ESP ITA PRT GRC CYP MLT SVN EST LVA LTU CZE SVK POL HRV ISR OMN MAC',
    'C': 'TUR BRA MEX ARG CHL COL PER URY CRI PAN DOM CHN RUS KAZ MYS THA ZAF HUN ROU BGR SRB BIH MNE MKD ALB',
}
KADEME = {u: k for k, us in ULKE.items() for u in us.split()}
# Kendi kademesi olan uygulamalar: fiyatlarının sahibi kendi betikleri, buradan yazılmaz. --denetim onları yalnız okur:
# düşük kademe örnek ülkeleri (KENDI_ORNEK) Apple eşdeğerinin %80'inden ucuz mu (28.12.2026; eşik seçildi, kademeleri %30-35).
KENDI = {'com.burakkagancan.intona': 'tuner/tool/appstore_products.py', 'com.burakkagancan.shadowcast': 'arac/magaza_urunleri.py',
         'com.burakkagancan.soclose': 'arac/magaza_urunleri.py', 'com.burakkagancan.onecade': 'arac/magaza_urunleri.py'}
YAZILABILIR = {f'com.burakkagancan.{x}': 'kullanıcı onayı 25.12.2026' for x in (
    'nesimquran', 'brisabible', 'atlap', 'systolo', 'pagemill', 'noisewise', 'oakhollow', 'breathsail', 'nuttyslide', 'skeinkeep')}
# "Bütün uygulamalarda fiyatlar bölgesel olacak": ürünleri açılınca yazılır.
YAZILABILIR.update({f'com.burakkagancan.{x}': 'kullanıcı kararı 28.12.2026' for x in ('umi', 'hexmarbletrack', 'pickytray')})
YAYINDA = ('APPROVED', 'DEVELOPER_REMOVED_FROM_SALE', 'REMOVED_FROM_SALE')
KENDI_ORNEK = 'IND IDN PAK EGY'.split()
ORNEK = 'USA DEU POL TUR BRA IND IDN EGY PAK'.split()


def kademe(u):
    return KADEME.get(u, 'D')


def usd(taban, k):
    """Kademenin USD fiyatı. ≥10: x.99 (ortada kalırsa yukarı); 1–10: x.49/x.99 (ortada aşağı); <1: x9 sent (ortada aşağı).
    Intona §3a tablosunun bütün değerlerini üretir (testte)."""
    taban = D(taban)
    if k == 'A':
        return taban
    h = (taban + D('0.01')) * ORAN[k] - D('0.01')
    adim, yukari = (D('1'), True) if h >= 10 else (D('0.5'), False) if h >= 1 else (D('0.1'), False)
    alt = (h + D('0.01')) // adim * adim - D('0.01')
    ust = alt + adim
    if h - alt == ust - h:
        s = ust if yukari else alt
    else:
        s = alt if h - alt < ust - h else ust
    return s.quantize(D('0.01'))


def ref(t, i):
    return {'type': t, 'id': i}


class Apple:
    API = 'https://api.appstoreconnect.apple.com'

    def __init__(self):
        self.tok, self.zaman, self.kilit = None, 0, threading.Lock()

    def jeton(self):
        with self.kilit:
            if time.time() - self.zaman > 900:
                b64 = lambda x: base64.urlsafe_b64encode(x).rstrip(b'=')
                now = int(time.time())
                g = b64(json.dumps({'alg': 'ES256', 'kid': ASC[1], 'typ': 'JWT'}).encode()) + b'.' + b64(json.dumps(
                    {'iss': ASC[2], 'iat': now, 'exp': now + 1200, 'aud': 'appstoreconnect-v1'}).encode())
                der = subprocess.run(['openssl', 'dgst', '-sha256', '-sign', ASC[0]], input=g, capture_output=True, check=True).stdout
                i, raw = 2 + (der[1] & 0x7f if der[1] & 0x80 else 0), b''
                for _ in range(2):
                    n = der[i + 1]
                    raw += der[i + 2:i + 2 + n].lstrip(b'\0').rjust(32, b'\0')
                    i += 2 + n
                self.tok, self.zaman = (g + b'.' + b64(raw)).decode(), time.time()
            return self.tok

    def call(self, method, path, body=None, **q):
        url = (path if path.startswith('http') else self.API + path) + ('?' + urllib.parse.urlencode(q) if q else '')
        deneme = sinir = 0
        while True:
            req = urllib.request.Request(url, data=None if body is None else json.dumps(body).encode(), method=method,
                                         headers={'Authorization': f'Bearer {self.jeton()}', 'Content-Type': 'application/json'})
            try:
                with urllib.request.urlopen(req, timeout=40) as r:
                    v = r.read()
                    return r.status, (json.loads(v) if v else {})
            except urllib.error.HTTPError as e:
                v = e.read()
                if e.code == 429 and sinir < 12:  # hız sınırı: pencere açılana dek bekle (en çok 4 dk)
                    sinir += 1
                    time.sleep(20)
                    continue
                if e.code >= 500 and deneme < 2:
                    deneme += 1
                    time.sleep(10 * deneme - 7)
                    continue
                try:
                    return e.code, json.loads(v)
                except ValueError:
                    return e.code, {'ham': v.decode(errors='replace')[:300]}
            except (urllib.error.URLError, ConnectionError, TimeoutError):
                if deneme == 2:
                    raise
                deneme += 1
                time.sleep(10 * deneme - 7)

    def ok(self, method, path, body=None, **q):
        s, out = self.call(method, path, body, **q)
        if s >= 300:
            raise SystemExit(f'{method} {path}: {s} {json.dumps(out, ensure_ascii=False)[:500]}')
        return out

    def sayfalar(self, path, **q):
        p = self.ok('GET', path, limit=200, **q)
        while True:
            yield p
            n = p.get('links', {}).get('next')
            if not n:
                return
            p = self.ok('GET', n)

    def hepsi(self, path, **q):
        return [x for p in self.sayfalar(path, **q) for x in p['data']]


def urunler(a, paket):
    bul = a.ok('GET', '/v1/apps', **{'filter[bundleId]': paket})['data']
    if len(bul) != 1:
        raise SystemExit(f'{paket}: App Store Connect\'te {len(bul)} uygulama')
    app = bul[0]['id']
    out = [{'paket': paket, 'id': x['id'], 'pid': x['attributes']['productId'], 'ab': False, 'durum': x['attributes']['state']}
           for x in a.hepsi(f'/v1/apps/{app}/inAppPurchasesV2')]
    for g in a.hepsi(f'/v1/apps/{app}/subscriptionGroups'):
        out += [{'paket': paket, 'id': x['id'], 'pid': x['attributes']['productId'], 'ab': True, 'durum': x['attributes']['state']}
                for x in a.hepsi(f"/v1/subscriptionGroups/{g['id']}/subscriptions")]
    return out


def gecerli(satirlar, bugun):
    """[(ülke, fiyat, nokta, başlangıç, bitiş)] → ({ülke: (fiyat, nokta)}, [ileri tarihliler])."""
    out, ileri = {}, []
    for u, f, n, bas, bit in satirlar:
        if bas and bas > bugun:
            ileri.append((u, f, bas))
        elif not (bit and bit <= bugun) and (u not in out or (bas or '') >= out[u][2]):
            out[u] = (f, n, bas or '')
    return {u: v[:2] for u, v in out.items()}, ileri


def fiyatlar(a, u):
    nt, rel = ('subscriptionPricePoints', 'subscriptionPricePoint') if u['ab'] else ('inAppPurchasePricePoints', 'inAppPurchasePricePoint')
    if u['ab']:
        yollar = [f"/v1/subscriptions/{u['id']}/prices"]
    else:
        ps = a.ok('GET', f"/v2/inAppPurchases/{u['id']}/iapPriceSchedule")['data']['id']
        yollar = [f'/v1/inAppPurchasePriceSchedules/{ps}/{x}' for x in ('automaticPrices', 'manualPrices')]
    sat = []
    with ThreadPoolExecutor(2) as h:
        okunan = list(h.map(lambda yol: list(a.sayfalar(yol, include=f'{rel},territory')), yollar))
    for sayfa in okunan:
        for p in sayfa:
            f = {z['id']: z['attributes']['customerPrice'] for z in p.get('included', []) if z['type'] == nt}
            for d in p['data']:
                r, o = d['relationships'], d['attributes']
                n = r[rel]['data']['id']
                sat.append((r['territory']['data']['id'], D(f[n]), n, o.get('startDate'), o.get('endDate')))
    return gecerli(sat, datetime.date.today().isoformat())


def hedef(a, u, simdi):
    """{ülke: (kademe, yerel fiyat, fiyat noktası)}; ABD tabanı mağazadaki bugünkü fiyattır."""
    taban, kok = simdi['USA'][0], '/v1/subscriptionPricePoints' if u['ab'] else '/v1/inAppPurchasePricePoints'
    liste = f"/v1/subscriptions/{u['id']}/pricePoints" if u['ab'] else f"/v2/inAppPurchases/{u['id']}/pricePoints"
    usa = {D(p['attributes']['customerPrice']): p['id'] for p in a.hepsi(liste, **{'filter[territory]': 'USA'})}
    out, tutar = {'USA': ('A', taban, simdi['USA'][1])}, {}
    for k in ORAN:
        t = tutar[k] = usd(taban, k)
        if t not in usa:
            raise SystemExit(f"{u['pid']}: {t} USD fiyat noktası yok")
    with ThreadPoolExecutor(4) as h:
        es = dict(zip(ORAN, h.map(lambda k: a.hepsi(f'{kok}/{usa[tutar[k]]}/equalizations', include='territory'), ORAN)))
    for k in ORAN:
        for p in es[k]:
            x = p['relationships']['territory']['data']['id']
            if kademe(x) == k and x != 'USA':
                out[x] = (k, D(p['attributes']['customerPrice']), p['id'])
    return out, tutar


def durum(a, u):
    u['simdi'], u['ileri'] = fiyatlar(a, u)
    if 'USA' not in u['simdi']:
        raise SystemExit(f"{u['pid']}: ABD fiyatı yok")
    u['hedef'], u['tutar'] = hedef(a, u, u['simdi'])
    return u


def kademesiz(taban, simdi, esit):
    """Kendi kademesi olan uygulamada fiyatı Apple eşdeğerinde kalmış örnek ülkeler. 0,99 altı taban düşürülemez: sorulmaz."""
    if taban < D('0.99'):
        return []
    return [(x, simdi.get(x, (None,))[0], esit.get(x)) for x in KENDI_ORNEK
            if x not in simdi or x not in esit or simdi[x][0] > esit[x] * D('0.8')]


def kendi_denetim(a, u):
    simdi, ileri = fiyatlar(a, u)
    simdi = planli(simdi, ileri)
    if not simdi.get('USA', (None, None))[1]:
        raise SystemExit(f"{u['pid']}: ABD fiyat noktası okunamadı")
    kok = '/v1/subscriptionPricePoints' if u['ab'] else '/v1/inAppPurchasePricePoints'
    esit = {p['relationships']['territory']['data']['id']: D(p['attributes']['customerPrice'])
            for p in a.hepsi(f"{kok}/{simdi['USA'][1]}/equalizations", include='territory')}
    return u, simdi['USA'][0], kademesiz(simdi['USA'][0], simdi, esit)


def planli(simdi, ileri):
    """İleri tarihliler yürürlüğe girince geçerli olacak fiyatlar (aynı ülkede en geç tarihli)."""
    return {**simdi, **{x: (f, None) for x, f, _ in sorted(ileri, key=lambda i: i[2])}}


def farklar(simdi, hdf, ulkeler, pay=D(0)):
    """A ülkeleri Apple eşdeğerinde ya da ayrıca verilmiş fiyatta kalabilir ama denetimde o da görünür."""
    f = []
    for x in sorted(ulkeler):
        if x not in hdf:
            f.append((x, simdi.get(x, (None,))[0], None))
        elif x not in simdi or abs(simdi[x][0] - hdf[x][1]) * 100 > pay * hdf[x][1]:
            f.append((x, simdi.get(x, (None,))[0], hdf[x][1]))
    return f


def yaz(a, u, ulkeler, yalniz=None, gun=2):
    plan = planli({}, u.get('ileri', []))
    baska = [x for x in plan if x not in u['hedef'] or plan[x][0] != u['hedef'][x][1]]
    if baska or (plan and not u['ab']):
        sys.exit(f"{u['pid']}: ileri tarihli başka fiyat var {(baska or list(plan))[:5]}")
    bas = (datetime.date.today() + datetime.timedelta(days=gun)).isoformat() if u.get('durum') in YAYINDA else None
    is_ = [(x, u['hedef'][x]) for x in sorted(ulkeler) if x in u['hedef'] and u['hedef'][x][0] != 'A'
           and u['simdi'].get(x, (None,))[0] != u['hedef'][x][1] and x not in plan and (not yalniz or x == yalniz)]
    if not is_:
        return print(f"{u['pid']}: yazılacak fiyat yok")
    if u['ab']:
        def bir(i):
            return i[0], a.call('POST', '/v1/subscriptionPrices', {'data': {
                'type': 'subscriptionPrices', 'attributes': {'preserveCurrentPrice': False, **({'startDate': bas} if bas else {})}, 'relationships': {
                    'subscription': {'data': ref('subscriptions', u['id'])}, 'territory': {'data': ref('territories', i[0])},
                    'subscriptionPricePoint': {'data': ref('subscriptionPricePoints', i[1][2])}}}})
        with ThreadPoolExecutor(4) as h:
            ret = [(x, s, out) for x, (s, out) in h.map(bir, is_) if s >= 300]
        for x, s, out in ret:
            print(f"RET {u['pid']} {x}: {s} {json.dumps(out, ensure_ascii=False)[:300]}")
        print(f"{u['pid']}: {len(is_) - len(ret)} ülke yazıldı, {len(ret)} ret" + (f', başlangıç {bas}' if bas else ''))
        return
    if yalniz:
        return print(f"{u['pid']}: atlandı (tek seferlik üründe takvim bütün olarak yazılır, --ulke yalnız abonelikte)")
    # Takvim bütünüyle değişir: ABD tabanı + B/C/D elle; A ülkeleri otomatik (ABD eşdeğeri) kalır.
    elle = [u['simdi']['USA'][1]] + [u['hedef'][x][2] for x in sorted(ulkeler) if x in u['hedef'] and u['hedef'][x][0] != 'A']
    a.ok('POST', '/v1/inAppPurchasePriceSchedules', {
        'data': {'type': 'inAppPurchasePriceSchedules', 'relationships': {
            'inAppPurchase': {'data': ref('inAppPurchases', u['id'])}, 'baseTerritory': {'data': ref('territories', 'USA')},
            'manualPrices': {'data': [ref('inAppPurchasePrices', f'${{p{i}}}') for i in range(len(elle))]}}},
        'included': [{'type': 'inAppPurchasePrices', 'id': f'${{p{i}}}', 'attributes': {'startDate': None}, 'relationships': {
            'inAppPurchaseV2': {'data': ref('inAppPurchases', u['id'])},
            'inAppPurchasePricePoint': {'data': ref('inAppPurchasePricePoints', n)}}} for i, n in enumerate(elle)]})
    print(f"{u['pid']}: takvim yazıldı, {len(elle)} elle fiyat")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--kuru', action='store_true')
    ap.add_argument('--denetim', action='store_true')
    ap.add_argument('--yaz', action='store_true')
    ap.add_argument('--ulke')
    ap.add_argument('--pay', type=D, default=D(0))
    ap.add_argument('--json')
    ap.add_argument('--gun', type=int, default=2)
    ap.add_argument('--ileri', action='store_true')
    ap.add_argument('--yayinda-abonelik', action='store_true')
    ap.add_argument('paket', nargs='+')
    o = ap.parse_args()
    if o.kuru + o.denetim + o.yaz != 1:
        sys.exit('--kuru, --denetim, --yaz: biri')
    for p in o.paket:
        if p in KENDI and not (o.denetim and len(o.paket) == 1):
            sys.exit(f'{p}: kendi kademesi var ({KENDI[p]}), buradan yazılmaz; yalnız tek başına --denetim')
        if o.yaz and p not in YAZILABILIR:
            sys.exit(f'{p}: YAZILABILIR listesinde değil (kullanıcı onayı yok)')
    a = Apple()
    if o.paket[0] in KENDI:
        with ThreadPoolExecutor(4) as h:
            son = list(h.map(lambda u: kendi_denetim(a, u), urunler(a, o.paket[0])))
        for u, taban, f in son:
            print(f"{u['pid']} [{u['durum']}] taban {taban} USD; kendi kademesi ({KENDI[o.paket[0]]}); kademesiz örnek ülke {len(f)}/{len(KENDI_ORNEK)}")
            for x, s, e in f:
                print(f'   FARK {x}: okunan {s}, Apple eşdeğeri {e}')
        kotu = sum(bool(f) for _, _, f in son)
        print(f'denetim: {len(son)} ürün, {kotu} ürün kademesinde değil')
        sys.exit(1 if kotu or not son else 0)
    para = {x['id']: x['attributes']['currency'] for x in a.hepsi('/v1/territories')}
    bilinmeyen = set(KADEME) - set(para)
    if bilinmeyen:
        sys.exit(f'mağazada olmayan ülke kodu: {sorted(bilinmeyen)}')
    with ThreadPoolExecutor(6) as h:
        us = [u for l in h.map(lambda p: urunler(a, p), o.paket) for u in l]
        if o.yaz and not o.yayinda_abonelik and any(u['ab'] and u['durum'] in YAYINDA for u in us):
            sys.exit('yayında olan abonelik var: var olan aboneler etkilenebilir (--yayinda-abonelik)')
        us = list(h.map(lambda u: durum(a, u), us))
    kotu = 0
    for u in us:
        f = farklar(planli(u['simdi'], u['ileri']) if o.ileri else u['simdi'], u['hedef'], para, o.pay)
        t = ' / '.join(str(u['tutar'][k]) for k in ORAN)
        if o.yaz:
            yaz(a, u, para, o.ulke, o.gun)
            continue
        print(f"{u['pid']} [{u['durum']}] USD A/B/C/D {t}; kademesinde olmayan ülke {len(f)}/{len(para)}; ileri tarihli {len(u['ileri'])}"
              + (f" ({', '.join(sorted({i[2] for i in u['ileri']}))})" if u['ileri'] else ''))
        if o.kuru:
            print('   ' + ' | '.join(f"{x} {u['simdi'].get(x, ('-',))[0]}→{u['hedef'][x][1]} {para[x]}" for x in ORNEK if x in u['hedef']))
        else:
            for x, s, b in f[:5]:
                print(f'   FARK {x} ({kademe(x)}): okunan {s}, beklenen {b} {para[x]}')
        kotu += bool(f)
    if o.json:
        json.dump([{**{k: u[k] for k in ('paket', 'pid', 'ab', 'durum')}, 'tutar': {k: str(v) for k, v in u['tutar'].items()},
                    'ulke': {x: [str(u['simdi'].get(x, ('-',))[0]), str(u['hedef'][x][1]), para[x], u['hedef'][x][0]] for x in u['hedef']}}
                   for u in us], open(o.json, 'w'), ensure_ascii=False)
    if o.denetim:
        print(f'denetim: {len(us)} ürün, {kotu} ürün kademesinde değil')
        sys.exit(1 if kotu or not us else 0)


if __name__ == '__main__':
    main()
