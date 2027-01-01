"""App Store mağaza metinleri (belgeler/MAGAZA_METINLERI.md) denetimi; Systolo uygulama/test/magaza_metinleri_test.dart
kalıbı. Metin, mağazaya yazacak aracın ürettiği yükten okunur (uygulama/arac/magaza_metin.py --dok): test ile araç
aynı ayrıştırıcıyı görür. Ağa çıkmaz.

Sınırlar: (a) okundu 16.12.2026, kaynak Systolo belgeler/MAGAZA_METINLERI.md'deki okunmuş satır:
developer.apple.com/help/app-store-connect/reference/app-information/app-information (ad 2-30, alt başlık ≤30 karakter)
ve .../platform-version-information (tanıtım ≤170, açıklama ≤4000 karakter, anahtar sözcükler ≤100 BAYT UTF-8, sürüm
notu ilk sürümde mağazada yok). Bu oturumda (18.12.2026) Apple sayfası yeniden okunmadı.
Karakter = Unicode kod noktası; metinde BMP dışı karakter (emoji) reddedilir ki UTF-16 birimiyle sayım da aynı çıksın.
"""
import json, os, re, subprocess, sys, tempfile
KOK = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
os.chdir(KOK)
sys.path.insert(0, os.path.join(KOK, "uygulama", "arac"))

AD_EN_AZ, AD_EN_COK, ALT_BASLIK, TANITIM, ACIKLAMA, ANAHTAR_BAYT = 2, 30, 30, 170, 4000, 100
ACIKLAMA_EN_AZ = 400  # seçildi: yarım kalmış açıklamayı yakalar
ON_EK = "Umi: "
GIZLILIK = "https://littlehazelnut.com/umi/gizlilik/"
DESTEK = "https://littlehazelnut.com/umi/destek/"
EULA = "https://www.apple.com/legal/internet-services/itunes/dev/stdeula/"
ALANLAR = {"name", "subtitle", "promotionalText", "keywords", "description"}
ARAC = os.path.join("uygulama", "arac", "magaza_metin.py")
MD = os.path.join("belgeler", "MAGAZA_METINLERI.md")

# Adlar App Store Connect'ten geri okundu (18.12.2026, appstore_ad.py --dene / --oku; appInfo c812aeaf-…). Belgedeki
# ad bununla aynı olmalı: ad değişecekse önce `appstore_ad.py --dene` ile mağazada denenir, sonra burası güncellenir.
AD_ASC = {
    "en-US": "Umi: Ingredient Checker", "tr": "Umi: İçindekiler Analizi", "de-DE": "Umi: Inhaltsstoff-Check",
    "es-ES": "Umi: Lector de Ingredientes", "es-MX": "Umi: Lector de Ingredientes",
    "fr-FR": "Umi: Analyse des ingrédients", "it": "Umi: Analisi Ingredienti",
    "pt-PT": "Umi: Análise de Ingredientes", "pt-BR": "Umi: Leitor de Ingredientes", "ru": "Umi: Анализ состава",
    "pl": "Umi: Analiza składu", "ja": "Umi: 成分チェッカー", "ko": "Umi: 성분 분석", "zh-Hans": "Umi: 成分查询",
    "zh-Hant": "Umi: 成分查詢", "id": "Umi: Cek Komposisi", "vi": "Umi: Kiểm tra thành phần",
    "th": "Umi: ตรวจส่วนผสม", "ar-SA": "Umi: فاحص المكونات", "hi": "Umi: सामग्री जाँच",
}

# Sözcük arası boşluk kullanmayan yazılar: anahtar sözcük israfı alt dizeyle aranır.
BITISIK = {"ja", "ko", "zh_Hans", "zh_Hant", "th"}
# Yasak sözcüğün alt dize olarak arandığı diller (bitişik yazı, önek alan yazı, bileşik sözcük); ötekilerde sözcük başı.
ALT_DIZE = BITISIK | {"ar", "hi", "de"}

