# -*- coding: utf-8 -*-
# Umi Android kabuğunun paylaşma, kamera izni ve bağlantı bağları için bozmalar (01.01.2027). Kurallar: belgeler/mimari/okuma.md §6, magaza.md.
#   python3 $S/yama-uret.py belgeler/bozma/android_kabuk_liste.py belgeler/bozma/android-kabuk
#   bash $S/bozma-turu.sh -n 12 -t "bash uygulama/test/android_kabuk_hepsi.sh" -c "node --check js/yerel_yetenek.js" belgeler/bozma/android-kabuk
A = 'uygulama/android/app/src/main/'
J = A + 'java/com/burakkagancan/umi/'
Y = 'js/yerel_yetenek.js'
BOZMALAR = [
    ('00-kontrol', Y, 'n.canShare=function(d){return !!d&&', 'n.canShare=function(d){return !d&&', 'tek dosya paylaşılabilir'),
    ('01-coklu', Y, 'd.files.length===1', 'd.files.length>=1', 'birden çok dosya paylaşılamaz'),
    ('02-vazgecme', Y, 'e.name="AbortError"', 'e.name="Error"', 'vazgeçme tarayıcıdaki gibi AbortError'),
    ('03-hata-vazgecme', Y, 'function(e){if(/cancel/i.test(e&&e.message||""))', 'function(e){if(true)', 'hata vazgeçme sayılmaz'),
    ('04-uzerine-yazar', Y, 'if(n.share||!D', 'if(!D', 'navigator.share varsa değişmez'),
    ('05-eski-kabuk', Y, '!D||typeof D.yaz!=="function"||', '', 'UmiDosya yoksa tanım eklenmez'),
    ('06-metin-duser', Y, 'if(d.text)o.text=d.text;', '', 'paylaşma metni menüye gider'),
    ('07-ham-veri', Y, '.split(",")[1]', '.split(",")[0]', 'dosya içeriğiyle yazılır'),
    ('08-kamera-yok', A + 'AndroidManifest.xml', 'android:name="android.permission.CAMERA"', 'android:name="android.permission.FLASHLIGHT"', 'kamera izni bildirilir'),
    ('09-krom-takilmaz', J + 'MainActivity.java', 'setWebChromeClient(new UmiKrom(bridge))', 'getSettings()', 'izin reddi sayfaya söylenir'),
    ('10-klasor-yok', A + 'res/xml/file_paths.xml', 'path="paylas/"', 'path="baska/"', 'paylaşılan dosyanın klasörü sağlayıcıda'),
    ('12-ileti-dili', J + 'UmiKrom.java', 'public boolean onJsAlert(', 'public boolean onJsAlertYok(', 'ileti kutusunun düğmesi uygulamanın dilindedir'),
    ('11-kayitsiz', J + 'MainActivity.java', 'registerPlugin(DosyaEklentisi.class);', '', 'UmiDosya kayıtlıdır'),
]
