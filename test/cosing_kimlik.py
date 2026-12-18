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
print("cosing kimlik: %d çoklu numara, %d hata" % (len(ucler), hata))
sys.exit(1 if hata else 0)