# Kapı A-BASKA-MAGAZA ile aynı kalıp (~/Documents/Claude_Yedek/yayin_kapisi/kapi.py BASKA_MAGAZA; App Review 2.3.10):
# başka mağaza/platform adı ve satır başı Markdown başlığı.
BASKA_MAGAZA = re.compile(r"google\s?play|play\s?store|play\s?console|android|galaxy\s?store|appgallery|^#{1,6} .*",
                          re.I | re.M)
# Fiyat metne yazılmaz (mağazada görünür; yazılırsa değişince yanlış kalır): para simgesi, kuruşlu sayı, para kodu,
# "ücretsiz" ve karşılıkları.
FIYAT = re.compile(r"[$€£¥₺₹₩₽]|\b\d+[.,]\d{2}\b|\b(USD|EUR|TRY)\b")
BEDAVA = ["free", "ücretsiz", "bedava", "kostenlos", "gratis", "gratuit", "gratuito", "grátis", "бесплатн", "darmow",
          "bezpłatn", "無料", "무료", "免费", "免費", "miễn phí", "ฟรี", "مجان", "मुफ़्त", "मुफ्त", "निःशुल्क"]

# Uygulamada olmayan şeyler (CLAUDE.md, YOL_HARITASI.md: helal A-05 ve Nutri-Score U-10 yapılmadı, diyet profilleri
# U-08 yok) ve başka uygulamanın adı (App Review 2.3.7). Dile bağımsız parçalar.
OLMAYAN = ["halal", "helal", "حلال", "ハラール", "ハラル", "할랄", "清真", "हलाल", "ฮาลาล", "nutri-score", "nutriscore",
           "keto", "yuka", "inci beauty", "think dirty", "codecheck", "icloud", "apple watch", "chatgpt"]

# Onay sözü ve skor/puan iddiası (değişmez karar: uygulama asla "güvenli/uygun" demez, skor yok). Dil başına; İngilizce
# liste her dilde de aranır (Latin harfli araya girmiş sözcük).
YASAK = {
    "en": ["safe", "unsafe", "healthy", "healthier", "harmless", "non-toxic", "nontoxic", "score", "rating", "rated",
           "grade", "points"],
    "tr": ["güvenli", "güvenilir", "sağlıklı", "zararsız", "uygun", "onaylı", "skor", "puan", "not ver"],
    "de": ["sicher", "unbedenklich", "gesund", "harmlos", "punktzahl", "bewertung", "benotung", "score"],
    "es": ["segur", "saludable", "inocu", "inofensiv", "puntuación", "puntaje", "calificación", "nota"],
    "fr": ["sûr", "sans danger", "sain", "inoffensi", "score", "notation", "note"],
    "it": ["sicur", "sano", "sana", "salutare", "innocu", "punteggio", "voto"],
    "pt": ["segur", "saudáve", "inofensiv", "inócu", "pontuação", "classificação", "nota"],
    "pt_BR": ["segur", "saudáve", "inofensiv", "inócu", "pontuação", "classificação", "nota"],
    "ru": ["безопасн", "безвредн", "полезн", "здоров", "рейтинг", "балл", "оценк"],
    "pl": ["bezpieczn", "zdrow", "nieszkodliw", "punktacj", "ranking", "ocen"],
    "ja": ["安全", "安心", "健康", "ヘルシー", "無害", "スコア", "点数", "採点", "評価"],
    "ko": ["안전", "안심", "건강", "무해", "점수", "평점", "등급"],
    "zh_Hans": ["安全", "放心", "健康", "无害", "评分", "打分", "分数"],
    "zh_Hant": ["安全", "放心", "健康", "無害", "評分", "打分", "分數"],
    "id": ["aman", "sehat", "tidak berbahaya", "skor", "peringkat"],
    "vi": ["an toàn", "lành mạnh", "vô hại", "điểm số", "chấm điểm", "xếp hạng"],
    "th": ["ปลอดภัย", "สุขภาพดี", "ไม่เป็นอันตราย", "คะแนน", "เกรด"],
    "ar": ["آمن", "أمان", "مأمون", "صحي", "غير ضار", "تقييم", "درجة", "نقاط"],
    "hi": ["सुरक्षित", "स्वस्थ", "सेहतमंद", "हानिरहित", "स्कोर", "रेटिंग", "अंक"],
}

