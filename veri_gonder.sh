#!/usr/bin/env bash
# Günlük veri dosyalarını commit edip gönderir (.github/workflows/update.yml). Kullanım: bash veri_gonder.sh "<ileti>" <dosya>…
# Araya başka commit girmişse ya da ağ hatasında rebase edip yeniden dener (en çok 3 deneme). Aynı veri dosyası uzakta da değişmişse
# ezmez: rebase'i geri alır, çıkış 1 (iş kırmızı; ertesi günkü koşu yeni veriyle baştan yapar). Test: test/veri_gonder.py
set -euo pipefail
ileti=$1; shift
git add -- "$@"
if git diff --cached --quiet; then echo "Değişiklik yok, commit atılmadı."; exit 0; fi
git commit -m "$ileti"
for deneme in 1 2 3; do
  if git pull --rebase; then
    if git push; then exit 0; fi
  elif git rebase --abort 2>/dev/null; then   # yarım rebase varsa neden çakışmadır; yoksa çekme düştü (ağ), yeniden denenir
    echo "HATA: uzaktaki değişiklikle birleştirilemedi, gönderilmedi" >&2
    exit 1
  fi
  echo "Çekme ya da gönderme başarısız (deneme $deneme/3)" >&2
  if [ "$deneme" -lt 3 ]; then sleep "${BEKLE:-5}"; fi
done
echo "HATA: 3 denemede gönderilemedi" >&2
exit 1
