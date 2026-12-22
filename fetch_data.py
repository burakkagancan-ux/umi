"""Bakanlığın taklit/tağşiş listelerini çekip data/tagsis.json dosyasına yazar.

Bir liste depodakine göre çok kısalmışsa (dogrula_veri.dogrula_kuculme) hiçbir dosya yazmadan çıkış 1 (INC-5).
Bakanlık kayıtları gerçekten kaldırdıysa: python3 fetch_data_arsivli.py --zorla
"""
import json, os, sys, time, datetime
import urllib.error, urllib.parse, urllib.request

from dogrula_veri import dogrula_kuculme, dogrula_listeler, Gecersiz

URL = os.environ.get("TAGSIS_URL", "https://guvenilirgida.tarimorman.gov.tr/GuvenilirGida/GKD/DataTablesList")
REFERER = "https://guvenilirgida.tarimorman.gov.tr/GuvenilirGida/gkd/TaklitVeyaTagsisListe1?siteYayinDurumu=True"
OUT = "data/tagsis.json"
DURUM = "data/durum.json"   # her başarılı çalışmada yazılır: son kontrol zamanı
COLS = ["DuyuruTarihi", "FirmaAdi", "Marka", "UrunAdi", "Uygunsuzluk", "PartiSeriNo", "FirmaIlce", "FirmaIl", "UrunGrupAdi"]
IDS = [""] + [str(i) for i in range(300, 321)]   # "" = sağlığı tehlikeye düşürecek liste
NAMES = {"": "saglik"}


class YanitHatasi(Exception):
    pass


def govde_basi(ham):
    """Yanıt gövdesinin ilk 200 karakteri, tek satırda: engel sayfası mı, boş yanıt mı günlükten anlaşılsın."""
    return repr(" ".join(ham.decode("utf-8", "replace").split())[:200]) if ham.strip() else "boş"


def fetch(list_id):
    f = {"draw": "1"}
    for i, c in enumerate(COLS):
        f[f"columns[{i}][data]"] = c
        f[f"columns[{i}][name]"] = c
        f[f"columns[{i}][searchable]"] = "true"
        f[f"columns[{i}][orderable]"] = "true"
        f[f"columns[{i}][search][value]"] = ""
        f[f"columns[{i}][search][regex]"] = "false"
    f.update({
        "order[0][column]": "0", "order[0][dir]": "desc",
        "start": "0", "length": "-1",          # -1 = "Hepsi": sayfalama yok, tüm kayıtlar tek istekte
        "search[value]": "", "search[regex]": "false",
        "KamuoyuDuyuruAra.ListeTurId": list_id,
        "SiteYayinDurumu": "True",
        "Order[0][column]": "DuyuruTarihi", "Order[0][dir]": "desc",
    })
    req = urllib.request.Request(URL, data=urllib.parse.urlencode(f).encode(), headers={
        "Content-Type": "application/x-www-form-urlencoded; charset=UTF-8",
        "X-Requested-With": "XMLHttpRequest",
        "Referer": REFERER,
        "Origin": "https://guvenilirgida.tarimorman.gov.tr",
        "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 Chrome/120 Safari/537.36",
    })
    try:
        with urllib.request.urlopen(req, timeout=60) as r:
            durum, tur, ham = r.status, r.headers.get("Content-Type"), r.read()
    except urllib.error.HTTPError as e:
        raise YanitHatasi(f"HTTP {e.code}; gövde: {govde_basi(e.read())}") from e
    try:
        j = json.loads(ham.decode("utf-8"))
    except ValueError as e:
        raise YanitHatasi(f"HTTP {durum}, yanıt JSON değil ({tur}); gövde: {govde_basi(ham)}") from e
    if not isinstance(j, dict) or not isinstance(j.get("data"), list):   # {"Message": "hata"} boş liste sayılmasın
        raise YanitHatasi(f"HTTP {durum}, yanıtta 'data' dizisi yok; gövde: {govde_basi(ham)}")
    return j


def main(zorla=False, denetle=None):
    """zorla: küçülme denetimini atlar. denetle(onceki, yeni): yazmadan önce çağrılır, Gecersiz fırlatırsa dosya yazılmaz."""
    os.makedirs("data", exist_ok=True)
    listeler = {}
    for lid in IDS:
        for _ in range(3):
            try:
                j = fetch(lid)
                break
            except Exception as e:
                print(f"ListeTurId {lid!r} denemesi başarısız: {e}")
                time.sleep(5)
        else:
            sys.exit(f"HATA: ListeTurId {lid!r} alınamadı")
        data = j.get("data", [])
        total = j.get("recordsTotal", len(data))
        if len(data) != total:   # tüm kayıtlar gelmediyse yayınlama
            sys.exit(f"HATA: ListeTurId {lid!r}: {len(data)} kayıt geldi, sunucu {total} diyor")
        if data:
            listeler[NAMES.get(lid, lid)] = data
            print(f"{NAMES.get(lid, lid)}: {len(data)} kayıt")
        time.sleep(0.5)

    try:
        dogrula_listeler(listeler)       # zorunlu listeler, alanlar, tarih biçimi
    except Gecersiz as e:
        sys.exit(f"HATA: gelen veri geçersiz, dosya değiştirilmedi: {e}")

    yeni = sum(len(v) for v in listeler.values())
    onceki = {"listeler": {}}
    if os.path.exists(OUT):
        with open(OUT, encoding="utf-8") as f:
            onceki = json.load(f)
    try:
        try:
            dogrula_kuculme(onceki["listeler"], listeler)
        except Gecersiz as e:
            if not zorla:
                raise
            print(f"UYARI: --zorla ile kabul edildi: {e}")   # hangi listeler: biri bilinçli, öteki eksik yanıt olabilir
        if denetle:
            denetle(onceki["listeler"], listeler)
    except Gecersiz as e:
        sys.exit(f"HATA: dosya değiştirilmedi: {e}")
    if onceki["listeler"] == listeler:
        print("Değişiklik yok.")
        durum_yaz(onceki.get("guncelleme"), listeler)
        return
    simdi = datetime.datetime.now(datetime.timezone.utc).isoformat()
    yaz_json(OUT, {"guncelleme": simdi, "listeler": listeler})
    print(f"Yazıldı: toplam {yeni} kayıt")
    durum_yaz(simdi, listeler)


def durum_yaz(son_degisiklik, listeler):
    """Liste değişmese de 'son kontrol' zamanını kaydeder; ekranda 'son kontrol' olarak gösterilir."""
    yaz_json(DURUM, {"son_kontrol": datetime.datetime.now(datetime.timezone.utc).isoformat(),
                     "son_degisiklik": son_degisiklik,
                     "kayit": {k: len(v) for k, v in listeler.items()}}, indent=1)


def yaz_json(yol, veri, indent=None):
    """Önce geçici dosyaya yazar, sonra yerine koyar: yarıda kalan yazma bozuk dosya bırakmaz."""
    gecici = yol + ".tmp"
    with open(gecici, "w", encoding="utf-8") as f:
        json.dump(veri, f, ensure_ascii=False, indent=indent)
    os.replace(gecici, yol)


if __name__ == "__main__":
    main()
