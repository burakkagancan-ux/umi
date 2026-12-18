#!/usr/bin/env python3
"""App Store Connect'te uygulama adını (appInfoLocalizations.name) yazar ve geri okuyarak denetler. Yalnız ad alanı:
alt başlık, açıklama, anahtar sözcükler ve tanıtım metni bu araçla YAZILMAZ (kullanıcı onayını bekler).
Systolo arac/appstore_ad.py kalıbı; JWT openssl ile imzalanır (PyJWT gerekmez). Metni magaza_metin.py okur.

    python3 -I uygulama/arac/appstore_ad.py --oku                 # ASC'deki adlar (yazmaz)
    python3 -I uygulama/arac/appstore_ad.py --dene adaylar.json   # dil → [aday, …]; ilk kabul edilen yazılır
    python3 -I uygulama/arac/appstore_ad.py --kuru                # ağsız: belgeden yazılacak yük
    python3 -I uygulama/arac/appstore_ad.py                       # belgedeki adları yazar, geri okur

--dene: ad, belgeye yazılmadan ÖNCE mağazada denenir. Ad başka bir hesapta kullanılıyorsa ASC 409 döner; o zaman
sıradaki aday denenir. Bir dil birden çok yereli besliyorsa (es → es-ES, es-MX) aday ancak hepsinde kabul edilirse
seçilir. Sonuç API'den geri okunur ve JSON olarak dökülür (dil → kabul edilen ad, reddedilen adaylar).
"""
import argparse
import base64
import json
import os
import subprocess
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))  # -I ile betik klasörü yola girmez
import magaza_metin  # noqa: E402

DILLER = magaza_metin.APPLE
PAKET = 'com.burakkagancan.umi'
ASC = (os.path.expanduser('~/.appstore/AuthKey_9932Q55QM3.p8'), '9932Q55QM3', 'f3630354-3c05-4637-86d3-6d8e8e6b8ff9')
API = 'https://api.appstoreconnect.apple.com'
ON_EK = 'Umi: '
# Ad sınırı: 2-30 karakter (okundu 16.12.2026, Systolo belgeler/MAGAZA_METINLERI.md:
# developer.apple.com/help/app-store-connect/reference/app-information/app-information).
AD_EN_AZ, AD_EN_COK = 2, 30
# Ad düzenlenebilir appInfo durumları: yayında olan appInfo'nun adı yalnız yeni sürümle değişir.
ACIK = {'PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'WAITING_FOR_REVIEW', 'METADATA_REJECTED',
        'READY_FOR_REVIEW_SUBMISSION'}


def ad_denetle(dil, ad):
    if not ad.startswith(ON_EK) or not AD_EN_AZ <= len(ad) <= AD_EN_COK or len(ad) <= len(ON_EK):
        sys.exit(f'{dil}: ad "{ad}" kalıba uymuyor ("{ON_EK}<yerel karşılık>", {AD_EN_AZ}-{AD_EN_COK} karakter; {len(ad)})')


def adlar():
    """Yerel kod → ad, belgeden (tek ayrıştırıcı)."""
    t = magaza_metin.ayristir()
    eksik = sorted(set(DILLER.values()) - set(t))
    if eksik:
        sys.exit(f'belgede dil yok: {eksik}')
    for d in sorted(set(DILLER.values())):
        ad_denetle(d, t[d].get('name', ''))
    return {yerel: t[d]['name'] for yerel, d in DILLER.items()}


def b64(x):
    return base64.urlsafe_b64encode(x).rstrip(b'=')


def der_raw(der):
    i = 2 + (der[1] & 0x7f if der[1] & 0x80 else 0)
    out = b''
    for _ in range(2):
        n = der[i + 1]
        out += der[i + 2:i + 2 + n].lstrip(b'\0').rjust(32, b'\0')
        i += 2 + n
    return out


def jeton():
    now = int(time.time())
    h = b64(json.dumps({'alg': 'ES256', 'kid': ASC[1], 'typ': 'JWT'}).encode())
    c = b64(json.dumps({'iss': ASC[2], 'iat': now, 'exp': now + 1200, 'aud': 'appstoreconnect-v1'}).encode())
    der = subprocess.run(['openssl', 'dgst', '-sha256', '-sign', ASC[0]], input=h + b'.' + c,
                         capture_output=True, check=True).stdout
    return (h + b'.' + c + b'.' + b64(der_raw(der))).decode()


def istek(tok, method, path, body=None, **q):
    url = (path if path.startswith('http') else API + path) + ('?' + urllib.parse.urlencode(q) if q else '')
    req = urllib.request.Request(url, data=None if body is None else json.dumps(body).encode(), method=method,
                                 headers={'Authorization': f'Bearer {tok}', 'Content-Type': 'application/json'})
    try:
        with urllib.request.urlopen(req, timeout=120) as r:
            t = r.read()
            return r.status, (json.loads(t) if t else {})
    except urllib.error.HTTPError as e:
        t = e.read()
        try:
            return e.code, json.loads(t)
        except ValueError:
            return e.code, {'ham': t.decode(errors='replace')[:400]}


def ok(tok, method, path, body=None, **q):
    s, out = istek(tok, method, path, body, **q)
    if s >= 300:
        sys.exit(f'{method} {path}: {s} {json.dumps(out, ensure_ascii=False)[:600]}')
    return out