# Anahtar sözcükte bayt harcayan genel sözcükler ("app" ve karşılıkları) ve uygulamanın adı.
GENEL = ["app", "apps", "application", "umi", "uygulama", "anwendung", "aplicación", "aplicacion", "applicazione",
         "aplicativo", "aplicação", "приложение", "aplikacja", "アプリ", "앱", "어플", "应用", "應用", "aplikasi",
         "ứng dụng", "แอป", "แอพ", "تطبيق", "ऐप", "एप"]

# Açıklamada aynen bulunması gereken uygulama adları ve cümleleri (i18n/<dil>.json; uygulamanın dillerinde aranır).
UYGULAMA_ADLARI = [
    "sayfa.baslik", "foto.cek", "barkod.dugme", "kayit.tur.gida", "kayit.tur.koz", "kayit.tur.tem",
    "gida.adi.gunluk", "eslesme.baslik", "besin.baslik", "nav.ansiklopedi", "profil.baslik",
    "kars.dugme", "kayit.baslik", "pay.dugme", "fa.ayar_baslik",
    "sayfa.aciklama",            # "… resmi kaynaklarla karşılaştırır; onay vermez."
    "ortak.onay_degil_etiket",   # "Bu bir onay değildir; etiketi kendiniz kontrol edin."
]
# Her dilde, çevrilmeden yazılan kaynak adları ("her bileşen hakkında bilineni kaynağıyla gösterir"); uygulamanın
# metinlerinde de geçmeli (i18n/en.json).
KAYNAK_ADLARI = ["EFSA", "IARC", "CosIng"]
# Uygulamada çevirisi olmayan dilde ana ekranların adı uygulamada göründüğü gibi (İngilizce) de yazılır: kullanıcı
# mağazada okuduğu adı uygulamada bulabilsin.
ANA_EKRANLAR = ["sayfa.baslik", "nav.ansiklopedi", "profil.baslik"]

# Dilin yazısı: alan yanlış dilin bölümüne konmuş ya da çevrilmeden bırakılmışsa yazıdan anlaşılır. Latin harfli
# diller birbirinden bu yolla AYIRT EDİLEMEZ (bilinen sınır: de ile tr'nin anahtar sözcükleri yer değiştirirse
# bu denetim görmez; yalnız aynı metnin iki dilde bulunması yakalanır).
YAZI = {"ru": "\u0400-\u04ff", "ko": "\uac00-\ud7a3", "ja": "\u3040-\u30ff", "zh_Hans": "\u4e00-\u9fff",
        "zh_Hant": "\u4e00-\u9fff", "th": "\u0e00-\u0e7f", "ar": "\u0600-\u06ff", "hi": "\u0900-\u097f"}
LATIN_DISI = re.compile("[\u0400-\u04ff\u0600-\u06ff\u0900-\u097f\u0e00-\u0e7f\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7a3]")

hata = 0
say = 0


def bak(ad, kosul):
    global hata, say
    say += 1
    if not kosul:
        hata += 1
        print("  HATA:", ad)
    return kosul


def kos(*arg):
    return subprocess.run([sys.executable, "-I"] + list(arg), capture_output=True, text=True, encoding="utf-8")


def kucuk(s, dil):
    """Küçük harf; Türkçede İ/I doğru karşılığa (yoksa BÜYÜK HARFLİ başlıktaki sözcük aramadan kaçar)."""
    if dil == "tr":
        s = s.replace("İ", "i").replace("I", "ı")
    return s.lower()


