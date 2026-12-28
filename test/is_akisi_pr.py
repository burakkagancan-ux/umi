#!/usr/bin/env python3
"""İş akışlarında PR/sorun açma hatası yutulmaz (28.12.2026).

cosing.yml ve off.yml PR'ı `gh pr create ... || echo "Bu ay için PR zaten açık"` ile açıyordu: her hata (ör. "GitHub
Actions is not permitted to create or approve pull requests") bu iletiyle yutuldu, iş yeşil bitti ve Kasım-Aralık
2026 CosIng verisi PR'sız dalda kaldı. Kural: `gh pr create` / `gh issue create` komutu `|| echo`, `|| true` ya da
`|| :` ile bitmez; `gh pr create` içeren her iş akışı yalnız "already exists" durumunu geçirir ve öteki hatada
`exit 1` ile kırmızı biter.
Kullanım: python3 test/is_akisi_pr.py   (bozma turu: bir yml'de eski kalıbı geri koy, test düşmeli)
"""
import os
import re
import sys

KOK = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AKIS = os.path.join(KOK, '.github', 'workflows')
YUTAN = re.compile(r'\|\|\s*(echo\b|true\b|:\s*$)')


def komutlar(metin):
    """Satır sonu ters bölüyle süren komutları tek satırda birleştirir; tırnak içindeki çok satırlı gövdeyi de katar."""
    satirlar = metin.splitlines()
    i = 0
    while i < len(satirlar):
        s = satirlar[i]
        if re.search(r'gh (pr|issue) create', s):
            parca = [s]
            # komut, satırı \ ile bitmeyen ve açık tırnak bırakmayan ilk satırda biter
            while (parca[-1].rstrip().endswith('\\') or '\n'.join(parca).replace('\\"', '').count('"') % 2 == 1) and i + 1 < len(satirlar):
                i += 1
                parca.append(satirlar[i])
            yield i + 1, '\n'.join(parca)
        i += 1


def denetle(dosya_adi, metin):
    hatalar = []
    for satir, komut in komutlar(metin):
        son = komut.rstrip().splitlines()[-1]
        if YUTAN.search(son):
            hatalar.append(f'{dosya_adi}:{satir}: gh create hatası yutuluyor: {son.strip()}')
    if 'gh pr create' in metin:
        if 'already exists' not in metin:
            hatalar.append(f'{dosya_adi}: gh pr create var ama "already exists" ayrımı yok')
        if not re.search(r'::error::PR açılamadı[^\n]*exit 1', metin):
            hatalar.append(f'{dosya_adi}: PR açılamayınca iş kırmızı bitmiyor (::error:: ... exit 1 yok)')
    return hatalar


def main():
    hatalar, sayi = [], 0
    for ad in sorted(os.listdir(AKIS)):
        if not ad.endswith(('.yml', '.yaml')):
            continue
        with open(os.path.join(AKIS, ad), encoding='utf-8') as f:
            metin = f.read()
        if 'gh pr create' in metin or 'gh issue create' in metin:
            sayi += 1
        hatalar += denetle(ad, metin)
    # Kendini sınama: eski kalıp yakalanmalı, yeni kalıp geçmeli
    eski = 'gh pr create --base main --head "$dal" --title "x" \\\n  --body "a\n\nb" \\\n  || echo "Bu ay için PR zaten açık"\n'
    yeni = ('if ! c=$(gh pr create --base main --title "x" 2>&1); then\n  case "$c" in *"already exists"*) echo z ;;\n'
            '  *) echo "::error::PR açılamadı: $c"; exit 1 ;;\n  esac\nfi\n')
    if not any('yutuluyor' in h for h in denetle('ornek_eski', eski)):
        hatalar.append('kendini sınama: eski yutan kalıp yakalanmadı')
    if denetle('ornek_yeni', yeni):
        hatalar.append('kendini sınama: doğru kalıp hata verdi: ' + '; '.join(denetle('ornek_yeni', yeni)))
    for h in hatalar:
        print('HATA', h)
    print(f'{"tamam" if not hatalar else "DÜŞTÜ"}: {sayi} iş akışında gh create denetlendi, {len(hatalar)} hata')
    return 1 if hatalar else 0


if __name__ == '__main__':
    sys.exit(main())
