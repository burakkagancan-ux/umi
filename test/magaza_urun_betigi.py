# -*- coding: utf-8 -*-
"""uygulama/arac/appstore_urunleri.py yeniden koşulunca mağazada ne yazar (29.12.2026, ağsız: sahte App Store Connect).

  python3 test/magaza_urun_betigi.py [betik yolu]

Kurallar: (1) Fiyat takvimi, satış ülkeleri yalnız mağaza "yok" derse (404 ya da 200 + boş veri) yazılır; 429, 500, 401 "yok" değildir,
betik durur. Sayılsaydı ülke kademesi fiyatlarının yerine ABD tabanlı tek fiyat yazılırdı. (2) Boş satış ülkesi listesi satıştan
kaldırılmış demektir, yeniden açılmaz. (3) Depoda değişen ad ya da açıklama mağazada güncellenir, değişmeyene yazılmaz."""
import contextlib
import importlib.util
import io
import os
import socket
import sys

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
YOL = sys.argv[1] if len(sys.argv) > 1 else os.path.join(KOK, 'uygulama', 'arac', 'appstore_urunleri.py')
denetim = hata = 0


def ok(kosul, ileti):
    global denetim, hata
    denetim += 1
    if not kosul:
        hata += 1
        print('HATA:', ileti)


def ag_yok(*_a, **_k):
    raise RuntimeError('test ağa çıktı')


socket.socket.connect = ag_yok
sp = importlib.util.spec_from_file_location('urun_betigi', YOL)
m = importlib.util.module_from_spec(sp)
sp.loader.exec_module(m)
T = m.tanim()
ULKE = {'USA', 'TUR', 'IND'}
VAR = (200, {'data': {'id': 'X1'}})
YOK = [(404, {'errors': [{'status': '404'}]}), (200, {'data': None})]
ARIZA = [(k, {'errors': [{'status': str(k)}]}) for k in (401, 429, 500, 503)]


class Sahte(m.Apple):
    """Bir ürün mağazada var; takvim ve uygunluk yanıtı dışarıdan verilir. Yazılan her istek `yazilan`da."""

    def __init__(self, u, takvim, uygunluk, satis=('USA', 'TUR', 'IND'), bayat=()):
        self.u, self.takvim, self.uygunluk, self.satis, self.yazilan = u, takvim, uygunluk, satis, []
        self.metin = {loc: {'locale': loc, 'name': x['ad'], 'description': x['aciklama']} for loc, x in m.metinler(u).items()}
        for loc in bayat:
            self.metin[loc]['description'] = 'eski metin'

    def call(self, method, path, body=None, **q):
        if method != 'GET':
            self.yazilan.append((method, path.split('?')[0], body))
            return 201, {'data': {'id': 'yeni', 'attributes': {}}}
        son = path.rsplit('/', 1)[1]
        if son == 'iapPriceSchedule':
            return self.takvim
        if son in ('inAppPurchaseAvailability', 'subscriptionAvailability'):
            return self.uygunluk
        if son in ('inAppPurchasesV2', 'subscriptions'):
            return 200, {'data': [{'id': 'U1', 'attributes': {'productId': self.u['id']}}]}
        if son.endswith('Localizations'):
            return 200, {'data': [{'id': 'L-' + k, 'attributes': dict(v)} for k, v in self.metin.items()]}
        if son in ('pricePoints', 'equalizations'):
            return 200, {'data': [{'id': 'P1', 'attributes': {'customerPrice': self.u['usd']},
                                   'relationships': {'territory': {'data': {'id': 'USA'}}}}]}
        if son == 'prices':
            return 200, {'data': [{'id': f'F-{t}', 'attributes': {}, 'relationships': {'territory': {'data': {'id': t}}}} for t in sorted(ULKE)]}
        if son == 'availableTerritories':
            return 200, {'data': [{'id': t, 'attributes': {}} for t in self.satis]}
        raise RuntimeError('sahte mağazada olmayan yol: ' + path)


def kos(a, u):
    """→ (durdu mu ya da 'çöktü …', yazılan kaynak türleri)"""
    m.REDDEDILEN.clear()
    durdu = False
    with contextlib.redirect_stdout(io.StringIO()):
        try:
            if u['tur'] == 'abonelik':
                m.abonelik(a, 'G1', ULKE, u)
            else:
                m.iap(a, 'A1', ULKE, u)
        except SystemExit:
            durdu = True
        except Exception as e:   # denetimsiz çökme "durdu" sayılmaz
            return 'çöktü ' + type(e).__name__, None
    return durdu, [(y, p.split('/')[2]) for y, p, _ in a.yazilan]


kalici = next(u for u in T['urunler'] if u['tur'] == 'kalici')
abone = next(u for u in T['urunler'] if u['tur'] == 'abonelik')
TAKVIM, IUYGUN, AUYGUN = ('POST', 'inAppPurchasePriceSchedules'), ('POST', 'inAppPurchaseAvailabilities'), ('POST', 'subscriptionAvailabilities')

for u in (kalici, abone):
    durdu, y = kos(Sahte(u, VAR, VAR), u)
    ok(not durdu and y == [], f"{u['tur']}: her şey yerindeyken yazdı ya da durdu: {durdu} {y}")
    durdu, y = kos(Sahte(u, VAR, VAR, satis=()), u)
    ok(not durdu and y == [], f"{u['tur']}: satıştan kaldırılmış ürün yeniden açıldı: {y}")
for yok in YOK:   # olumlu durum: gerçekten yoksa yazar (yoksa aşağıdaki "yazmadı" boşuna geçer)
    _, y = kos(Sahte(kalici, yok, VAR), kalici)
    ok(y == [TAKVIM], f'takvim {yok[0]} yok: yazılan {y}')
    _, y = kos(Sahte(kalici, VAR, yok), kalici)
    ok(y == [IUYGUN], f'satış ülkeleri {yok[0]} yok: yazılan {y}')
    _, y = kos(Sahte(abone, VAR, yok), abone)
    ok(y == [AUYGUN], f'abonelik satış ülkeleri {yok[0]} yok: yazılan {y}')
for ariza in ARIZA:
    for ad, a, u in (('takvim', Sahte(kalici, ariza, VAR), kalici), ('satış ülkeleri', Sahte(kalici, VAR, ariza), kalici),
                     ('abonelik satış ülkeleri', Sahte(abone, VAR, ariza), abone)):
        durdu, y = kos(a, u)
        ok(durdu is True and y == [], f'{ad} {ariza[0]}: durdu {durdu}, yazılan {y}')
for u, tur in ((kalici, 'inAppPurchaseLocalizations'), (abone, 'subscriptionLocalizations')):
    loc = sorted(m.metinler(u))[1]
    a = Sahte(u, VAR, VAR, bayat=[loc])
    _, y = kos(a, u)
    ok(y == [('PATCH', tur)], f"{u['tur']}: değişen metin güncellenmedi: {y}")
    if a.yazilan:
        yontem, yol, govde = a.yazilan[0]
        x = m.metinler(u)[loc]
        ok(yol.endswith('/L-' + loc) and govde['data'].get('id') == 'L-' + loc, f'yanlış yerelleştirme: {yol}')
        ok(govde['data']['attributes'] == {'name': x['ad'], 'description': x['aciklama']}, 'güncellenen metin depodaki değil')
print(f'magaza_urun_betigi: {denetim} denetim, {hata} hata')
sys.exit(1 if hata else 0)