def gecer(metin, sozcuk, alt_dize):
    """sozcuk metinde geçiyor mu: alt dize ya da sözcük başı (öncesinde harf/rakam yok)."""
    if alt_dize:
        return sozcuk in metin
    return re.search(r"(?<!\w)" + re.escape(sozcuk), metin) is not None


def kok(t):
    """Latin çoğul eki kabaca atılır: 'additives' ile 'additive' aynı terim sayılır."""
    return t[:-1] if len(t) > 3 and t.endswith("s") else t


r = kos(ARAC, "--dok")
if r.returncode != 0:
    print("  HATA: magaza_metin.py --dok:", r.stderr.strip())
    print("magaza_metinleri: 1 HATA (ayrıştırılamadı)")
    sys.exit(1)
Y = json.loads(r.stdout)
apple = json.load(open("uygulama/arac/magaza_dilleri.json", encoding="utf-8"))["apple"]
dil_adlari = {k: v["ad"] for k, v in json.load(open("i18n/diller.json", encoding="utf-8"))["diller"].items()}
i18n = {d: json.load(open("i18n/%s.json" % d, encoding="utf-8")) for d in dil_adlari}
ozellik = json.load(open("uygulama/yayin_kapisi.json", encoding="utf-8"))["ozellikler"]

bak("yerel kümesi = magaza_dilleri.json", set(Y) == set(apple))
# Mağazaya yazılan privacyPolicyUrl/supportUrl (appstore_metin.py) ayrıştırıcıdaki sabitlerden gelir; açıklamadaki bağlantılarla aynı olmalı
import magaza_metin as _M  # noqa: E402
bak("magaza_metin.GIZLILIK açıklamadaki gizlilik bağlantısı", _M.GIZLILIK == GIZLILIK)
bak("magaza_metin.DESTEK açıklamadaki destek bağlantısı", _M.DESTEK == DESTEK)
import appstore_metin as _AM  # noqa: E402
_y = _AM.yuk()
bak("appstore_metin yükü her yerelde privacyPolicyUrl ve supportUrl taşıyor",
    set(_y) == set(apple) and all(v.get("privacyPolicyUrl") == GIZLILIK and v.get("supportUrl") == DESTEK for v in _y.values()))
bak("yasak sözcük listesi her dil için tanımlı (eksik: %s)" % sorted(set(apple.values()) - set(YASAK)),
    set(YASAK) == set(apple.values()))
bak("geri okunan ad tablosu her yerel için (fark: %s)" % sorted(set(AD_ASC) ^ set(apple)), set(AD_ASC) == set(apple))
# Koda bağlı iddia: metin "reklam yok, hesap yok" ve "Umi Premium isteğe bağlı satın alma" der. Durum değişirse önce metin güncellenir.
for k in ("satin_alma", "abonelik"):
    bak("uygulama/yayin_kapisi.json ozellikler.%s açık (metin Umi Premium'u anlatıyor)" % k, ozellik.get(k) is True)
for k in ("reklam", "hesap"):
    bak("uygulama/yayin_kapisi.json ozellikler.%s kapalı (metin 'yok' diyor; açıldıysa metni ve bu denetimi güncelle)" % k,
        ozellik.get(k) is False)
for k in UYGULAMA_ADLARI:
    for d in i18n:
        bak("i18n/%s.json %s var" % (d, k), isinstance(i18n[d].get(k), str) and i18n[d][k].strip() != "")
en_metin = json.dumps(i18n["en"], ensure_ascii=False)
for k in KAYNAK_ADLARI:
    bak("kaynak adı %s uygulamanın metinlerinde geçiyor (i18n/en.json)" % k, k in en_metin)

