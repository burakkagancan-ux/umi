// Uygulamanın tek ekranı: Capacitor web görünümü + cihaz içi okuma ve Firebase izin eklentilerinin kaydı (Main.storyboard bu sınıfı açar; arac/xcode_ekle.py bağlar).
import Capacitor
import UIKit

class UmiViewController: CAPBridgeViewController {
    override open func capacitorDidLoad() {
        bridge?.registerPluginInstance(YerelOkuEklentisi())
        bridge?.registerPluginInstance(FirebaseIzinEklentisi())   // Google Analytics yalnız izinle başlar
        #if DEBUG
        // Simülatör öz-sınaması (uygulama/test/simulator_test.sh): yalnız Debug derlemede ve -yerelDeneme argümanıyla.
        // Gerçek akış sürülür: ocr.html'de galeri girdisine yazılı bir etiket görüntüsü verilir, sayfa kendi okur (köprü → Apple Vision);
        // sonuç Documents/yerel_deneme.json'a (ve stdout'a "YEREL_DENEME {...}") yazılır.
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
      var t0=Date.now(),t1=0;
      function bekle(f,ms){return new Promise(function(ok,no){var s=Date.now();(function d(){var v;try{v=f()}catch(e){}if(v)return ok(v);
        if(Date.now()-s>ms)return no(new Error("zaman aşımı"));setTimeout(d,200)})()})}
      bekle(function(){return window.DIL_HAZIR&&document.getElementById("dosya")},20000).then(function(){return DIL_HAZIR}).then(function(){
        var c=document.createElement("canvas");c.width=1200;c.height=360;var x=c.getContext("2d");
        x.fillStyle="#fff";x.fillRect(0,0,1200,360);x.fillStyle="#000";x.font="52px Helvetica";
        ["İÇİNDEKİLER: Su, şeker, buğday unu,","süt tozu, fındık, soya lesitini."].forEach(function(s,i){x.fillText(s,50,130+i*90)});
        return new Promise(function(ok){c.toBlob(ok,"image/jpeg",0.92)});
      }).then(function(b){
        t1=Date.now();var dt=new DataTransfer();dt.items.add(new File([b],"deneme.jpg",{type:"image/jpeg"}));
        var g=document.getElementById("dosya");g.files=dt.files;g.dispatchEvent(new Event("change"));
        return bekle(function(){return document.getElementById("metin").value&&document.querySelectorAll("#sonuc .res").length},150000);   // soğuk açılışta ilk Vision okuması uzun sürebilir
      }).then(function(){
        log({ok:true,kopru:!!yerelKopru(),metin:document.getElementById("metin").value,durum:document.getElementById("st").textContent,
             kart:document.querySelectorAll("#sonuc .res").length,ms:Date.now()-t0,okuma_ms:Date.now()-t1});
      }).catch(function(e){log({ok:false,hata:String(e&&e.message||e),kopru:typeof yerelKopru==="function"&&!!yerelKopru(),
             durum:(document.getElementById("st")||{}).textContent||""})});
    })();
    """
    #endif
}
