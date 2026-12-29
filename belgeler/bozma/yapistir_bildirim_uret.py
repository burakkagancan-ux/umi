# Umi claude/borc-3: test/arayuz/23_yapistir_ve_bildirim.js'in sınadığı davranışlar (PR #272'nin eksik testleri)
S="js/arayuz_sonuc.js";L="js/arayuz_olcum.js";K="js/karsilastir.js"
BOZMALAR=[
("00-kontrol-yeniden-istemez",S,'b.textContent=t("gida.yukleniyor");comboYukle()}','b.textContent=t("gida.yukleniyor")}',"Yeniden dene listeyi yeniden ister"),
("01-odak-kalmaz",S,"if(COMBO_ODAK){COMBO_ODAK=false;setTimeout(","if(false){COMBO_ODAK=false;setTimeout(","yine inmezse odak yeni düğmede kalır"),
("02-okuma-birakilmaz",S,'okuSuruyor==="function"&&okuSuruyor())fotoTemizle()','okuSuruyor==="function"&&okuSuruyor())void 0',"yapıştırınca süren okuma bırakılır"),
("03-hep-ayni-kayit",S,"KARS_AYAR.farkliUrun)){HSCAN=true;","KARS_AYAR.farkliUrun)){HSCAN=false;","başka ürün yeni kayıt açar"),
("04-hep-yeni-kayit",K,"return 2*n/(A.size+B2.size)<esik;","return 2*n/(A.size+B2.size)<esik*9;","küçük düzeltme aynı kaydı günceller"),
("05-hata-sayilmaz",L,"HATA_GIDEN[k]=1;olcumGonder(ol);","HATA_GIDEN[k]=1;","yakalanmayan hata sayılır"),
("06-hata-yinelenir",L,"HATA_GIDEN[k]=1;olcumGonder(ol);","olcumGonder(ol);","aynı hata sayfa açılışında bir kez gider"),
("07-ayar-dinlenmez",L,'!depoJson("olcum",{}).kapali}','!depoJson("olcum",{}).kapal}',"ayar kapalıyken istek gitmez"),
("08-satir-yanlis",L,"hataBildir(e.error&&e.error.name,e.filename,e.lineno)","hataBildir(e.error&&e.error.name,e.filename,e.colno)","hatanın yeri dosya ve satırdır"),
]