kaynak_yerel = next(y for y, d in apple.items() if d == "en")
for yerel, dil in apple.items():
    f = Y.get(yerel) or {}
    on = "%s (%s): " % (yerel, dil)
    if not bak(on + "alan kümesi %s (fark: %s)" % (sorted(ALANLAR), sorted(set(f) ^ ALANLAR)), set(f) == ALANLAR):
        continue
    bak(on + "sürüm notu ilk sürümde yok", "whatsNew" not in f)
    for a in sorted(ALANLAR):
        bak(on + a + " boş değil", f[a].strip() != "")
        bak(on + a + " BMP dışı karakter (emoji) yok", all(ord(c) <= 0xFFFF for c in f[a]))
        m = BASKA_MAGAZA.search(f[a])
        bak(on + a + ": başka mağaza adı / Markdown başlığı (%s)" % (m.group(0) if m else ""), m is None)
        m = FIYAT.search(f[a])
        bak(on + a + ": fiyat yazılmaz (%s)" % (m.group(0) if m else ""), m is None)
    ad, alt, tan, anh, ac = f["name"], f["subtitle"], f["promotionalText"], f["keywords"], f["description"]

    # --- Sınırlar (platformun birimiyle) ---
    bak(on + "ad %d karakter (%d-%d)" % (len(ad), AD_EN_AZ, AD_EN_COK), AD_EN_AZ <= len(ad) <= AD_EN_COK)
    bak(on + "alt başlık %d karakter (≤%d)" % (len(alt), ALT_BASLIK), len(alt) <= ALT_BASLIK)
    bak(on + "tanıtım %d karakter (≤%d)" % (len(tan), TANITIM), len(tan) <= TANITIM)
    bak(on + "açıklama %d karakter (≤%d)" % (len(ac), ACIKLAMA), len(ac) <= ACIKLAMA)
    bak(on + "açıklama çok kısa (%d < %d)" % (len(ac), ACIKLAMA_EN_AZ), len(ac) >= ACIKLAMA_EN_AZ)
    bayt = len(anh.encode("utf-8"))
    bak(on + "anahtar sözcükler %d bayt (≤%d bayt UTF-8; karakter değil)" % (bayt, ANAHTAR_BAYT), bayt <= ANAHTAR_BAYT)
    for a in ("name", "subtitle", "promotionalText", "keywords"):
        bak(on + a + " tek satır", "\n" not in f[a])

    # --- Ad: "Umi: <yerel karşılık>", mağazadan geri okunan kayıtla aynı ---
    bak(on + 'ad "%s" ile başlar ve yerel kısmı boş değil' % ON_EK, ad.startswith(ON_EK) and len(ad) > len(ON_EK) + 1)
    bak(on + 'ad App Store Connect\'ten geri okunanla aynı ("%s")' % AD_ASC.get(yerel), ad == AD_ASC.get(yerel))
    if dil != "en":
        bak(on + "ad yerel karşılıkla (İngilizce adın kopyası değil)", ad != Y[kaynak_yerel].get("name"))

    # --- Yapı eşitliği: her dilin açıklaması kaynak dille aynı satır ve madde sayısında ---
    kac = Y[kaynak_yerel].get("description", "")
    bak(on + "açıklama satır sayısı kaynak dille aynı (%d / %d)" % (ac.count("\n"), kac.count("\n")),
        ac.count("\n") == kac.count("\n"))
    madde = lambda s: sum(1 for x in s.split("\n") if x.startswith("• "))
    bak(on + "açıklama madde sayısı kaynak dille aynı (%d / %d)" % (madde(ac), madde(kac)), madde(ac) == madde(kac))
    bos = lambda s: [i for i, x in enumerate(s.split("\n")) if not x.strip()]
    bak(on + "açıklamada boş satırlar kaynak dille aynı yerde", bos(ac) == bos(kac))

    # --- Zorunlu bağlantılar: açıklamanın SON üç satırı, sırayla gizlilik, kullanım koşulları (EULA), destek ---
    son = [s for s in ac.split("\n") if s.strip()][-3:]
    for u, s in zip((GIZLILIK, EULA, DESTEK), son + [""] * 3):
        bak(on + "bağlantı açıklamanın sonunda ve bir kez: " + u, s.rstrip().endswith(u) and ac.count(u) == 1
            and len(s) > len(u) + 2)
    bak(on + "açıklamada başka bağlantı yok", len(re.findall(r"https?://", ac)) == 3)

    # --- Alan doğru dilin bölümünde: dilin yazısı var (Latin harfli dilde başka yazı yok), metin başka dilin kopyası değil ---
    for a in ("subtitle", "promotionalText", "keywords", "description"):
        if dil in YAZI:
            bak(on + a + ": dilin kendi yazısında harf var", re.search("[%s]" % YAZI[dil], f[a]) is not None)
        else:
            m = LATIN_DISI.search(f[a])
            bak(on + a + ": Latin harfli dilde başka yazı (%s)" % (m.group(0) if m else ""), m is None)
        ayni = sorted(y2 for y2, d2 in apple.items() if d2 != dil and (Y.get(y2) or {}).get(a) == f[a])
        bak(on + a + ": başka dilin metniyle aynı (çevrilmemiş ya da yanlış bölümde): %s" % ayni, not ayni)

    # --- Japonca ve Çince metinde tam genişlikli noktalama: CJK harfine bitişik ASCII , ; : ( ) yazım hatasıdır
    # (18.12.2026: elle yazılan tam genişlikli işaretler dosyaya ASCII olarak düşmüştü). Bağlantı satırının adresi hariç.
    if dil in ("ja", "zh_Hans", "zh_Hant"):
        cjk = "[\u3040-\u30ff\u4e00-\u9fff]"
        for a, v in (("promotionalText", tan), ("description", re.sub(r"https?://\S+", "", ac))):
            m = re.search("%s[,;:()]|[,;:()]%s" % (cjk, cjk), v)
            bak(on + a + ": CJK harfine bitişik ASCII noktalama (%s)" % (m.group(0) if m else ""), m is None)

    # --- Uygulamanın dili: her açıklama arayüz dillerini uygulamadaki adlarıyla tek satırda söyler ---
    bak(on + "açıklama uygulamanın dillerini söyler (%s aynı satırda)" % ", ".join(sorted(dil_adlari.values())),
        any(all(a in s for a in dil_adlari.values()) for s in ac.split("\n")))

    # --- Umi Premium: her dilde tek maddede, kaynak dille aynı satırda, yalnız açıklamada. Maddenin "tarama, uyarılar ve
    # kaynakları herkese açık" cümlesini (güvenlik uyarısı ücretli katmana konmaz) test okuyamaz; çeviride elle bakılır ---
    yer = lambda s: [i for i, x in enumerate(s.split("\n")) if "Umi Premium" in x and x.startswith("• ")]
    bak(on + "Umi Premium tek maddede, kaynak dille aynı satırda (%s / %s)" % (yer(ac), yer(kac)),
        len(yer(ac)) == 1 and yer(ac) == yer(kac) and ac.count("Premium") == 1)
    for a in ("name", "subtitle", "promotionalText", "keywords"):
        bak(on + a + ": Premium yalnız açıklamada anlatılır", "premium" not in f[a].lower())

    # --- Kaynak adları her dilde ---
    for k in KAYNAK_ADLARI:
        bak(on + "açıklamada kaynak adı %s" % k, k in ac)

    # --- Uygulamadaki adlar ve cümleler aynen (i18n; yalnız uygulamanın dillerinde) ---
    if dil in i18n:
        for k in UYGULAMA_ADLARI:
            v = i18n[dil].get(k)
            bak(on + 'açıklamada uygulamadaki "%s" (%s) aynen' % (v, k), isinstance(v, str) and v in ac)
    else:
        for k in ANA_EKRANLAR:
            v = i18n["en"].get(k)
            bak(on + 'çevirisiz dilde ana ekran adı uygulamadaki gibi: "%s" (%s)' % (v, k), isinstance(v, str) and v in ac)

    # --- Onay sözü, skor iddiası, "ücretsiz", uygulamada olmayan özellik: bütün alanlarda ---
    hepsi = kucuk("\n".join([ad, alt, tan, anh, ac]), dil)
    for w in YASAK.get(dil, []):
        bak(on + 'onay sözü / skor iddiası "%s"' % w, not gecer(hepsi, w, dil in ALT_DIZE))
    if dil != "en":
        for w in YASAK["en"]:
            bak(on + 'onay sözü / skor iddiası (İngilizce) "%s"' % w, not gecer(hepsi, w, False))
    for w in BEDAVA:
        bak(on + '"%s": fiyat bilgisi yazılmaz' % w, w not in hepsi)
    for w in OLMAYAN:
        bak(on + 'uygulamada olmayan / başka uygulama adı "%s"' % w, w not in hepsi)

    # --- Anahtar sözcük israfı ---
    ks = [kucuk(k, dil) for k in anh.split(",")]
    bak(on + "en az 4 anahtar sözcük", len(ks) >= 4)
    bak(on + "boş anahtar sözcük yok", all(k.strip() for k in ks))
    bak(on + "virgülden sonra / önce boşluk yok (bayt harcar)", all(k == k.strip() for k in ks))
    bak(on + "tekrarlı anahtar sözcük yok", len(set(ks)) == len(ks))
    baslik = kucuk("%s %s" % (ad, alt), dil)
    baslik_soz = {kok(s) for s in re.split(r"[\s:&,·\-/،、・]+", baslik) if s}
    gorulen = set()
    for k in ks:
        if dil in BITISIK:
            bak(on + 'anahtar "%s" ad/alt başlıkta zaten var' % k, k not in baslik)
            bak(on + 'anahtar "%s" başka bir anahtarın içinde (tekrar)' % k, not any(k != o and k in o for o in ks))
            bak(on + 'anahtar "%s" genel sözcük' % k, not any(g in k for g in GENEL))
            continue
        bak(on + 'anahtar "%s" ikiden uzun' % k, len(k) > 2)
        bak(on + 'anahtar "%s" genel sözcük' % k, k not in GENEL)
        for p in k.split(" "):
            bak(on + 'anahtar sözcük "%s" genel sözcük' % p, p not in GENEL)
            bak(on + 'anahtar sözcük "%s" ad/alt başlıkta zaten var' % p, kok(p) not in baslik_soz)
            bak(on + 'anahtar sözcük "%s" başka anahtarda da var (tekrar/çoğul)' % p, kok(p) not in gorulen)
            gorulen.add(kok(p))

