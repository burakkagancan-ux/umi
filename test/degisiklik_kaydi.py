"""Değerlendirme değişiklik kaydı (degisiklik_kaydi.py, INC-11), geçici kopyada: ekranda görünen kozmetik rengi (K3 listesi ve
INCI bayrağıyla yükselen) kayıtsız değişemez; eski bir kayıt satırı aynı renk geçişinin sonraki tekrarını karşılamaz."""
import json, os, shutil, subprocess, sys, tempfile
KOK = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
hata = 0


def bekle(ad, kosul, ek=""):
    global hata
    print(("  tamam: " if kosul else "  HATA: ") + ad + ("" if kosul else "  " + str(ek)[:500]))
    hata += 0 if kosul else 1


d = tempfile.mkdtemp()
for f in ("degisiklik_kaydi.py", "kozmetik_renk.js"):
    if os.path.exists(os.path.join(KOK, f)):
        shutil.copy(os.path.join(KOK, f), d)
shutil.copytree(os.path.join(KOK, "js"), os.path.join(d, "js"))
for k, fs in (("data", ("e_kodlari.json", "kozmetik.json", "kozmetik_inci.json", "temizlik.json")), ("kaynak", ("renk_anlik.tsv", "degisiklik_kaydi.tsv"))):
    os.mkdir(os.path.join(d, k))
    for f in fs:
        shutil.copy(os.path.join(KOK, k, f), os.path.join(d, k))
KAYIT, KOZ, GIDA = (os.path.join(d, *p) for p in (("kaynak", "degisiklik_kaydi.tsv"), ("data", "kozmetik.json"), ("data", "e_kodlari.json")))
KAYNAK_KOZ = open(KOZ, encoding="utf-8").read()


def kos(*a):
    r = subprocess.run([sys.executable, "degisiklik_kaydi.py"] + list(a), cwd=d, capture_output=True, text=True)
    return r.returncode, r.stdout + r.stderr


def yaz_json(p, j):
    with open(p, "w", encoding="utf-8") as f:
        json.dump(j, f, ensure_ascii=False)


def kayit_ekle(*satirlar, basa=False):
    s = open(KAYIT, encoding="utf-8").read().rstrip("\n").split("\n")
    i = next(n for n, x in enumerate(s) if not x.startswith("#")) if basa else len(s)
    s[i:i] = ["\t".join(x) for x in satirlar]
    with open(KAYIT, "w", encoding="utf-8") as f:
        f.write("\n".join(s) + "\n")


def satir(tur, kim, eski, yeni):
    return ("22.12.2026", tur, kim, eski, yeni, "sınama", "sınama", "-")


def renk(kod, yeni):
    j = json.load(open(GIDA, encoding="utf-8"))
    for i in j["ingredients"]:
        if i["id"] == kod:
            i["risk_level"] = yeni
    yaz_json(GIDA, j)


# 0. Başlangıç depodaki anlık dosya değil, kopyanın kendi verisidir: aylık cosing.yml bu testi PR açmadan önce koşar; AB bir rengi
# değiştirdiyse kayıt satırı henüz yoktur, bunu PR açıklaması söyler. Depodaki hâli test.yml'in kendi adımı denetler.
kod, m = kos()
bekle("denetim çalışır (temiz ya da KAYIT YOK)", kod == 0 or kod == 1 and "KAYIT YOK" in m, m)
j = json.loads(KAYNAK_KOZ)
madde = next(e for e in j["entries"] if e["level"] != "red")
madde["level"] = "red"
KAYNAK_KOZ = json.dumps(j, ensure_ascii=False)
yaz_json(KOZ, j)
os.remove(os.path.join(d, "kaynak", "renk_anlik.tsv"))
bekle("anlık dosya veriden kurulur", kos("--guncelle")[0] == 0 and kos()[0] == 0, kos()[1])

# 1. K3 listesine kazara eklenen ad (gen_kozmetik.py'nin kozmetik_k3.tsv'den ürettiği "watch" alanı): ALLANTOIN bilgi -> turuncu
koz = json.loads(KAYNAK_KOZ)
turuncu = next(w for w in koz["watch"] if koz["meta"]["watch_lists"][w["list"]]["level"] == "orange")
turuncu["inci"].append("ALLANTOIN")
yaz_json(KOZ, koz)
kod, m = kos()
bekle("K3 satırıyla değişen görünen renk: KAYIT YOK ve çıkış 1", kod == 1 and "KAYIT YOK kozmetik inci:ALLANTOIN: - → orange" in m, m)
kod, _ = kos("--guncelle")
bekle("kayıtsız --guncelle yazmaz", kod == 1)
kayit_ekle(satir("kozmetik", "inci:ALLANTOIN", "-", "orange"))
bekle("kayıt yazılınca --guncelle geçer", kos("--guncelle")[0] == 0 and kos()[0] == 0, kos()[1])

# 2. INCI bayrağının rengi değişirse (kozmetik.json meta.inci_flag_levels)
koz["meta"]["inci_flag_levels"] = {k: "red" for k in koz["meta"]["inci_flag_levels"]}
yaz_json(KOZ, koz)
kod, m = kos()
bekle("INCI bayrağının rengi değişince KAYIT YOK", kod == 1 and "KAYIT YOK kozmetik inci:" in m and "→ red" in m, m)
koz["meta"]["inci_flag_levels"] = json.loads(KAYNAK_KOZ)["meta"]["inci_flag_levels"]
yaz_json(KOZ, koz)
bekle("geri alınca temiz", kos()[0] == 0, kos()[1])

# 3. Eski kayıt satırı aynı geçişin tekrarını karşılamaz: E100 green -> red -> green -> red
kayit_ekle(satir("gida", "E100", "green", "red"))
renk("E100", "red")
bekle("ilk geçiş kayıtla geçer", kos("--guncelle")[0] == 0)
kayit_ekle(satir("gida", "E100", "red", "green"))
renk("E100", "green")
bekle("geri dönüş kayıtla geçer", kos("--guncelle")[0] == 0)
renk("E100", "red")
kod, m = kos()
bekle("aynı geçişin tekrarı yeni satır ister", kod == 1 and "KAYIT YOK gida E100: green → red" in m, m)
kayit_ekle(satir("gida", "E100", "green", "red"), basa=True)
bekle("sona eklenmeyen satır sayılmaz, ileti nereye yazılacağını söyler", kos()[0] == 1 and "sonuna" in kos()[1], kos()[1])
kayit_ekle(satir("gida", "E100", "green", "red"))
bekle("sona yeni satırla geçer", kos("--guncelle")[0] == 0 and kos()[0] == 0, kos()[1])

# 4. Kayıttan satır silinirse sayaç kayar (sonraki satırlar görülmez): hata
s = open(KAYIT, encoding="utf-8").read().rstrip("\n").split("\n")
with open(KAYIT, "w", encoding="utf-8") as f:
    f.write("\n".join(s[:-1]) + "\n")
kod, m = kos()
bekle("kayıttan satır silinmesi yakalanır", kod == 1 and "silinmiş" in m, m)

shutil.rmtree(d)
print("değişiklik kaydı: %d hata" % hata)
sys.exit(1 if hata else 0)
