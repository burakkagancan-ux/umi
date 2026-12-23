/* "Sonuca dön" bağlantısı (Ansiklopedi, Yöntem): dönülecek sonuç varsa görünür. Yazan ve geri getiren: js/arayuz_sonuc.js sonucSakla/sonucGeriAl */
(function(){
  var a=document.getElementById("sonucadon");if(!a)return;
  function bak(){var o=null;try{o=JSON.parse(sessionStorage.getItem("umi_son_sonuc")||"null")}catch(e){}a.hidden=!(o&&typeof o.text==="string"&&o.text.trim())}
  bak();
  window.addEventListener("pageshow",bak);   // tarayıcının geri tuşuyla bellekten dönen sayfa
})();
