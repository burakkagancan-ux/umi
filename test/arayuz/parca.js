// Arayüz takımının CI parçalaması (22.12.2026; O-16: belgeler/mimari/testler.md "CI"): sıralı dosya listesinden "i/n" parçasını seçer (i 1'den başlar).
// Parçalar ayrıktır, birleşimleri bütün listedir: her n dosyadan i'incisi alınır, böylece ağır dosyalar (çoğu test/kabul/) parçalara dağılır.
// Geçersiz yazım sessizce "hepsi" sayılmaz, hata fırlatır: yanlış yazılan parça bütün takımı her işte koşturur, süre sınırı aşılana dek kimse görmezdi.
// Matrisin (test.yml) 1/n … n/n olduğunu ve koşucunun parçayı uyguladığını test/arayuz_parca.js denetler.
function parcaSec(liste,parca){
  if(parca==null||parca==='')return liste.slice();
  const m=/^(\d+)\/(\d+)$/.exec(String(parca));
  if(!m)throw new Error('ARAYUZ_PARCA "i/n" biçiminde olmalı (ör. 2/3): '+parca);
  const i=+m[1],n=+m[2];
  if(n<1||i<1||i>n)throw new Error('ARAYUZ_PARCA aralık dışı (1 ≤ i ≤ n): '+parca);
  return liste.filter((_,k)=>k%n===i-1);
}
module.exports={parcaSec};
