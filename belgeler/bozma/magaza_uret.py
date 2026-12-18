#!/usr/bin/env python3
"""Mağaza metni denetiminin bozma yamaları → belgeler/bozma/magaza (testler: test/magaza_metinleri.py,
test/magaza_dilleri.py). Systolo belgeler/bozma/magaza_uret.py kalıbı. Her bozma bir kuralı çiğner; sınır bozmalarının
değeri sınırdan hesaplanır ve tam bir fazla olduğu doğrulanır. Kaynağa yazmaz; `git apply --check` ile uygulanabilirliği
sınar. Metin değişince yamalar bayatlar: yeniden üret.

    python3 belgeler/bozma/magaza_uret.py
    bash ~/.claude/skills/kanitli-yeniden-yapilanma/scripts/bozma-turu.sh \\
      -t "python3 test/magaza_metinleri.py && python3 test/magaza_dilleri.py" belgeler/bozma/magaza
"""
import difflib
import pathlib
import re
import shutil
import subprocess
import sys

KOK = pathlib.Path(__file__).resolve().parents[2]
MD = 'belgeler/MAGAZA_METINLERI.md'
KAPI = 'uygulama/yayin_kapisi.json'
HEDEF = KOK / 'belgeler' / 'bozma' / 'magaza'
# Sınırlar denetimdekiyle aynı (kaynak: test/magaza_metinleri.py başındaki okunmuş satır).
AD, ALT_BASLIK, TANITIM, ACIKLAMA, ANAHTAR_BAYT = 30, 30, 170, 4000, 100
GIZLILIK = 'https://littlehazelnut.com/umi/gizlilik/'
EULA = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/'


def alan(md, dil, ad):
    """(başlangıç, bitiş): dil bölümündeki alanın metni (sondaki boş satır hariç)."""
    b = re.search(r'(?m)^## %s\n' % re.escape(dil), md)
    assert b, dil
    son = re.search(r'(?m)^## ', md[b.end():])
    bitis = b.end() + son.start() if son else len(md)
    a = re.search(r'(?m)^### %s\n' % re.escape(ad), md[b.end():bitis])
    assert a, (dil, ad)
    bas = b.end() + a.end()
    s = re.search(r'(?m)^### ', md[bas:bitis])
    son_i = bas + s.start() if s else bitis
    return bas, bas + len(md[bas:son_i].rstrip('\n'))


def oku(md, dil, ad):
    b, s = alan(md, dil, ad)
    return md[b:s]


def yaz(md, dil, ad, yeni):
    b, s = alan(md, dil, ad)
    return md[:b] + yeni + md[s:]


def degistir(md, dil, ad, eski, yeni):
    t = oku(md, dil, ad)
    assert t.count(eski) == 1, (dil, ad, eski, t.count(eski))
    return yaz(md, dil, ad, t.replace(eski, yeni))


def dili_sil(md, dil):
    b = re.search(r'(?m)^## %s\n' % re.escape(dil), md)
    son = re.search(r'(?m)^## ', md[b.end():])
    return md[:b.start()] + (md[b.end() + son.start():] if son else '')


# --- Sınır bozmaları: değer sınırdan HESAPLANIR ve tam bir fazla olduğu doğrulanır. ---
def tasir(md, dil, ad, sinir):
    t = oku(md, dil, ad)
    y = t + 'x' * (sinir + 1 - len(t))
    assert len(y) == sinir + 1 and len(t) <= sinir
    return yaz(md, dil, ad, y)


def anahtar_tasir(md, dil):
    t = oku(md, dil, 'keywords')
    y = t + 'x' * (ANAHTAR_BAYT + 1 - len(t.encode('utf-8')))
    assert len(y.encode('utf-8')) == ANAHTAR_BAYT + 1 and len(y) <= ANAHTAR_BAYT, 'karakterle sayan test bunu kaçırır'
    return yaz(md, dil, 'keywords', y)


