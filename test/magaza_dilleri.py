"""Mağaza dil kapsamı (uygulama/arac/magaza_dilleri.json; Systolo uygulama/test/magaza_dilleri_test.dart kalıbı).
Kural (kullanıcı kararı 12.11.2026, bütün uygulamalar): mağaza sayfası en az 18 dilde; küme = taban liste ∪ uygulamanın
dilleri. Alan sınırları ve metin kuralları test/magaza_metinleri.py'de."""
import json, os, re, sys
os.chdir(os.path.join(os.path.dirname(os.path.abspath(__file__)), ".."))

hata = 0
say = 0


def bak(ad, kosul):
    global hata, say
    say += 1
    if not kosul:
        hata += 1
        print("  HATA:", ad)


apple = json.load(open("uygulama/arac/magaza_dilleri.json", encoding="utf-8"))["apple"]
uygulama_dilleri = set(json.load(open("i18n/diller.json", encoding="utf-8"))["diller"])
# Taban liste: yayın kapısının A-DIL satırında aradığı 19 App Store yereli (okundu 18.12.2026:
# ~/Documents/Claude_Yedek/yayin_kapisi/kapi.py APPLE_DILLER). Depo dışındaki dosya CI'da yok, küme buraya yazıldı.
TABAN = {"en-US", "tr", "de-DE", "es-ES", "es-MX", "fr-FR", "it", "pt-BR", "ru", "ja", "ko", "zh-Hans", "zh-Hant",
         "id", "vi", "th", "pl", "ar-SA", "hi"}

bak("en az 18 mağaza yereli (%d)" % len(apple), len(apple) >= 18)
bak("en az 18 ayrı metin dili (%d)" % len(set(apple.values())), len(set(apple.values())) >= 18)
bak("taban listedeki her yerel var (eksik: %s)" % sorted(TABAN - set(apple)), TABAN <= set(apple))
bak("uygulamanın her dili mağazada (eksik: %s)" % sorted(uygulama_dilleri - set(apple.values())),
    uygulama_dilleri <= set(apple.values()))
bak("ana pazarlar var (hep global: ABD, Almanya, Japonya)", {"en-US", "de-DE", "ja"} <= set(apple))
# App Store yerel kodu biçimi: dil[-Bölge|-Yazı]; yanlış yazılan kod (en_US, zh-hans) mağazada 409 verir.
bak("yerel kod biçimi", all(re.fullmatch(r"[a-z]{2}(-[A-Z]{2}|-Han[st])?", y) for y in apple))

# Metin belgesindeki dil bölümleri = mağaza dilleri. Belge aracın ayrıştırıcısıyla okunur (ikinci ayrıştırıcı yok);
# dil adı olmayan `## ` başlığı serbest not bölümüdür, dil sayılmaz.
sys.path.insert(0, os.path.join("uygulama", "arac"))
import magaza_metin  # noqa: E402
try:
    md = list(magaza_metin.ayristir())
except SystemExit as e:
    md = []
    bak("belge ayrıştırılamadı: %s" % e, False)
bak("belgedeki dil bölümleri = mağaza dilleri (fark: %s)" % sorted(set(md) ^ set(apple.values())),
    set(md) == set(apple.values()))
bak("kaynak dil (ilk bölüm) İngilizce", md[:1] == ["en"])

print("magaza_dilleri: %s (%d denetim, %d yerel, %d dil)"
      % ("tamam" if not hata else "%d HATA" % hata, say, len(apple), len(set(apple.values()))))
sys.exit(1 if hata else 0)
