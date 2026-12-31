/* iOS uygulamasının yerel yetenekleri (28.12.2026): titreşim (@capacitor/haptics) ve paylaşım menüsü (@capacitor/share).
   iOS web görünümünde navigator.vibrate yok, a[download] da hiçbir şey yapmaz. Tarayıcıda, eklenti yoksa ve eski derlemede
   bugünkü web davranışı sürer. Hiçbir işlev hata fırlatmaz. */
function yerelEklenti(ad){
  try{var C=window.Capacitor;return C&&typeof C.isNativePlatform==="function"&&C.isNativePlatform()&&C.Plugins&&C.Plugins[ad]||null}catch(e){return null}
}
/* Barkod bulundu: kısa "tamam" titreşimi */
function yerelTitret(){
  var H=yerelEklenti("Haptics");
  try{
    if(H&&typeof H.notification==="function"){var p=H.notification({type:"SUCCESS"});if(p&&typeof p.catch==="function")p.catch(function(){});return}
    if(navigator.vibrate)navigator.vibrate(60);
  }catch(e){}
}
/* Görsel kart navigator.share ile verilemediyse uygulamada metin yerel paylaşım menüsüyle verilir (eklenti görsel için diskte dosya ister).
   true: iş üstlenildi (oldu() paylaşılınca, olmadi() eklenti hata verince; vazgeçmede ikisi de çağrılmaz). false: eklenti yok, çağıran web yedeğini koşar. */
function yerelMetinPaylas(metin,baslik,oldu,olmadi){
  var S=yerelEklenti("Share");
  if(!S||typeof S.share!=="function")return false;
  try{S.share({text:metin,title:baslik}).then(oldu,function(e){if(!/cancel/i.test(e&&e.message||""))olmadi()})}catch(e){return false}
  return true;
}
/* Android'in geri tuşu (MainActivity.java her basışta çağırır): açık alt sayfa, karşılaştırma ve Kaydedilen Ürünlerim adresi değiştirmez,
   sayfa geçmişinde yoktur; önce onlar kapanır. true: bir şey kapandı. false: kabuk sayfa geçmişinde geri gider, o da yoksa arka plana geçer. */
function uygulamaGeri(){
  var s=document.getElementById("sheet"),b=document.body.classList;
  if(s&&!s.hidden){closeSheet();return true}
  if(b.contains("mode-kars")){closeCompare();return true}
  if(b.contains("mode-kayit")){kayitKapat();return true}
  return false;
}
