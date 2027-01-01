# -*- coding: utf-8 -*-
# Android bozma turunun (01.01.2027, 2. aşama) web düzeltmeleri için bozmalar. Kurallar: belgeler/mimari/okuma.md §6 ve testin başındaki O1-O4, D1.
#   python3 $S/yama-uret.py belgeler/bozma/android_web_liste.py belgeler/bozma/android-web
#   bash $S/bozma-turu.sh -n 20 -T 120 -t "bash belgeler/bozma/android_web.sh" -c "node --check js/arayuz_barkod.js" belgeler/bozma/android-web
Y, S, B, P, C = 'js/yerel_oku.js', 'js/arayuz_sayfa.js', 'js/arayuz_barkod.js', 'js/arayuz_paylas.js', 'css/ocr.css'
BOZMALAR = [
    ('00-kontrol', Y, 'z=setTimeout(function(){no(new Error("YEREL_SURE"))},ms)', 'z=null', 'dönmeyen köprü süre dolunca reddedilir'),
    ('01-isinma-sayilir', Y, 'if(once)once.then(kur,kur);else kur();', 'kur();', 'okuma süresi ısınma bitince başlar'),
    ('02-isinma-reddi', Y, '.then(function(){},function(){})}', '}', 'ısınma beklemesi hiç reddedilmez'),
    ('03-foto-isinmasiz', S, ',YEREL_AYAR.sure,YEREL.isinma).then(', ',YEREL_AYAR.sure).then(', 'ısınırken gelen fotoğraf Google\'a geçmez'),
    ('04-barkod-isinmasiz', B, 'YEREL_AYAR.sure,YEREL.isinma)', 'YEREL_AYAR.sure)', 'ısınırken gelen barkod karesi atılmaz'),
    ('05-gec-atilir', S, 'e&&e.message==="YEREL_SURE"?okunan:null', 'null', 'Google yoksa geç gelen cihaz metni kullanılır'),
    ('06-gec-bozuk', S, 'return YEREL.bozuk?null:g}', 'return g}', 'bozuk modelin geç metni kullanılmaz'),
    ('07-gec-sinirsiz', S, 'return yerelSureli(gec,YEREL_AYAR.sure)', 'return Promise.resolve(gec)', 'geç metin süresiz beklenmez'),
    ('08-gizlide-acik', B, 'if(BARKOD_AKIS){barkodDur();askida=true}', '', 'gizlenince kamera bırakılır'),
    ('09-donunce-acilmaz', B, 'else if(askida){askida=false;kamera()}', '', 'görününce kamera yeniden açılır'),
    ('10-kapaninca-dinler', B, 'document.removeEventListener("visibilitychange",gorunum);barkodDur()', 'barkodDur()', 'kapanan sayfa kamerayı açmaz'),
    ('11-akis-bitti', B, 'if(BARKOD_AKIS===s)kamerasiz(', 'if(false)kamerasiz(', 'dışarıdan biten akış donuk görüntü bırakmaz'),
    ('12-izin-nedensiz', B, 'e.name==="NotAllowedError"', 'e.name==="Yok"', 'izin yoksa neden ve Ayarlar düğmesi görünür'),
    ('13-ayar-donus', B, 'ayar.onclick=function(){askida=true;', 'ayar.onclick=function(){', 'Ayarlar\'dan dönünce kamera denenir'),
    ('14-ayar-kalir', B, 'if(ayar){ayar.remove();ayar=null}', '', 'yeniden denenince düğme kalkar'),
    ('15-bos-video', C, '.bvid[hidden]{display:none}', '', 'kamera yokken boş video görünmez'),
    ('16-paylas-asagida', P, 'cta=el("div","premcta");cta.appendChild(go)', 'cta=el("div","");cta.appendChild(go)', 'Paylaş kaydırmadan görünür'),
    ('17-geri-iletisi', 'js/arayuz_premium.js', 't("prem.geri_hata")', 't("prem.hata")', 'geri yükleme hatası satın alma hatası değildir'),
    ('18-gec-baglanti', S, 'if(!gec||e&&e.gorsel||!gecerli())', 'if(gec)return;if(!gec||e&&e.gorsel||!gecerli())', 'metin gelmezse bağlantı hatası yazılır'),
    ('19-isinma-sinirsiz', Y, 'isinma:8000', 'isinma:60000', 'ısınma beklemesi sınırlıdır'),
    ('20-video-gizli-kalir', B, 'vid.hidden=false;st.textContent=', 'st.textContent=', 'izinle dönünce görüntü yeniden görünür'),
]