def aciklama_tasir(md, dil):
    t = oku(md, dil, 'description')
    ilk, kalan = t.split('\n', 1)
    y = ilk + ' ' + 'x' * (ACIKLAMA - len(t)) + '\n' + kalan  # satır düzeni ve bağlantılar aynı: yalnız sınır çiğnenir
    assert len(y) == ACIKLAMA + 1
    return yaz(md, dil, 'description', y)


def anahtar_degistir(md, dil, eski, yeni):
    """Bir anahtar sözcüğü başkasıyla değiştirir; bayt sınırı aşılmaz (sınanan kural sınır değil)."""
    ks = oku(md, dil, 'keywords').split(',')
    assert ks.count(eski) == 1, (dil, eski, ks)
    y = ','.join(yeni if k == eski else k for k in ks)
    assert len(y.encode('utf-8')) <= ANAHTAR_BAYT, (dil, len(y.encode('utf-8')))
    return yaz(md, dil, 'keywords', y)


def anahtara_alt_baslik_sozcugu(md, dil):
    """Son anahtar sözcüğün yerine alt başlıkta geçen bir sözcük (israf); bayt sınırı aşılmaz."""
    ks = oku(md, dil, 'keywords').split(',')
    for w in re.split(r'[\s:&,·\-]+', oku(md, dil, 'subtitle').lower()):
        y = ','.join(ks[:-1] + [w])
        if len(w) > 2 and w not in ks and len(y.encode('utf-8')) <= ANAHTAR_BAYT:
            return yaz(md, dil, 'keywords', y)
    raise AssertionError(dil)


def anahtara_bosluk(md, dil):
    t = oku(md, dil, 'keywords')
    y = t.replace(',', ', ', 1)
    assert len(y.encode('utf-8')) <= ANAHTAR_BAYT, 'bayt sınırı değil boşluk kuralı sınanmalı'
    return yaz(md, dil, 'keywords', y)


def satir_tasi(md, dil, icerir, sonrasina):
    """Açıklamada `icerir` geçen satırı, `sonrasina` geçen satırın hemen altına taşır."""
    s = oku(md, dil, 'description').split('\n')
    i = [k for k, x in enumerate(s) if icerir in x]
    j = [k for k, x in enumerate(s) if sonrasina in x]
    assert len(i) == 1 and len(j) == 1, (dil, icerir, len(i), sonrasina, len(j))
    satir = s.pop(i[0])
    s.insert(s.index(next(x for x in s if sonrasina in x)) + 1, satir)
    return yaz(md, dil, 'description', '\n'.join(s))


def satir_sil(md, dil, icerir):
    s = oku(md, dil, 'description').split('\n')
    i = [k for k, x in enumerate(s) if icerir in x]
    assert len(i) == 1, (dil, icerir, len(i))
    s.pop(i[0])
    return yaz(md, dil, 'description', '\n'.join(s))


def alan_blogu(md, dil, ad):
    """(başlangıç, bitiş): alan başlığı satırından sonraki başlığa kadar bütün blok."""
    b, s = alan(md, dil, ad)
    bas = md.rfind('### ' + ad + '\n', 0, b)
    assert bas >= 0
    son = s + len(md[s:]) - len(md[s:].lstrip('\n'))
    return bas, son


def alani_dil_disina_tasi(md, dil, ad):
    """Alanı (başlığıyla) dil bölümünden çıkarıp dosya sonundaki serbest not bölümüne koyar."""
    bas, son = alan_blogu(md, dil, ad)
    blok = md[bas:son]
    return md[:bas] + md[son:].rstrip('\n') + '\n\n## Notlar\n\n' + blok.rstrip('\n') + '\n'


def alanlari_degis(md, d1, d2, ad):
    """İki dilin aynı alanını yer değiştirir (alan yanlış dilin bölümünde; alan kümesi bozulmaz)."""
    t1, t2 = oku(md, d1, ad), oku(md, d2, ad)
    assert t1 != t2
    return yaz(yaz(md, d1, ad, t2), d2, ad, t1)


