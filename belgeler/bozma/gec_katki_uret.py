# Umi claude/borc-3: gönderim notu, 204, geç listede açık kartlar, İngilizce çoğul
B="js/arayuz_barkod.js";O="js/arayuz_ortak.js";S="js/arayuz_sonuc.js"
BOZMALAR=[
("00-kontrol-204-basari",B,'iz[r.ok&&r.status!==204?"tamam":"hata"]=true','iz[r.ok?"tamam":"hata"]=true',"gövdesiz 204 kaydedildi sayılmaz"),
("01-not-yok",B,'if(d==="hata"&&B!==BARKOD){barkodGitmedi(B);return}','if(d==="hata"&&B!==BARKOD){return}',"ürün değişince de gidemediği söylenir"),
("02-iki-not",B,'if(BARKOD_GITMEYEN.some(function(x){return x.kod===B.kod}))return;','if(BARKOD_GITMEYEN.some(function(x){return false}))return;',"barkod başına tek not"),
("03-kart-ustune",B,'if(!BARKOD_GITMEYEN.length||!$("sonuc").querySelector(".resbar"))return;','if(!BARKOD_GITMEYEN.length)return;',"barkod kartının üstüne yazılmaz"),
("04-not-kalkmaz",B,'x.tx!==null&&x.tx!==tx','x.tx!==null&&x.tx!==x.tx',"metin değişince not kalkar"),
("05-ayni-barkod",B,'BARKOD&&BARKOD.kod===x.kod||','BARKOD&&BARKOD.kod===x.tx||',"aynı barkod yeniden okununca not çıkmaz"),
("06-yeniden-cizimde-duser",B,"if(!x.kart.isConnected)sonucAlt(x.kart);return true;","if(!x.kart.isConnected)sonucAlt(x.kart);return false;","yeniden çizimde not durur"),
("07-acik-kapanir",O,'if(metinSonucu())yenidenCiz()','if(metinSonucu())run()',"geç inen liste açık kartı kapatmaz"),
("08-kart-acilmaz",O,'x.parentNode.open=true;else x.click()','x.parentNode.open=true;else x.focus()',"açık kart açık kalır"),
("09-bolum-acilmaz",O,'x.parentNode.open=true;else x.click()','x.parentNode.open=false;else x.click()',"açık bölüm açık kalır"),
("10-odak-kaybolur",O,"if(f)f.focus({preventScroll:true});","if(f)f.blur();","odak aynı öğede kalır"),
("11-kayar",O,'window.scrollBy({top:d.getBoundingClientRect().top-y,behavior:"instant"});','window.scrollBy({top:0,behavior:"instant"});',"bakılan yer kaymaz"),
("13-alt-sayfa",O,'acan=$("sheet").hidden?null:ayni(SHEET_RET)','acan=$("sheet").hidden?null:ayni(null)',"alt sayfa açıkken altındaki yer kaymaz"),
("14-canlandirma",O,'try{k.finish()}catch(e){}','try{k.play()}catch(e){}',"yer, giriş canlandırması bitmiş hâliyle ölçülür"),
("15-ustteyken",O,'return ust(o).bottom<=0}).pop()','return true}).pop()',"sonuçların hepsi ekranın altındaysa sayfa oynamaz"),
("17-yapiskan",O,'!o.x.closest(".resbar")&&','!o.x.closest(".resbar2")&&',"yapışkan çubuk sabit nokta sayılmaz"),
("16-acilmamis",O,'return ayni(o.x)}),yerli).filter(','return ayni(o.x)}),[]).filter(',"hiçbir şey açılmamışken de yer korunur"),
("12-cogul",S,"n:UO.sentetik.length+UO.islenmis.length+UO.fermente.length}","n:2}","tek katkıda tekil yazılır"),
]