# --- Ayrıştırıcı katı: biçim hatası sessizce kaybolmaz ---
kaynak = open(MD, encoding="utf-8").read()
tmp = tempfile.mkdtemp(prefix="umi_magaza")


def dok(icerik):
    yol = os.path.join(tmp, "m.md")
    open(yol, "w", encoding="utf-8").write(icerik)
    return kos(ARAC, "--dok", yol)


def reddeder(ad, icerik, ileti):
    assert icerik != kaynak, ad + ": deneme metni kaynakla aynı"
    r = dok(icerik)
    bak("ayrıştırıcı: %s reddedilir (çıkış %d, ileti: %s)" % (ad, r.returncode, r.stderr.strip()[:80]),
        r.returncode != 0 and ileti in r.stderr)


r = dok(kaynak + "\n## Notlar\n\nSerbest metin, alan başlığı olmadan.\n")
bak("ayrıştırıcı: dil bölümlerinden sonraki serbest not yükü değiştirmez", r.returncode == 0 and json.loads(r.stdout) == Y)
reddeder("dil dışında alan başlığı", kaynak + "\n## Notlar\n\n### keywords\nyanlış yer\n", "dil bölümünün dışında")
reddeder("yanlış yazılmış dil başlığının alanları", kaynak.replace("\n## de\n", "\n## dee\n", 1), "dil bölümünün dışında")
reddeder("aynı alan iki kez", kaynak.replace("### promo\n", "### promo\nx\n\n### promo\n", 1), "iki kez")
reddeder("bilinmeyen alan", kaynak.replace("### promo\n", "### promos\n", 1), "bilinmeyen alan")
reddeder("sürüm notu alanı (ilk sürümde yok)", kaynak.replace("### promo\n", "### whats-new\nİlk sürüm.\n\n### promo\n", 1),
         "bilinmeyen alan")
