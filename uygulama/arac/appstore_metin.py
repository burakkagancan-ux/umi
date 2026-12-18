#!/usr/bin/env python3
"""App Store Connect'e mağaza metnini yazar: alt başlık (appInfoLocalization) ile açıklama, anahtar sözcükler ve tanıtım metni
(düzenlenebilir sürümün appStoreVersionLocalization'ı), gizlilik (privacyPolicyUrl) ve destek (supportUrl) bağlantısı. Kaynak YALNIZ magaza_metin.py yükü (tek ayrıştırıcı, gözlem 0227);
ad appstore_ad.py'nin işi, burada yazılmaz. whatsNew ilk sürümde mağazada yok, atlanır.

    python3 -I uygulama/arac/appstore_metin.py --kuru   # ağsız: yazılacak yükü döker
    python3 -I uygulama/arac/appstore_metin.py          # yazar, sonra API'den geri okuyup yükle karşılaştırır

Durum kaynağı API'nin geri okumasıdır, yazma çağrısının dönüşü değil. Fark varsa sıfır dışı çıkar.
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import appstore_ad as A  # noqa: E402  (jeton, istek, ok, acik_info, mevcut)
import magaza_metin as M  # noqa: E402

SURUM_ALAN = ('description', 'keywords', 'promotionalText')
INFO_ALAN = ('subtitle', 'privacyPolicyUrl')
SURUM_YAZ = SURUM_ALAN + ('supportUrl',)
ACIK_SURUM = {'PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED', 'INVALID_BINARY'}


def yuk():
    out = {}
    for yerel, f in M.yuk(M.ayristir()).items():
        if not f.get('description'):
            sys.exit(f'{yerel}: açıklama boş (magaza_metin.py yükü eksik)')
        out[yerel] = {'subtitle': f.get('subtitle', ''), 'privacyPolicyUrl': M.GIZLILIK,
                      **{a: f.get(a, '') for a in SURUM_ALAN}, 'supportUrl': M.DESTEK}
    return out


def acik_surum(tok):
    app = A.ok(tok, 'GET', '/v1/apps', **{'filter[bundleId]': A.PAKET})['data'][0]['id']
    sur = A.ok(tok, 'GET', f'/v1/apps/{app}/appStoreVersions', **{'filter[platform]': 'IOS', 'limit': 20})['data']
    acik = [s for s in sur if s['attributes'].get('appStoreState') in ACIK_SURUM]
    if len(acik) != 1:
        sys.exit('düzenlenebilir tek sürüm yok: ' + json.dumps([(s['attributes']['versionString'], s['attributes'].get('appStoreState')) for s in sur]))
    return acik[0]['id'], acik[0]['attributes']['versionString']


def surum_yerel(tok, sid):
    return {l['attributes']['locale']: l for l in A.ok(tok, 'GET', f'/v1/appStoreVersions/{sid}/appStoreVersionLocalizations', limit=200)['data']}


def yaz(tok, hedef):
    info = A.acik_info(tok)
    sid, surum = acik_surum(tok)
    ai, sv = A.mevcut(tok, info), surum_yerel(tok, sid)
    eksik = sorted(set(hedef) - set(ai))
    if eksik:
        sys.exit(f'appInfoLocalization yok (önce appstore_ad.py): {eksik}')
    for yerel, f in hedef.items():
        A.ok(tok, 'PATCH', f'/v1/appInfoLocalizations/{ai[yerel]["id"]}',
             {'data': {'type': 'appInfoLocalizations', 'id': ai[yerel]['id'], 'attributes': {a: f[a] for a in INFO_ALAN}}})
        at = {a: f[a] for a in SURUM_YAZ}
        if yerel in sv:
            A.ok(tok, 'PATCH', f'/v1/appStoreVersionLocalizations/{sv[yerel]["id"]}',
                 {'data': {'type': 'appStoreVersionLocalizations', 'id': sv[yerel]['id'], 'attributes': at}})
        else:
            A.ok(tok, 'POST', '/v1/appStoreVersionLocalizations', {'data': {
                'type': 'appStoreVersionLocalizations', 'attributes': {'locale': yerel, **at},
                'relationships': {'appStoreVersion': {'data': {'type': 'appStoreVersions', 'id': sid}}}}})
        print(f'yazıldı {yerel}', flush=True)
    return info, sid, surum


def geri_oku(tok, info, sid, hedef):
    ai, sv = A.mevcut(tok, info), surum_yerel(tok, sid)
    fark = []
    for yerel, f in hedef.items():
        g = {a: (ai.get(yerel) or {}).get('attributes', {}).get(a) or '' for a in INFO_ALAN}
        g.update({a: ((sv.get(yerel) or {}).get('attributes', {}).get(a) or '') for a in SURUM_YAZ})
        for a, v in f.items():
            if g[a].strip() != v.strip():
                fark.append((yerel, a, len(g[a]), len(v)))
    return fark


def main():
    hedef = yuk()
    if '--kuru' in sys.argv:
        print(json.dumps(hedef, ensure_ascii=False, indent=1))
        return
    tok = A.jeton()
    info, sid, surum = yaz(tok, hedef)
    fark = geri_oku(A.jeton(), info, sid, hedef)
    if fark:
        sys.exit(f'geri okumada fark (yerel, alan, canlı uzunluk, beklenen uzunluk): {fark}')
    print(f'tamam: sürüm {surum}, {len(hedef)} yerel, {", ".join(INFO_ALAN + SURUM_YAZ)} geri okundu, fark yok')


if __name__ == '__main__':
    main()
