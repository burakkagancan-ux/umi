#!/usr/bin/env python3
"""PR'dan önce koşulan tek komut (gözlem 0343): CI'ın .github/workflows/test.yml'deki adımlarını yerelde sırayla koşar.

  python3 ci_yerel.py            bütün işler (tarayıcı testi dahil; Playwright kurulu olmalı)
  python3 ci_yerel.py test       yalnız adı verilen iş(ler): test, kabul, arayuz
  python3 ci_yerel.py --liste    koşmadan komutları gösterir

Komutlar burada yazılı değildir, test.yml'den okunur: CI'a eklenen adım burada da kendiliğinden koşar. Yalnız ATLA'daki adımlar
atlanır; atlanan ve koşulamayan her adım "KOŞULMADI" diye yazılır. Bir adım düşse de ötekiler koşar; biri düştüyse çıkış 1.
kabul_denetle.py commit'leri okur: commit'lenmemiş değişiklik onun için yoktur, bu yüzden kirli ağaçta uyarı yazılır.
Testi: test/ci_yerel.py. Dış bağımlılık yok (PyYAML kurulu olmayabilir); test.yml'de kullanılan biçim okunur, tanınmayan biçim hatadır."""
import os, re, subprocess, sys, time

KOK = os.path.dirname(os.path.abspath(__file__))
YML = os.path.join(KOK, ".github", "workflows", "test.yml")
# Adım adının başı → yerelde neden koşulmaz
ATLA = {
    "Başlangıç zamanı": "yalnız CI süresini ölçer",
    "Süre": "yalnız CI süresini ölçer",
    "Playwright ve Chromium kurulumu": "yerelde kurulu olan kullanılır",
}
# test.yml'deki ifadelerin yereldeki karşılığı; listede olmayan ${{ … }} hatadır
IFADE = {"github.base_ref": "main"}
# Yerelde verilmeyen ortam değişkenleri: parça verilmeyince arayüz takımının tamamı tek koşuda koşar
ORTAM_ATLA = {"ARAYUZ_PARCA": "matrix.parca"}


def adimlar(metin):
    """[(iş, ad, komut, {ortam: değer})]: test.yml'deki her `run:` adımı, dosyadaki sırayla."""
    L, cikti, is_, islerde, adim, i = metin.split("\n"), [], None, False, None, 0

    def girinti(s):
        return len(s) - len(s.lstrip(" "))

    while i < len(L):
        s = L[i]
        i += 1
        if not s.strip() or s.lstrip().startswith("#"):
            continue
        if re.match(r"\S", s):
            islerde, is_ = s.startswith("jobs:"), None
            continue
        if not islerde:
            continue
        m = re.match(r"  ([\w-]+):\s*$", s)
        if m:
            is_, adim = m[1], None
            continue
        m = re.match(r"(\s*)- (.*)$", s)
        if m and re.match(r"(name|uses|run|if|id|with|env|shell):", m[2]):
            adim = {"ad": "", "g": len(m[1]) + 2, "env": {}}
            s = " " * adim["g"] + m[2]
        if adim is None or girinti(s) != adim["g"]:
            continue
        anahtar, _, deger = s.strip().partition(":")
        deger = deger.strip()
        if anahtar == "name":
            adim["ad"] = deger.strip("\"'")
        elif anahtar in ("shell", "working-directory"):
            sys.exit("HATA: test.yml: '%s' yerelde desteklenmiyor (%s)" % (anahtar, adim["ad"]))
        elif anahtar == "env":
            while i < len(L) and (not L[i].strip() or girinti(L[i]) > adim["g"]):
                if L[i].strip() and not L[i].lstrip().startswith("#"):
                    k, _, v = L[i].strip().partition(":")
                    adim["env"][k] = v.strip().strip("\"'")
                i += 1
        elif anahtar == "run":
            if deger in ("|", "|-", "|+"):
                govde = []
                while i < len(L) and (not L[i].strip() or girinti(L[i]) > adim["g"]):
                    govde.append(L[i])
                    i += 1
                bos = min(girinti(x) for x in govde if x.strip())
                deger = "\n".join(x[bos:] for x in govde).strip("\n")
            elif deger[:1] in (">", "\"", "'") or not deger:
                sys.exit("HATA: test.yml: run biçimi okunamadı: %r (%s)" % (deger, adim["ad"]))
            cikti.append((is_, adim["ad"], deger, adim["env"]))
    beklenen = len(re.findall(r"^\s*(?:- )?run:", metin, re.M))
    if not cikti or len(cikti) != beklenen:
        sys.exit("HATA: test.yml'de %d run: satırı var, %d adım okundu" % (beklenen, len(cikti)))
    return cikti


def yerel(ad, s):
    """${{ … }} ifadelerini yerel karşılığıyla değiştirir."""
    def d(m):
        if m[1] not in IFADE:
            sys.exit("HATA: ${{ %s }} ifadesinin yerel karşılığı yok (%s); ci_yerel.py IFADE'ye eklenir" % (m[1], ad))
        return IFADE[m[1]]
    return re.sub(r"\$\{\{\s*(.*?)\s*\}\}", d, s)


def plan(metin, isler=()):
    """[(iş, ad, komut ya da None, ortam, atlama nedeni)]"""
    hepsi = adimlar(metin)
    var = {a[0] for a in hepsi}
    for x in isler:
        if x not in var:
            sys.exit("HATA: test.yml'de '%s' işi yok (%s)" % (x, ", ".join(sorted(var))))
    cikti = []
    for is_, ad, komut, env in hepsi:
        if isler and is_ not in isler:
            continue
        neden = next((n for a, n in ATLA.items() if ad == a or ad.startswith(a + " (")), None)
        if neden:
            cikti.append((is_, ad, None, {}, neden))
            continue
        ortam = {k: yerel(ad, v) for k, v in env.items() if v != "${{ %s }}" % ORTAM_ATLA.get(k)}
        cikti.append((is_, ad, yerel(ad, komut), ortam, None))
    return cikti


def main():
    arg = sys.argv[1:]
    p = plan(open(YML, encoding="utf-8").read(), [a for a in arg if not a.startswith("--")])
    if [a for a in arg if a.startswith("--") and a != "--liste"]:
        sys.exit(__doc__)
    if "--liste" in arg:
        for is_, ad, komut, ortam, neden in p:
            print("%-7s %s" % (is_, komut.replace("\n", " && ") if komut else "KOŞULMADI (%s): %s" % (neden, ad)))
        return 0
    if subprocess.run(["git", "status", "--porcelain"], cwd=KOK, capture_output=True, text=True).stdout.strip():
        print("not: commit'lenmemiş değişiklik var; kabul_denetle.py yalnız commit'leri okur")
    sonuc = []
    for is_, ad, komut, ortam, neden in p:
        if not komut:
            sonuc.append(("KOŞULMADI", is_, ad, neden))
            continue
        print("\n== %s: %s" % (is_, ad), flush=True)
        t = time.time()
        # GitHub'ın varsayılan kabuğu: bash -e
        r = subprocess.run(["bash", "-e", "-c", komut], cwd=KOK, env={**os.environ, **ortam}).returncode
        sonuc.append(("tamam" if r == 0 else "DÜŞTÜ", is_, ad, "%.0f sn" % (time.time() - t)))
    print()
    for d, is_, ad, not_ in sonuc:
        print("%-9s %-7s %s (%s)" % (d, is_, ad, not_))
    return 1 if any(s[0] == "DÜŞTÜ" for s in sonuc) else 0


if __name__ == "__main__":
    sys.exit(main())