def alan_ekle(md, dil, once, ad, metin):
    bas, _ = alan_blogu(md, dil, once)
    return md[:bas] + '### %s\n%s\n\n' % (ad, metin) + md[bas:]


def kapi_degistir(eski, yeni):
    def f(m):
        assert m.count(eski) == 1, (eski, m.count(eski))
        return m.replace(eski, yeni)
    return f


def uret(bozmalar):
    if HEDEF.exists():
        shutil.rmtree(HEDEF)
    HEDEF.mkdir(parents=True)
    for b in bozmalar:
        ad, kural, f = b[:3]
        dosya = b[3] if len(b) > 3 else MD
        eski = (KOK / dosya).read_text(encoding='utf-8')
        yeni = f(eski)
        assert yeni != eski, f'{ad}: bozma metni değiştirmedi'
        fark = ''.join(difflib.unified_diff(eski.splitlines(keepends=True), yeni.splitlines(keepends=True),
                                            'a/' + dosya, 'b/' + dosya))
        p = HEDEF / f'{ad}.patch'
        p.write_text(f'# kural: {MD}: {kural}\n{fark}', encoding='utf-8')
        r = subprocess.run(['git', 'apply', '--check', str(p)], cwd=KOK, capture_output=True, text=True)
        if r.returncode != 0:
            sys.exit(f'{ad}: yama uygulanamıyor: {r.stderr.strip()[:300]}')
    print(f'{len(bozmalar)} yama → {HEDEF.relative_to(KOK)}')


