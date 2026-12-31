#!/usr/bin/env python3
"""Play betiklerinin (ürün, sayfa, yükleme) ağsız sınaması: python3 -I -B uygulama/test/play_test.py"""
import contextlib
import copy
import io
import json
import os
import re
import socket
import struct
import subprocess
import sys
import tempfile
import zlib
from decimal import Decimal as D

ARAC = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'arac')
sys.path.insert(0, ARAC)


def ag_yok(*a, **k):
    raise RuntimeError('test ağa çıkmaya çalıştı')


socket.socket.connect = ag_yok
import magaza_metin  # noqa: E402
import play_metin  # noqa: E402
import play_sayfasi as ps  # noqa: E402
import play_urunleri as pu  # noqa: E402
import play_yukle as py  # noqa: E402

A, B = 'a' * 64, 'b' * 64
T = pu.tanim()
AYLIK, YILLIK, T1 = T['urunler'][:3]
IKILI = {**T, 'urunler': [YILLIK, T1]}
# Yerel para = USD × kur; ülkeler: A US DE SA, B KR, C TR BR RU, D IN VN.
KUR = {'US': ('USD', 1), 'DE': ('EUR', 1), 'SA': ('SAR', 4), 'KR': ('KRW', 1400), 'TR': ('TRY', 40), 'BR': ('BRL', 5),
       'RU': ('RUB', 90), 'IN': ('INR', 90), 'VN': ('VND', 26000)}


def para(kod, t):
    return {'currencyCode': kod, 'units': str(int(t)), 'nanos': int(t % 1 * 10 ** 9)}


class Sahte(pu.Play):
    """Play'in belleği: yazılanı saklar, okurken geri verir. Etkinleştirilmeyen plan DRAFT kalır."""

    def __init__(self, dolu=False):
        self.onbellek, self.surum, self.kayit, self.istek = {}, None, {}, []
        if dolu:
            pu.abonelik_yaz(self, YILLIK)
            pu.tek_yaz(self, T1)
            self.istek.clear()

    def cagir(self, yontem, yol, govde=None, **q):
        if yol == '/pricing:convertRegionPrices':
            t = D(govde['price']['units']) + D(govde['price']['nanos']) / 10 ** 9
            return 200, {'regionVersion': {'version': '2026/01'},
                         'convertedRegionPrices': {u: {'price': para(k, t * c)} for u, (k, c) in KUR.items()},
                         'convertedOtherRegionsPrice': {'usdPrice': para('USD', t), 'eurPrice': para('EUR', t)}}
        parca = yol.strip('/').split('/')
        if yontem == 'GET':
            tur = {'subscriptions': 'basePlans', 'oneTimeProducts': 'purchaseOptions'}[parca[0]]
            if len(parca) == 1:
                return 200, {parca[0]: [x for x in self.kayit.values() if tur in x]}
            return (200, copy.deepcopy(self.kayit[parca[1]])) if parca[1] in self.kayit else (404, {})
        self.istek.append((yontem, yol, govde, q))
        if yol.endswith(':activate'):
            assert parca[3] == self.kayit[parca[1]]['basePlans'][0]['basePlanId'] + ':activate', yol
            self.kayit[parca[1]]['basePlans'][0]['state'] = 'ACTIVE'
        elif yol.endswith(':batchUpdateStates'):
            self.kayit[parca[1]]['purchaseOptions'][0]['state'] = 'ACTIVE'
        else:
            assert q['regionsVersion.version'] == '2026/01', 'bölge sürümü gönderilmedi'
            assert (yontem, parca[0]) in (('POST', 'subscriptions'), ('PATCH', 'subscriptions'), ('PATCH', 'onetimeproducts')), yol
            if parca[0] == 'onetimeproducts':
                assert q['allowMissing'] == 'true' and q['updateMask'] == 'listings,purchaseOptions'
            k = copy.deepcopy(govde)
            for p in k.get('basePlans', []) + k.get('purchaseOptions', []):
                p['state'] = 'DRAFT'
            self.kayit.setdefault(govde['productId'], {}).update(k)
        return 200, {}


def plan(s, u):
    return s.kayit[u['id']]['basePlans' if u is YILLIK else 'purchaseOptions'][0]