reddeder("aynı dil iki kez", kaynak + "\n## tr\n\n### name\nUmi: x\n", "iki kez")
i = kaynak.index("\n## tr\n")
j = kaynak.index("### keywords\n", i)
k = kaynak.index("### description\n", j)
reddeder("bir dilde eksik alan (alan kümesi kaynak dille aynı değil)", kaynak[:j] + kaynak[k:], "alan kümesi kaynak dilden")
reddeder("alan başlığından önce metin", kaynak.replace("\n## tr\n", "\n## tr\nbaşıboş satır\n", 1), "alan başlığından önce")
reddeder("ayraç yok", kaynak.replace("\n---\n", "\n", 1), "ayraç")

# --- Uygulamadaki bağlantılar (Profilim, Umi Premium) mağaza belgesindekiyle aynı adres (denetim IOS-02) ---
ortak = open(os.path.join("js", "arayuz_ortak.js"), encoding="utf-8").read()
bak("js/arayuz_ortak.js UMI_SAYFA adresleri mağazadakiyle aynı",
    'gizlilik:"%s"' % GIZLILIK in ortak and 'destek:"%s"' % DESTEK in ortak)

# --- Ad aracı: belgeden yalnız adı okur, aynı ayrıştırıcıyla; çakışma tanıma ---
r = kos(os.path.join("uygulama", "arac", "appstore_ad.py"), "--kuru")
kuru = json.loads(r.stdout[:r.stdout.rindex("}") + 1]) if r.returncode == 0 and "}" in r.stdout else None
bak("appstore_ad.py --kuru (ağsız) yükteki adları verir: %s" % r.stderr.strip()[:120],
    kuru == {y: f.get("name") for y, f in Y.items()})
