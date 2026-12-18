"""gen_kozmetik.py: CosIng'de aynı başvuru numarasını taşıyan birden çok satır ayrı kimlik alır, biri ötekinin üzerine yazılmaz
(12.12.2026 kod incelemesi bulgu 1: Ek II/38'in üç satırından ortadaki, CAS 101316-49-8, veride yoktu).
Ağsız: kimlik işlevi doğrudan, sonra üretilmiş veride kaynaktaki her çoklu numaranın satır sayısı kadar kimlik."""
import collections, json, os, sys
K = os.path.join(os.path.dirname(__file__), "..")
sys.path.insert(0, K)
import gen_kozmetik as g

hata = 0


def ok(c, m):
    global hata
    if not c:
        hata += 1
        print("HATA", m)


e = {}
for beklenen in ("II/38", "II/38-2", "II/38-3", "II/38-4"):
    k = g.bos_kimlik("II/38", e)
    ok(k == beklenen, "bos_kimlik %d. satır: %s (beklenen %s)" % (len(e) + 1, k, beklenen))
    e[k] = {}
ok(g.bos_kimlik("III/1", e) == "III/1", "boş numara olduğu gibi kalmalı")

# Üretilmiş veri: kaynakta aynı numarayı 3+ kez taşıyan her Ek II başvurusu için veride o kadar kimlik (II/38 bugün tek örnek)
cdir = os.path.join(K, "kaynak", "cosing")
say = collections.Counter(d["ref"] for d in g.read_annex(cdir, "II"))
veri = json.load(open(os.path.join(K, "data", "kozmetik.json"), encoding="utf-8"))["entries"]
ids = {x["id"] for x in veri}
cas = {c for x in veri for c in x.get("cas", [])}
ucler = [r for r, n in say.items() if n >= 3]
ok(len(ucler) >= 1, "kaynakta 3+ satırlı Ek II numarası bulunamadı (ölçer boş)")
for r in ucler:
    var = [i for i in ids if i == "II/" + r or i.startswith("II/%s-" % r)]
    ok(len(var) == say[r], "II/%s: kaynakta %d satır, veride %d kimlik (%s)" % (r, say[r], len(var), sorted(var)))
ok("101316-49-8" in cas, "II/38 orta satırı (CAS 101316-49-8) veride yok")

# D2 (inceleme bozma turu): aynı numaradaki ayrı maddeler (CAS farklı) aynı başlıkla gösterilmez; II/38-2 ve -3 eskiden ikisi de "COAL TAR"
grup = collections.defaultdict(list)
for x in veri:
    grup[(x["annex"], x["ref"])].append(x)
cok = [v for v in grup.values() if len({tuple(x.get("cas", [])) for x in v}) > 1]
ok(any(x["id"] == "II/38-3" for v in cok for x in v), "II/38 çoklu numara grubu bulunamadı (ölçer boş)")
for v in cok:
    for a in v:
        for b in v:
            if a["id"] < b["id"] and a.get("cas") != b.get("cas"):
                ok(a["name"] != b["name"], "%s ve %s ayrı maddeler, başlık aynı: %s" % (a["id"], b["id"], a["name"]))
# Aynı numarada aynı CAS'lı satırlar (aynı madde, ayrı koşullar: III/16 ve III/16-2) çakışma sayılmaz, INCI başlığını korur
ayni = [v for v in grup.values() if len(v) > 1 and len({tuple(x.get("cas", [])) for x in v}) == 1]
ok(any(x["id"] == "III/16-2" for v in ayni for x in v), "aynı CAS'lı çoklu numara grubu bulunamadı (ölçer boş)")
for v in ayni:
    for x in v:
        ok(x["name"] in x["inci"], "%s aynı madde, INCI başlığı korunmalı: %s" % (x["id"], x["name"]))
ad = {x["id"]: x["name"] for x in veri}
ok("PYRENE" in ad.get("II/38-3", ""), "II/38-3 başlığı CosIng kimyasal adını taşımalı: %s" % ad.get("II/38-3"))
ok(not any("_chem" in x for x in veri), "üretecin geçici _chem alanı veriye sızdı")
print("cosing kimlik: %d çoklu numara, %d hata" % (len(ucler), hata))
sys.exit(1 if hata else 0)
