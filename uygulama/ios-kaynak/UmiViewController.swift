// Uygulamanın tek ekranı: Capacitor web görünümü + cihaz içi okuma, Firebase izin ve mağaza (StoreKit 2) eklentilerinin kaydı (Main.storyboard bu sınıfı açar; arac/xcode_ekle.py bağlar).
import Capacitor
import UIKit

class UmiViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(YerelOkuEklentisi())
        bridge?.registerPluginInstance(FirebaseIzinEklentisi())   // Google Analytics yalnız izinle başlar
        bridge?.registerPluginInstance(MagazaEklentisi())         // Umi Premium, StoreKit 2 (Magaza.swift); load() işlem dinleyicisini kurar
        #if DEBUG
        // Simülatör öz-sınaması (uygulama/test/simulator_test.sh): yalnız Debug derlemede ve -yerelDeneme argümanıyla.
        // Gerçek akış sürülür, iki aşamada (sonuç Documents/yerel_deneme.json'a ve stdout'a "YEREL_DENEME {...}" yazılır):
        //   1. ocr.html'de galeri girdisine yazılı bir etiket görüntüsü verilir, sayfa kendi okur (dosya girdisi → base64 → köprü → Apple Vision).
        //   2. Aynı türden ikinci bir görüntü köprünün yerel kaynak yolundan verilir (YerelOkuEklentisi.denemeKaynak: tarayıcının ve seçicinin
        //      döndüğü yanıt biçimi); sayfa onu yerelFotoGeldi ile karşılar: önizleme dosyası web görünümünde açılıyor mu, okuma
        //      metinOku({kaynak}) ile telefonda tamamlanıyor mu. Kamera ve seçici ekranının kendisi burada sınanmaz (simülatörde kamera yok).
        // Önce modelin ısınması beklenir (isit): ölçülen, ısınmış uygulamadaki okumadır; ısınma süresi ayrıca yazılır. Isınma sürerken çekilen
        // fotoğrafın sunucu yoluna geçmesi kabul testlerinde (test/kabul/okuma_karari.js) sınanır.
        // Sayfaya 2 sn arayla en çok 90 kez uygulanır; betik her sayfada bir kez çalışır (window.__yerelDeneme). Kullanıcı betiği
        // (WKUserScript) Capacitor'ın web görünümünde ilk yüklemede çalışmadı (17.12.2026 simülatör), bu yüzden zamanlayıcı.
        // Google Analytics izin öz-sınaması (17.12.2026, bozma turu 2 Y1): -faIzinDeneme ile 8 sn sonra sayfadaki "İzin ver" yolu
        // (faYanit(true)) çağrılır; betik Firebase'in ancak bundan sonra başladığını uygulama kabından ve günlükten okur.
        if ProcessInfo.processInfo.arguments.contains("-faIzinDeneme") {
            DispatchQueue.main.asyncAfter(deadline: .now() + 8) { [weak self] in
                self?.webView?.evaluateJavaScript("typeof faYanit==='function'&&(faYanit(true),document.getElementById('faonay')&&document.getElementById('faonay').remove(),'FA_IZIN_VERILDI')") { v, _ in
                    print("FA_IZIN_DENEME \(String(describing: v))")
                }
            }
        }
        // App Store görüntüsü (29.12.2026, arac/appstore_goruntu.sh): -goruntuSahne <arac/goruntu_sahne.js'in önüne window.__sahne yazılmış
        // kopyası>. Betik saniyede bir çalıştırılır (sayfa değiştirir), sahne hazır olunca sonuç Documents/ekran_hazir'a yazılır.
        let arg = ProcessInfo.processInfo.arguments
        if let i = arg.firstIndex(of: "-goruntuSahne"), i + 1 < arg.count, let js = try? String(contentsOfFile: arg[i + 1], encoding: .utf8) {
            var kalan = 90
            Timer.scheduledTimer(withTimeInterval: 1, repeats: true) { [weak self] t in
                kalan -= 1
                guard kalan > 0, let w = self?.webView else { t.invalidate(); return }
                w.evaluateJavaScript(js) { _, _ in }
                w.evaluateJavaScript("window.__sahneSonuc||''") { v, _ in
                    guard t.isValid, let v = v as? String, !v.isEmpty,
                          let d = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first else { return }
                    t.invalidate()
                    try? v.write(to: d.appendingPathComponent("ekran_hazir"), atomically: true, encoding: .utf8)
                }
            }
        }
        if ProcessInfo.processInfo.arguments.contains("-yerelDeneme") {
            var kalan = 120
            print("YEREL_DENEME_BASLADI")
            Timer.scheduledTimer(withTimeInterval: 2, repeats: true) { [weak self] t in
                kalan -= 1
                if kalan <= 0 || self == nil { t.invalidate(); return }
                guard let w = self?.webView else { return }
                w.evaluateJavaScript(UmiViewController.deneme) { _, hata in
                    if let hata = hata { print("YEREL_DENEME_JS_HATA \(hata)") }
                }
                // Sonuç sayfadaki değişkenden okunur ve Swift'ten yazılır (JS console'unun aktarımına güvenilmez)
                w.evaluateJavaScript("window.__yerelSonuc||''") { v, _ in
                    if let v = v as? String, !v.isEmpty {
                        print("YEREL_DENEME " + v)
                        // Test betiği sonucu uygulamanın Documents klasöründen okur (simctl get_app_container)
                        if let d = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask).first {
                            try? v.write(to: d.appendingPathComponent("yerel_deneme.json"), atomically: true, encoding: .utf8)
                        }
                        t.invalidate()
                    }
                }
            }
        }
        #endif
    }

    #if DEBUG
    static let deneme = """
    (function(){
      if(location.protocol!=="capacitor:"||document.readyState!=="complete"||window.__yerelDeneme)return;window.__yerelDeneme=1;   // sayfa yüklenmeden (about:blank) dokunulmaz
      if(!/ocr\\.html$/.test(location.pathname)){location.href="ocr.html";return}
      function log(o){window.__yerelSonuc=JSON.stringify(o)}
      var t0=Date.now(),t1=0,t2=0,o={};
      function bekle(f,ms){return new Promise(function(ok,no){var s=Date.now();(function d(){var v;try{v=f()}catch(e){}if(v)return ok(v);
        if(Date.now()-s>ms)return no(new Error("zaman aşımı"));setTimeout(d,200)})()})}
      function etiket(satirlar){
        var c=document.createElement("canvas");c.width=1200;c.height=360;var x=c.getContext("2d");
        x.fillStyle="#fff";x.fillRect(0,0,1200,360);x.fillStyle="#000";x.font="52px Helvetica";
        satirlar.forEach(function(s,i){x.fillText(s,50,130+i*90)});
        return new Promise(function(ok){c.toBlob(ok,"image/jpeg",0.92)});
      }
      function okundu(soz){return function(){var m=document.getElementById("metin").value;return m.toLowerCase().indexOf(soz)>=0&&document.querySelectorAll("#sonuc .res").length&&!OKU.mesgul}}
      bekle(function(){return window.DIL_HAZIR&&document.getElementById("dosya")},20000).then(function(){return DIL_HAZIR}).then(function(){
        var K=yerelKopru();o.kopru=!!K;
        return K&&typeof K.isit==="function"?K.isit({diller:yerelDiller(DIL.kod)}):null;   // soğuk açılışta model yüklenir; bitmeden fotoğraf verilmez
      }).then(function(r){
        o.isinma=r;o.isinma_bekleme=Date.now()-t0;
        return etiket(["İÇİNDEKİLER: Su, şeker, buğday unu,","süt tozu, fındık, soya lesitini."]);
      }).then(function(b){
        t1=Date.now();var dt=new DataTransfer();dt.items.add(new File([b],"deneme.jpg",{type:"image/jpeg"}));
        var g=document.getElementById("dosya");g.files=dt.files;g.dispatchEvent(new Event("change"));
        return bekle(okundu("lesitini"),60000);
      }).then(function(){
        o.metin=document.getElementById("metin").value;o.durum=document.getElementById("st").textContent;
        o.kart=document.querySelectorAll("#sonuc .res").length;o.ms=Date.now()-t0;o.okuma_ms=Date.now()-t1;
        var K=yerelKopru();
        if(!K||typeof K.denemeKaynak!=="function"){o.ok=true;log(o);return}
        // 2. aşama: yerel kaynak yolu
        return etiket(["İÇİNDEKİLER: Buğday unu, su, tuz, maya,","yumurta, susam, çavdar unu."]).then(function(b){
          return new Promise(function(ok){var fr=new FileReader();fr.onload=function(){ok(String(fr.result).split(",")[1])};fr.readAsDataURL(b)});
        }).then(function(b64){
          t2=Date.now();return K.denemeKaynak({image:b64,diller:yerelDiller(DIL.kod)});
        }).then(function(r){
          o.kaynak={ad:r.kaynak,sure:r.sure,boyut:r.boyut,yol:String(r.yol||"").split("/").pop()};
          yerelFotoGeldi(r);   // gerçek akış: sayfa okumayı fotoğraf gelir gelmez ister (köprüdeki okuma o sırada sürüyor olabilir)
          return bekle(okundu("susam"),60000);
        }).then(function(){
          o.metin2=document.getElementById("metin").value;o.durum2=document.getElementById("st").textContent;o.okuma2_ms=Date.now()-t2;
          // Köprünün kendi ölçümü (saklanan okuma yeniden istenir; sayfanın akışını etkilemez): Vision'ın süresi ve geçiş sayısı
          return K.metinOku({kaynak:o.kaynak.ad,diller:yerelDiller(DIL.kod)}).then(function(j){
            o.kaynak_oku={sure:j.sure,ilk:j.ilk,gecis:j.gecis,plan:j.plan,guven:j.guven,harf:String(j.text||"").length};
          },function(e){o.kaynak_oku={hata:String(e&&(e.code||e.message)||e)}});
        }).then(function(){
          return bekle(function(){return document.getElementById("pre").naturalWidth>0},10000).then(function(){return true},function(){return false});
        }).then(function(v){
          var im=document.getElementById("pre");o.onizleme=v;o.onizleme_boyut=[im.naturalWidth,im.naturalHeight];o.ok=true;log(o);
        });
      }).catch(function(e){o.ok=false;o.hata=String(e&&e.message||e);o.durum_son=(document.getElementById("st")||{}).textContent||"";log(o)});
    })();
    """
    #endif
}