def satirlar(s, u):
    return plan(s, u)['regionalConfigs' if u is YILLIK else 'regionalPricingAndAvailabilityConfigs']


def satir(s, u, ulke):
    return next(x for x in satirlar(s, u) if x['regionCode'] == ulke)


def urun_kaynagi():
    """App Store'da duran altı ürün ve ABD fiyatı elle yazılmıştır; urunler.json değişirse burada görülür."""
    assert pu.hatalar(T) == []
    assert [(u['id'], u['tur'], u['usd'], u['sure']) for u in T['urunler']] == [
        ('umi_premium_aylik', 'abonelik', '2.49', 'P1M'), ('umi_premium_yillik', 'abonelik', '12.99', 'P1Y'),
        ('umi_omur_t1', 'tek_sefer', '9.99', None), ('umi_omur_t2', 'tek_sefer', '19.99', None),
        ('umi_omur_t3', 'tek_sefer', '24.99', None), ('umi_omur_t4', 'tek_sefer', '49.99', None)]
    for boz, sozcuk in ((lambda u: u[2].update(id='Com.x'), 'kimlik kuralı'),
                        (lambda u: u[0].update(id='x' * 41), '41 karakter'),
                        (lambda u: u[2]['metin']['th'].update(ad='x' * 56), 'th'),
                        (lambda u: u[2]['metin']['vi'].update(aciklama=''), 'vi'),
                        (lambda u: u[2]['metin']['ko'].update(aciklama='x' * 201), 'ko')):
        t = copy.deepcopy(T)
        boz(t['urunler'])
        h = pu.hatalar(t)
        assert len(h) == 1 and sozcuk in h[0], (sozcuk, h)


def urun_yazimi():
    s = Sahte(dolu=True)
    # Elle hesap: yıllık 12,99/9,49/6,49/3,99 · ömür boyu 9,99/7,49/4,99/2,99, × kur.
    b = {YILLIK['id']: {'US': '12.99', 'DE': '12.99', 'SA': '51.96', 'KR': '13286', 'TR': '259.6', 'BR': '32.45', 'RU': '584.1',
                        'IN': '359.1', 'VN': '103740'},
         T1['id']: {'US': '9.99', 'DE': '9.99', 'SA': '39.96', 'KR': '10486', 'TR': '199.6', 'BR': '24.95', 'RU': '449.1',
                    'IN': '269.1', 'VN': '77740'}}
    for u in (YILLIK, T1):
        assert {x['regionCode']: pu.usd(x['price']) for x in satirlar(s, u)} == {k: D(v) for k, v in b[u['id']].items()}, u['id']
    y = plan(s, YILLIK)
    assert y['basePlanId'] == 'yillik' and y['autoRenewingBasePlanType'] == {'billingPeriodDuration': 'P1Y'}
    assert pu.usd(y['otherRegionsConfig']['usdPrice']) == D('3.99') and all(x['newSubscriberAvailability'] for x in y['regionalConfigs'])
    a = Sahte()
    pu.abonelik_yaz(a, AYLIK)
    p = a.kayit[AYLIK['id']]['basePlans'][0]
    assert (p['basePlanId'], p['autoRenewingBasePlanType'], p['state']) == ('aylik', {'billingPeriodDuration': 'P1M'}, 'ACTIVE')
    assert plan(s, T1)['buyOption'] == {'legacyCompatible': True}, 'billing istemcisi ürünü görmez'
    assert pu.usd(plan(s, T1)['newRegionsConfig']['usdPrice']) == D('2.99')
    dil = {x['languageCode']: x for x in s.kayit[T1['id']]['listings']}
    assert len(dil) == 20 and dil['zh-TW']['title'] == T1['metin']['zh_Hant']['ad'] and dil['en-US']['title'] == T1['metin']['en']['ad']
    assert dil['es-419'] == {**dil['es-ES'], 'languageCode': 'es-419'} and dil['tr-TR']['description'] == T1['metin']['tr']['aciklama']
    assert pu.denetim(s, IKILI) == []


