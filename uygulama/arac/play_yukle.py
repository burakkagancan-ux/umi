#!/usr/bin/env python3
"""Play'e .aab yükler ve bir ize koyar; sürüm notu play_metin.py yükünden, paket arac/magaza_derle_android.sh'ten.

    python3 -I uygulama/arac/play_yukle.py                             # kuru: yalnız yerel kapılar, ağa çıkmaz
    python3 -I uygulama/arac/play_yukle.py --iz alpha --commit         # yükle, ize koy, geri oku
    python3 -I uygulama/arac/play_yukle.py --iz internal --commit --taslak   # Play'de hiç yayını olmayan uygulama: sürüm taslak kalır
    python3 -I uygulama/arac/play_yukle.py --iz production --commit --uretim-onay   # herkese açılır; bayrak olmadan reddedilir
    python3 -I uygulama/arac/play_yukle.py --en-yuksek-kod             # yalnız okur

Kapılar: paketin sha256'sı belgeler/acilis_testi.ok ile aynı (yayın APK'sı öykünücüde açıldı) ve
belgeler/paket_kaynagi.txt'teki commit'ten beri pakete giren hiçbir kaynak değişmemiş.
Play'de aynı sha256'lı paket varsa yeniden yüklenmez.
"""
import argparse
import hashlib
import json
import os
import subprocess
import sys

BURA = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, BURA)
import play_sayfasi  # noqa: E402
from play_urunleri import PAKET, Play  # noqa: E402

KOK = os.path.dirname(os.path.dirname(BURA))
AAB = os.path.join(KOK, 'uygulama/android/app/build/outputs/bundle/release/app-release.aab')
ACILIS = os.path.join(KOK, 'belgeler/acilis_testi.ok')
KAYNAK = os.path.join(KOK, 'belgeler/paket_kaynagi.txt')
# Pakete giren kaynaklar: bunlardan biri paketin commit'inden sonra değiştiyse paket eskidir.
GIREN = ['js', 'css', 'fonts', 'data', 'i18n', 'ocr.html', 'ansiklopedi.html', 'yontem.html', 'index.html', 'tema.css', 'uygulama/android',
         'uygulama/hazirla.mjs', 'uygulama/package.json', 'uygulama/package-lock.json', 'uygulama/capacitor.config.json']
YUKLE = f'https://androidpublisher.googleapis.com/upload/androidpublisher/v3/applications/{PAKET}'


def ozet(yol):
    with open(yol, 'rb') as f:
        return hashlib.sha256(f.read()).hexdigest()


def ilk_sozcukler(yol):
    return open(yol, encoding='utf-8').read().split() if os.path.exists(yol) else []


def engeller(sha, acilis, kaynak, degisen):
    """Yüklemeyi durduran nedenler; boşsa yüklenebilir. degisen(commit) → o commit'ten beri değişen paket kaynakları."""
    h = []
    if acilis[:1] != [sha]:
        h.append(f'paket açılış testinden geçmedi (sha {sha[:12]}, kayıt {(acilis or ["yok"])[0][:12]})')
    if kaynak[:1] != [sha] or len(kaynak) < 2:
        h.append(f'paketin hangi commit\'ten derlendiği bilinmiyor (kayıt {(kaynak or ["yok"])[0][:12]})')
    else:
        d = degisen(kaynak[1])
        if d:
            h.append(f'paket eski: {kaynak[1][:8]} sonrası değişen {len(d)} dosya, ilki {d[0]}')
    return h


def git_degisen(commit):
    r = subprocess.run(['git', '-C', KOK, 'diff', '--name-only', commit, '--', *GIREN], capture_output=True, text=True)
    return r.stdout.split('\n')[:-1] if r.returncode == 0 else [f'(commit okunamadı: {commit})']


def surum_govdesi(kod, durum, metin):
    return {'versionCodes': [str(kod)], 'status': durum,
            'releaseNotes': [{'language': k, 'text': m['whatsNew']} for k, m in metin.items()]}


def en_yuksek_kod(p):
    """Play'deki en büyük sürüm kodu; uygulama kaydı daha açılmadıysa (404) 0. Başka her hata durdurur."""
    d, e = p.cagir('POST', '/edits', {})
    if d == 404:
        return 0
    if d >= 300:
        sys.exit(f'POST /edits: {d} {json.dumps(e, ensure_ascii=False)[:500]}')
    e = e['id']
    try:
        return max([b['versionCode'] for b in p.tamam('GET', f'/edits/{e}/bundles').get('bundles', [])] or [0])
    finally:
        p.cagir('DELETE', f'/edits/{e}')


def paketi_koy(p, edit, sha, yol):
    for b in p.tamam('GET', f'/edits/{edit}/bundles').get('bundles', []):
        if b.get('sha256') == sha:
            print(f'paket Play\'de var (sürüm kodu {b["versionCode"]}), yeniden yüklenmiyor')
            return b['versionCode']
    with open(yol, 'rb') as f:
        d, b = p.ham('POST', f'{YUKLE}/edits/{edit}/bundles?uploadType=media', f.read(), 'application/octet-stream', 900)
    if d >= 300 or b.get('sha256') != sha:
        sys.exit(f'yükleme: {d} {json.dumps(b, ensure_ascii=False)[:500]}')
    return b['versionCode']


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--commit', action='store_true')
    ap.add_argument('--taslak', action='store_true')
    ap.add_argument('--iz', choices=['internal', 'alpha', 'production'], default='alpha')
    ap.add_argument('--uretim-onay', action='store_true', help='üretim izine yazmak için ayrıca gerekir')
    ap.add_argument('--en-yuksek-kod', action='store_true')
    a = ap.parse_args()
    if a.iz == 'production' and a.commit and not a.uretim_onay:
        ap.error('üretim izi sürümü herkese açar: --uretim-onay gerekir')
    if a.en_yuksek_kod:
        print(en_yuksek_kod(Play()))
        return
    if not os.path.exists(AAB):
        sys.exit(f'paket yok: {AAB}. Önce: npm --prefix uygulama run android-paket')
    sha = ozet(AAB)
    h = engeller(sha, ilk_sozcukler(ACILIS), ilk_sozcukler(KAYNAK), git_degisen)
    if h:
        sys.exit('\n'.join('REDDEDİLDİ: ' + x for x in h))
    metin = play_sayfasi.metinler()
    if not a.commit:
        print(f'kuru: kapılar geçti (sha {sha[:12]}), {len(metin)} dilde sürüm notu; yükleme --commit ile')
        return
    p = Play()
    durum = 'draft' if a.taslak else 'completed'
    edit = p.tamam('POST', '/edits', {})['id']
    try:
        kod = paketi_koy(p, edit, sha, AAB)
        p.tamam('PUT', f'/edits/{edit}/tracks/{a.iz}',
                {'track': a.iz, 'releases': [surum_govdesi(kod, durum, metin)]})
        p.tamam('POST', f'/edits/{edit}:commit')
        edit = None
    finally:
        if edit:
            p.cagir('DELETE', f'/edits/{edit}')
    e = p.tamam('POST', '/edits', {})['id']
    try:
        r = p.tamam('GET', f'/edits/{e}/tracks/{a.iz}').get('releases', [])
    finally:
        p.cagir('DELETE', f'/edits/{e}')
    print(f'{a.iz} izi geri okundu:', [(x.get('versionCodes'), x.get('status'), len(x.get('releaseNotes', []))) for x in r])
    if not any(x.get('versionCodes') == [str(kod)] and x.get('status') == durum for x in r):
        sys.exit(f'{a.iz} izinde sürüm {kod} ({durum}) yok')


if __name__ == '__main__':
    main()