D = 'description'
BOZMALAR = [
    ('00-kontrol-dil-silindi', 'her mağaza dilinin bölümü vardır (19 dil / 20 yerel)', lambda m: dili_sil(m, 'hi')),
    # --- sınırlar ---
    ('01-ad-31', 'ad en çok 30 karakter', lambda m: tasir(m, 'ko', 'name', AD)),
    ('02-alt-baslik-31', 'alt başlık en çok 30 karakter', lambda m: tasir(m, 'de', 'subtitle', ALT_BASLIK)),
    ('03-tanitim-171', 'tanıtım metni en çok 170 karakter', lambda m: tasir(m, 'fr', 'promo', TANITIM)),
    ('04-anahtar-101-bayt-ru', 'anahtar sözcükler en çok 100 bayt UTF-8 (karakter değil)', lambda m: anahtar_tasir(m, 'ru')),
    ('05-aciklama-4001', 'açıklama en çok 4000 karakter', lambda m: aciklama_tasir(m, 'en')),
    # --- dil ve bölüm ---
    ('06-dil-silindi-ja', 'her mağaza dilinin bölümü vardır (ana pazar: Japonya)', lambda m: dili_sil(m, 'ja')),
    ('07-alan-dil-bolumu-disinda', 'alan başlığı yalnız dil bölümünün içinde yazılır',
     lambda m: alani_dil_disina_tasi(m, 'tr', 'keywords')),
    ('08-alan-baska-dilin-bolumunde', 'her alan kendi dilinin bölümündedir (dilin yazısı)',
     lambda m: alanlari_degis(m, 'tr', 'ru', 'keywords')),
    ('09-cevrilmemis-alan', 'her dilin metni o dilde yazılır; başka dilin kopyası değildir',
     lambda m: yaz(m, 'ar', 'promo', oku(m, 'en', 'promo'))),
    ('10-surum-notu-eklendi', 'sürüm notu ilk sürümde mağazada yok; alan kümesi her dilde kaynak dille aynı',
     lambda m: alan_ekle(m, 'pt', D, 'whats-new', 'Primeira versão.')),
    ('11-madde-eksik', 'her dilin açıklaması kaynak dille aynı satır ve madde düzeninde',
     lambda m: satir_sil(m, 'vi', 'So sánh hai sản phẩm')),
    # --- onay sözü, skor, fiyat, başka mağaza, olmayan özellik ---
    ('12-onay-sozu-safe', 'uygulama asla "safe" demez (onay sözü yasak)',
     lambda m: degistir(m, 'en', D, 'into plain facts.', 'into plain facts. Find out what is safe.')),
    ('13-onay-sozu-guvenli', 'uygulama asla "güvenli" demez (onay sözü yasak)',
     lambda m: degistir(m, 'tr', 'promo', 'Gıda, kozmetik, temizlik.', 'GÜVENLİ olanı seçin.')),
    ('14-onay-sozu-ja', 'onay sözü her dilde yasak (Japonca)',
     lambda m: degistir(m, 'ja', 'subtitle', '\u30e9\u30d9\u30eb\u3092\u8aad\u3080', '\u5b89\u5fc3\u30e9\u30d9\u30eb\u8aad\u307f')),
    ('15-skor-iddiasi', 'skor ya da puan iddiası yok',
     lambda m: degistir(m, 'de', D, 'mit der Quelle daneben.', 'mit der Quelle daneben und einem Score von 0 bis 100.')),
    ('16-anahtarda-healthy', 'onay sözü anahtar sözcüklerde de yasak', lambda m: anahtar_degistir(m, 'en', 'paraben', 'healthy')),
    ('17-fiyat-yazildi', 'fiyat metne yazılmaz (mağazada görünür)',
     lambda m: degistir(m, 'en', 'promo', 'No ads, no account.', 'No ads. Only $0.99.')),
    ('18-ucretsiz-yazildi', '"ücretsiz" ve karşılıkları yazılmaz',
     lambda m: degistir(m, 'tr', D, '• Reklam yok, hesap yok,', '• Ücretsiz, reklam yok, hesap yok,')),
    ('19-baska-magaza-adi', 'başka mağaza/platform adı metne girmez (App Review 2.3.10)',
     lambda m: degistir(m, 'tr', D, 'Umi tıbbi tavsiye vermez.', 'Umi tıbbi tavsiye vermez. Android sürümü yok.')),
    ('20-olmayan-ozellik-helal', 'uygulamada olmayan özellik (helal denetimi) yazılmaz',
     lambda m: anahtar_degistir(m, 'id', 'skincare', 'halal')),
    ('21-rakip-adi', 'başka uygulamanın adı metne girmez (App Review 2.3.7)',
     lambda m: degistir(m, 'fr', D, "Umi n'est pas un avis médical.", "Umi n'est pas un avis médical, contrairement à Yuka.")),
    ('22-markdown-basligi', 'satır başı Markdown başlığı metne girmez',
     lambda m: degistir(m, 'fr', D, '\nFAIT POUR VOUS\n', '\n# FAIT POUR VOUS\n')),
    ('23-satin-alma-acildi', '"satın alma yok" iddiası uygulama/yayin_kapisi.json ozellikler.satin_alma\'ya bağlı',
     kapi_degistir('"satin_alma": false', '"satin_alma": true'), KAPI),
    # --- bağlantılar ---
    ('24-gizlilik-baglantisi-yok', 'açıklamanın sonunda gizlilik bağlantısı her dilde bulunur',
     lambda m: degistir(m, 'ar', D, GIZLILIK, 'https://littlehazelnut.com/umi/')),
    ('25-eula-yok', 'açıklamanın sonunda kullanım koşulları (Apple standart EULA) bağlantısı her dilde bulunur',
     lambda m: degistir(m, 'ja', D, EULA, 'https://www.apple.com/legal/')),
    ('26-baglanti-sonda-degil', 'yasal bağlantılar açıklamanın son üç satırıdır',
     lambda m: satir_tasi(m, 'tr', EULA, 'Umi tıbbi tavsiye vermez.')),
    # --- anahtar sözcük israfı ---
    ('27-anahtarda-alt-baslik-sozcugu', 'ad ve alt başlıktaki sözcük anahtar sözcükte tekrarlanmaz',
     lambda m: anahtara_alt_baslik_sozcugu(m, 'pt')),
    ('28-anahtarda-ad-sozcugu-cjk', 'ja/ko/zh: ad ve alt başlıkta geçen dize anahtar sözcükte tekrarlanmaz (alt dize)',
     lambda m: anahtar_degistir(m, 'zh_Hans', '\u62a4\u80a4', '\u6210\u5206')),
    ('29-genel-sozcuk-app', 'genel sözcük (app ve karşılıkları) anahtar sözcük olmaz',
     lambda m: anahtar_degistir(m, 'en', 'gluten', 'app')),
    ('30-genel-sozcuk-uygulama', 'genel sözcük (app ve karşılıkları) anahtar sözcük olmaz (Türkçe)',
     lambda m: anahtar_degistir(m, 'tr', 'paraben', 'uygulama')),
    ('31-anahtar-tekrar-cogul', 'aynı terimin tekrarı ve çoğulu düşer',
     lambda m: anahtar_degistir(m, 'es', 'gluten', 'aditivo')),
    ('32-virgulden-sonra-bosluk', 'anahtar sözcükler virgülle, boşluksuz yazılır', lambda m: anahtara_bosluk(m, 'id')),
    ('33-anahtar-iki-harf', 'anahtar sözcük ikiden uzun olur', lambda m: anahtar_degistir(m, 'de', 'etikett', 'ei')),
    # --- uygulamadaki adlar, dil, kaynak ---
    ('34-uygulama-adi-degisti', 'ekran ve özellik adları i18n/en.json\'daki gibi aynen yazılır',
     lambda m: degistir(m, 'en', D, '• Read Label:', '• Label Reader:')),
    ('35-onay-degildir-cumlesi', '"bu bir onay değildir" uygulamadaki cümleyle aynen (i18n/tr.json ortak.onay_degil_etiket)',
     lambda m: degistir(m, 'tr', D, 'Bu bir onay değildir; etiketi kendiniz kontrol edin.', 'Bu bir onay değildir.')),
    ('36-dil-satiri-yok', 'çevirisi olmayan dilde açıklama uygulamanın Türkçe ve İngilizce olduğunu söyler',
     lambda m: degistir(m, 'de', D, 'Sprachen der App: English, Türkçe.', 'Sprachen der App: Deutsch.')),
    ('37-ana-ekran-adi-yok', 'çevirisiz dilde ana ekran adı uygulamada göründüğü gibi de yazılır',
     lambda m: degistir(m, 'pl', D, ' (w aplikacji: Read Label)', '')),
    ('38-kaynak-adi-yok', 'kaynak adları (EFSA, IARC, CosIng) her dilde yazılır',
     lambda m: degistir(m, 'ko', D, 'EFSA, IARC, ', 'EFSA, ')),
    # --- ad ---
    ('39-ad-kalibi-bozuk', 'ad "Umi: <yerel karşılık>" kalıbındadır',
     lambda m: degistir(m, 'pl', 'name', 'Umi: ', 'Umi - ')),
    ('40-ad-magazadakinden-farkli', 'belgedeki ad App Store Connect\'ten geri okunan adla aynıdır',
     lambda m: degistir(m, 'it', 'name', 'Analisi', 'Lettore')),
    # --- yazım ---
    ('41-emoji', 'BMP dışı karakter (emoji) yazılmaz; karakter sayımı kod noktasıyla',
     lambda m: degistir(m, 'en', 'promo', 'No ads, no account.', 'No ads, no account \U0001F642')),
    ('42-cjk-ascii-noktalama', 'Japonca/Çince metinde tam genişlikli noktalama (ASCII virgül değil)',
     lambda m: yaz(m, 'zh_Hans', D, oku(m, 'zh_Hans', D).replace('\uff0c', ',', 1))),
]

if __name__ == '__main__':
    uret(BOZMALAR)