def abonelik_fiyati_ikinci_kosuda_yazilmaz():
    s = Sahte(dolu=True)
    pu.abonelik_yaz(s, YILLIK)
    assert [i[1] for i in s.istek] == ['/subscriptions/umi_premium_yillik/basePlans/yillik:activate']
    s.istek.clear()
    s.kayit[YILLIK['id']]['listings'][3]['description'] = 'eski'
    pu.abonelik_yaz(s, YILLIK)
    assert s.istek[0][0] == 'PATCH' and 'basePlans' not in s.istek[0][2] and s.istek[0][3]['updateMask'] == 'listings'
    assert pu.denetim(s, IKILI) == []


def urun_denetimi():
    for ad, boz, sozcuk in (
            ('yok', lambda s: s.kayit.pop(YILLIK['id']), 'mağazada yok'),
            ('fazla', lambda s: s.kayit.update(x={'productId': 'eski.urun', 'purchaseOptions': []}), 'kaynakta yok'),
            ('fazla abonelik', lambda s: s.kayit.update(x={'productId': 'eski.urun', 'basePlans': []}), 'kaynakta yok'),
            ('metin', lambda s: s.kayit[T1['id']]['listings'][5].update(title='Başka'), 'metin farklı'),
            ('dil', lambda s: s.kayit[T1['id']]['listings'].pop(), 'metin farklı'),
            ('taslak', lambda s: plan(s, YILLIK).update(state='DRAFT'), 'etkin tek plan'),
            ('kademe', lambda s: satir(s, T1, 'KR').update(price=para('KRW', D('9.99') * 1400)), 'KR'),
            ('komşu kademe', lambda s: satir(s, T1, 'KR').update(price=para('KRW', D('4.99') * 1400)), 'KR'),
            ('ucuz', lambda s: satir(s, YILLIK, 'TR').update(price=para('TRY', D('3.99') * 40)), 'TR'),
            ('para', lambda s: satir(s, YILLIK, 'TR').update(price=para('USD', D('259.6'))), 'TR'),
            ('abd', lambda s: satir(s, T1, 'US').update(price=para('USD', D('10.99'))), 'ABD'),
            ('kapalı', lambda s: satir(s, T1, 'IN').update(availability='NO_LONGER_AVAILABLE'), 'olmayan ülke: IN'),
            ('abonelik kapalı', lambda s: satir(s, YILLIK, 'IN').update(newSubscriberAvailability=False), 'olmayan ülke: IN')):
        s = Sahte(dolu=True)
        boz(s)
        h = pu.denetim(s, IKILI)
        assert len(h) == 1 and sozcuk in h[0], (ad, h)


def metin_kaynagi():
    t, ek = magaza_metin.ayristir(), play_metin.EK
    m = play_metin.yuk()
    assert len(m) == 20 and set(ek) == set(t) == set(play_metin.PLAY.values()), 'dil kümeleri'
    assert m['es-419'] == m['es-ES'] and m['de-DE']['shortDescription'] == ek['de']['kisa'] and m['tr-TR']['title'] == t['tr']['name']
    for kod, x in m.items():
        a = t[play_metin.PLAY[kod]]['description'].split('\n')
        # Yalnız koşul satırı çıkar: kalan satırlar App Store sayfasıyla aynı sırada, aynı metin.
        assert [s for s in a if s not in x['fullDescription'].split('\n')] == [s for s in a if 'apple.com/legal/' in s], kod
        for parca in ('littlehazelnut.com/umi/destek/', 'littlehazelnut.com/umi/gizlilik/', 'Umi Premium'):
            assert parca in x['fullDescription'], (kod, parca)
    for dil, alan, deger, sozcuk in (('fr', 'kisa', 'x' * 81, 'fr-FR shortDescription: 81 / 80'),
                                     ('ko', 'name', 'x' * 31, 'ko-KR title: 31 / 30'),
                                     ('hi', 'notlar', 'x' * 501, 'hi-IN whatsNew: 501 / 500'),
                                     ('ru', 'description', 'x' * 4001 + '\napple.com/legal/', 'ru-RU fullDescription: 4001 / 4000'),
                                     ('th', 'kisa', '', 'th shortDescription: 0 / 80'),
                                     ('it', 'kisa', 'Per iPhone', 'it-IT shortDescription: "iPhone"'),
                                     ('tr', 'kisa', 'Apple ile', 'tr-TR shortDescription: "Apple"'),
                                     ('pl', 'description', 'x', 'pl-PL: açıklamada apple.com/legal/ satırı tam bir kez geçmeli')):
        a, e = copy.deepcopy(t), copy.deepcopy(ek)
        (a if alan in a[dil] else e)[dil][alan] = deger
        try:
            play_metin.yuk(a, e)
        except SystemExit as c:
            assert str(c) == 'HATA: ' + sozcuk, c
        else:
            raise AssertionError(f'kabul edildi: {sozcuk}')