def acik_info(tok):
    app = ok(tok, 'GET', '/v1/apps', **{'filter[bundleId]': PAKET})['data']
    if not app:
        sys.exit(f'{PAKET} App Store Connect\'te yok')
    infos = ok(tok, 'GET', f'/v1/apps/{app[0]["id"]}/appInfos')['data']
    acik = [i for i in infos if i['attributes'].get('appStoreState') in ACIK or i['attributes'].get('state') in ACIK]
    if not acik:
        sys.exit('düzenlenebilir appInfo yok: ' + json.dumps([i['attributes'] for i in infos])[:400])
    return acik[0]['id']


def mevcut(tok, info):
    """Yerel kod → appInfoLocalization kaydı (API'den)."""
    return {l['attributes']['locale']: l
            for l in ok(tok, 'GET', f'/v1/appInfos/{info}/appInfoLocalizations', limit=200)['data']}


def cakisma(durum, out):
    """ASC adı başka hesapta kullanıldığı için reddetti mi: 409 ve hata kodunda/ayrıntısında DUPLICATE ya da
    'already being used'. Başka her hata çağıranı durdurur (sessizce sonraki adaya geçilmez)."""
    if durum != 409:
        return False
    metin = json.dumps(out.get('errors', out)).lower()
    return 'duplicate' in metin or 'already being used' in metin or 'already in use' in metin


def yaz(tok, info, var, yerel, ad):
    """Adı yazar. Dönüş: 'ok' ya da 'cakisma' (ad başka hesapta). Başka hata durdurur."""
    if yerel in var:
        if var[yerel]['attributes'].get('name') == ad:
            return 'ok'
        s, out = istek(tok, 'PATCH', f'/v1/appInfoLocalizations/{var[yerel]["id"]}',
                       {'data': {'type': 'appInfoLocalizations', 'id': var[yerel]['id'], 'attributes': {'name': ad}}})
    else:
        s, out = istek(tok, 'POST', '/v1/appInfoLocalizations', {'data': {
            'type': 'appInfoLocalizations', 'attributes': {'locale': yerel, 'name': ad},
            'relationships': {'appInfo': {'data': {'type': 'appInfos', 'id': info}}}}})
    if s < 300:
        return 'ok'
    if cakisma(s, out):
        return 'cakisma'
    sys.exit(f'{yerel} "{ad}": {s} {json.dumps(out, ensure_ascii=False)[:600]}')


def geri_oku(tok, info, hedef):
    """Durum kaynağı API'nin kendisi, yazma çağrısının dönüşü değil."""
    geri = {y: l['attributes'].get('name') for y, l in mevcut(tok, info).items()}
    fark = {y: (geri.get(y), a) for y, a in hedef.items() if geri.get(y) != a}
    if fark:
        sys.exit(f'geri okumada fark: {json.dumps(fark, ensure_ascii=False)}')
    return geri


def dene(tok, info, adaylar):
    bilinmeyen = sorted(set(adaylar) - set(DILLER.values()))
    if bilinmeyen:
        sys.exit(f'magaza_dilleri.json\'da olmayan dil: {bilinmeyen}')
    sonuc = {}
    for dil, liste in adaylar.items():
        yereller = [y for y, d in DILLER.items() if d == dil]
        red = []
        for ad in liste:
            ad_denetle(dil, ad)
            var = mevcut(tok, info)  # her adayda yeniden: önceki aday yereli oluşturmuş olabilir
            if all(yaz(tok, info, var, y, ad) == 'ok' for y in yereller):
                geri_oku(tok, info, {y: ad for y in yereller})
                sonuc[dil] = {'ad': ad, 'yereller': yereller, 'reddedilen': red}
                break
            red.append(ad)
        else:
            sonuc[dil] = {'ad': None, 'yereller': yereller, 'reddedilen': red}
    print(json.dumps(sonuc, ensure_ascii=False, indent=1))
    kalan = [d for d, s in sonuc.items() if s['ad'] is None]
    if kalan:
        sys.exit(f'aday kalmadı: {kalan}')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--kuru', action='store_true')
    ap.add_argument('--oku', action='store_true')
    ap.add_argument('--dene', metavar='adaylar.json')
    a = ap.parse_args()
    if a.kuru:
        hedef = adlar()
        print(json.dumps(hedef, ensure_ascii=False, indent=1))
        print(f'kuru: {len(hedef)} yerel ad, yazılmadı')
        return
    tok = jeton()
    info = acik_info(tok)
    if a.oku:
        geri = {y: l['attributes'].get('name') for y, l in mevcut(tok, info).items()}
        print(json.dumps(geri, ensure_ascii=False, indent=1))
        print(f'okundu: {len(geri)} yerel (appInfo {info}); istenen {len(DILLER)}, eksik {sorted(set(DILLER) - set(geri))}')
        return
    if a.dene:
        dene(tok, info, json.load(open(a.dene, encoding='utf-8')))
        return
    hedef = adlar()
    var = mevcut(tok, info)
    for yerel, ad in hedef.items():
        if yaz(tok, info, var, yerel, ad) != 'ok':
            sys.exit(f'{yerel} "{ad}": ad başka hesapta kullanılıyor (409); --dene ile başka aday seçin')
    geri_oku(tok, info, hedef)
    print(f'yazıldı ve geri okundu: {len(hedef)} yerel ad (appInfo {info})')


if __name__ == '__main__':
    main()
