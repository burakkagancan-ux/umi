# Umi claude/borc-3: W-09 ölçüm okuması. Test: node worker/test_ocr_tavan.mjs
W="worker/src/index.js"
BOZMALAR=[
("00-kontrol-ipucu-hep-yok",W,"...(ipucu ? {","...(!ipucu ? {","kullanıcının isteği sabit dil ipucuyla gider"),
("01-yetkisiz",W,'if (deneme && await yonetimYetki(env, request) !== "tamam")','if (false && await yonetimYetki(env, request) !== "tamam")',"ölçüm yalnız yönetim anahtarıyla kabul edilir"),
("02-kullanici-kaldirir",W,"const ipucu = !(deneme && g.ipucu === false);","const ipucu = !(g.ipucu === false);","kullanıcı isteğindeki ipucu alanı yok sayılır"),
("03-ipucu-kalkmaz",W,"const ipucu = !(deneme && g.ipucu === false);","const ipucu = true || deneme;","ölçümde ipucu kaldırılabilir"),
("04-ag-hakki",W,"if (!deneme) yer = await ocrAg(env, request, true);","yer = await ocrAg(env, request, true);","ölçüm ağın günlük hakkını harcamaz"),
("05-ag-yoklama",W,"if (yer.ok && !deneme) yer","if (yer.ok) yer","ölçüm dolu ağ hakkında da sürer"),
("06-tavansiz",W,"if (yer.ok) yer = await ocrTavan(env, true);","if (yer.ok && !deneme) yer = await ocrTavan(env, true);","ölçüm aylık tavana sayılır"),
]