arac_kaynak = open(os.path.join("uygulama", "arac", "appstore_ad.py"), encoding="utf-8").read()
# Alt başlık, açıklama, anahtar sözcükler ve tanıtım metni kullanıcı onayı olmadan mağazaya yazılmaz: ad aracı
# yalnız appInfoLocalizations.name yazar.
for w in ("subtitle", "appStoreVersionLocalizations", "promotionalText", "keywords", "description"):
    bak('appstore_ad.py "%s" alanına dokunmaz' % w, w not in arac_kaynak)
import appstore_ad  # noqa: E402
# 409 gövdesinin biçimi canlıda görülmedi (18.12.2026'da hiçbir aday reddedilmedi): tanıma kuralı doğrulanmadı.
bak("çakışma: 409 + DUPLICATE", appstore_ad.cakisma(409, {"errors": [{"code": "ENTITY_ERROR.ATTRIBUTE.INVALID.DUPLICATE"}]}))
bak("çakışma değil: 409 başka neden", not appstore_ad.cakisma(409, {"errors": [{"code": "STATE_ERROR", "detail": "x"}]}))
bak("çakışma değil: 403", not appstore_ad.cakisma(403, {"errors": [{"code": "DUPLICATE"}]}))

print("magaza_metinleri: %s (%d denetim, %d yerel, %d dil)"
      % ("tamam" if not hata else "%d HATA" % hata, say, len(apple), len(set(apple.values()))))
sys.exit(1 if hata else 0)