def png(yol, w, h, tur=2):
    def parca(ad, v):
        return struct.pack('>I', len(v)) + ad + v + struct.pack('>I', zlib.crc32(ad + v))
    with open(yol, 'wb') as f:
        f.write(b'\x89PNG\r\n\x1a\n' + parca(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, tur, 0, 0, 0)) + parca(b'IEND', b''))


def yukleme_kapisi():
    def temiz(c):
        return []
    assert py.engeller(A, [A, 'zaman'], [A, 'c1'], temiz) == []
    assert len(py.engeller(A, [B, 'zaman'], [A, 'c1'], temiz)) == 1, 'başka paketin açılış testi kabul edildi'
    assert len(py.engeller(A, [], [A, 'c1'], temiz)) == 1, 'açılış testi olmadan geçti'
    assert len(py.engeller(A, [A], [B, 'c1'], temiz)) == 1, 'başka paketin kaynağı kabul edildi'
    assert len(py.engeller(A, [A], [A], temiz)) == 1, 'commit yazılmamış kaynak kabul edildi'
    sorulan = []
    h = py.engeller(A, [A], [A, 'c1'], lambda c: sorulan.append(c) or ['src/main.ts'])
    assert len(h) == 1 and 'src/main.ts' in h[0] and sorulan == ['c1'], 'eski paket kabul edildi'
    assert py.git_degisen('0' * 40), 'okunamayan commit "değişen yok" sayıldı'
    for y in py.GIREN:
        assert os.path.exists(os.path.join(py.KOK, y)), f'GIREN listesindeki yol yok: {y}'
    for y in ('js', 'i18n', 'data', 'ocr.html', 'uygulama/android', 'uygulama/hazirla.mjs', 'uygulama/package-lock.json'):
        assert y in py.GIREN, f'{y} değişince paket eski sayılmaz'


def uretim_ayrica_onay_ister():
    eski = (sys.argv, py.AAB)
    py.AAB = '/yok/paket.aab'  # kapıdan geçen koşu burada durur, ağa çıkmaz
    try:
        for ek, duran in ((['--iz', 'production', '--commit'], True), (['--iz', 'production', '--commit', '--uretim-onay'], False),
                          (['--iz', 'alpha', '--commit'], False), (['--iz', 'production'], False)):
            sys.argv, yazi = ['play_yukle.py'] + ek, io.StringIO()
            try:
                with contextlib.redirect_stderr(yazi):
                    py.main()
                raise AssertionError(f'{ek}: paketsiz koşu durmadı')
            except SystemExit as c:
                assert ('--uretim-onay gerekir' in yazi.getvalue()) == duran, f'{ek}: {c} {yazi.getvalue()}'
                assert duran or 'paket yok' in str(c), f'{ek}: {c}'
    finally:
        sys.argv, py.AAB = eski


class Duzen:
    """Yalnız /edits ve /bundles: durum ve paketler verilir, silinen taslak sayılır."""

    def __init__(self, durum, paketler=()):
        self.durum, self.paketler, self.acik = durum, paketler, 0

    def cagir(self, yontem, yol, govde=None):
        if yontem == 'POST':
            self.acik += self.durum == 200
            return self.durum, {'id': 'e1'} if self.durum == 200 else {'error': {}}
        self.acik -= yontem == 'DELETE'
        return 200, {'bundles': [{'versionCode': k} for k in self.paketler]} if self.paketler else {}

    tamam = lambda self, *a: self.cagir(*a)[1]  # noqa: E731


def surum_kodu():
    p = Duzen(200, (3, 11, 8))
    assert py.en_yuksek_kod(p) == 11 and p.acik == 0, 'taslak açık kaldı'
    assert py.en_yuksek_kod(Duzen(200)) == 0
    assert py.en_yuksek_kod(Duzen(404)) == 0, 'uygulama kaydı yokken 0 beklenir'
    try:
        py.en_yuksek_kod(Duzen(403))
    except SystemExit as e:
        assert '403' in str(e)
    else:
        raise AssertionError('yetki hatası "sürüm yok" sayıldı')


def surum_notu():
    m = ps.metinler()
    g = py.surum_govdesi(10, 'draft', m)
    assert g['versionCodes'] == ['10'] and g['status'] == 'draft'
    n = {x['language']: x['text'] for x in g['releaseNotes']}
    assert len(g['releaseNotes']) == 20 and n.keys() == play_metin.PLAY.keys()
    assert all(0 < len(x) <= 500 for x in n.values()) and n['tr-TR'] == m['tr-TR']['whatsNew']
    assert ps.govde('tr-TR', m['tr-TR']) == {'language': 'tr-TR', 'title': m['tr-TR']['title'],
                                             'shortDescription': m['tr-TR']['shortDescription'],
                                             'fullDescription': m['tr-TR']['fullDescription']}


def goruntuler():
    with tempfile.TemporaryDirectory() as k:
        os.makedirs(f'{k}/grafik')
        png(f'{k}/grafik/simge_512.png', 512, 512, 6)
        png(f'{k}/grafik/one_cikan_1024x500.png', 1024, 500)
        for d in set(play_metin.PLAY.values()):
            os.makedirs(f'{k}/{d}')
            for i in (4, 2, 1, 3):
                png(f'{k}/{d}/0{i}.png', 1080, 2160)
        t = ps.kumeler(k)
        assert len(t) == 22 and ps.goruntu_hatalari(t) == [], ps.goruntu_hatalari(t)
        assert [os.path.basename(y) for y in t[2][2]] == ['01.png', '02.png', '03.png', '04.png'], 'görüntü sırası'
        tr = 'tr/01.png'
        for yol, w, h, tur in (('grafik/one_cikan_1024x500.png', 1024, 500, 6),
                               ('grafik/one_cikan_1024x500.png', 1024, 501, 2),
                               (tr, 1080, 2161, 2), (tr, 1079, 1920, 2), (tr, 1080, 1920, 6), (tr, 1921, 3841, 2)):
            with open(f'{k}/{yol}', 'rb') as f:
                eski = f.read()
            png(f'{k}/{yol}', w, h, tur)
            assert len(ps.goruntu_hatalari(ps.kumeler(k))) == 1, f'{yol} {w}x{h} tür {tur} kabul edildi'
            with open(f'{k}/{yol}', 'wb') as f:
                f.write(eski)
        png(f'{k}/simge.png', 513, 512, 6)
        assert len(ps.goruntu_hatalari([('en-US', 'icon', [f'{k}/simge.png'])])) == 1
        os.remove(f'{k}/ja/01.png')
        assert ps.goruntu_hatalari(ps.kumeler(k)) == ['ja-JP: 3 telefon görüntüsü (4-8)']


def sayfa_bayraklari():
    r = subprocess.run([sys.executable, '-I', os.path.join(os.path.dirname(os.path.abspath(ps.__file__)), 'play_sayfasi.py'),
                        '--commit', '--denetim'], capture_output=True, text=True, timeout=60)
    assert r.returncode == 2 and 'birlikte verilmez' in r.stderr and 'kaydedildi' not in r.stdout, r.stderr[-200:]


def kimlik_ayni():
    """Satılan ürün kimliği üç yerde aynı: kaynak, Android sınıfı, sayfadaki kod (test/magaza_urun.js ile birlikte)."""
    kaynak = {u['id'] for u in T['urunler']}
    j = open(os.path.join(ARAC, '../android/app/src/main/java/com/burakkagancan/umi/MagazaKarar.java'), encoding='utf-8').read()
    assert set(re.findall(r'"(umi_(?:premium|omur)_\w+)"', j)) == kaynak


for t in (sayfa_bayraklari, metin_kaynagi, urun_kaynagi, urun_yazimi, abonelik_fiyati_ikinci_kosuda_yazilmaz, urun_denetimi,
          kimlik_ayni, yukleme_kapisi, uretim_ayrica_onay_ister, surum_kodu, surum_notu, goruntuler):
    t()
    print('TAMAM', t.__name__)
