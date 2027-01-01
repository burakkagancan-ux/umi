# Umi Android'in saf kararları (satın alma, okuma, yazı boyu) için bozmalar. Kurallar: belgeler/mimari/magaza.md, okuma.md §6.
#   S=~/.claude/skills/kanitli-yeniden-yapilanma/scripts
#   python3 $S/yama-uret.py belgeler/bozma/android_karar_liste.py belgeler/bozma/android-karar
#   bash $S/bozma-turu.sh -n 32 -t "bash uygulama/test/android_karar_test.sh" belgeler/bozma/android-karar   (JAVA_HOME: JDK 17)
J = 'uygulama/android/app/src/main/java/com/burakkagancan/umi/'
M, O, Y = J + 'MagazaKarar.java', J + 'OkumaKarar.java', J + 'YaziOlcegi.java'
BOZMALAR = [
    ('00-kontrol', M, 'return durum == Purchase.PurchaseState.PURCHASED;', 'return durum != Purchase.PurchaseState.PURCHASED;', 'ödenen alım ödenmiş sayılır'),
    ('01-plan-karisir', M, 'if (YILLIK.equals(urun)) return "yillik";', 'if (YILLIK.equals(urun)) return "aylik";', 'yıllık ürünün planı yıllıktır'),
    ('02-taninmayan-hak', M, 'return OMURLER.contains(urun) ? "omur" : null;', 'return "omur";', 'tanınmayan ürün hak vermez'),
    ('03-donem-ay', M, 'c.add(yillik ? Calendar.YEAR : Calendar.MONTH, n);', 'c.add(Calendar.MONTH, n);', 'yıllık plan yıl dönümünde biter'),
    ('04-donem-sinir', M, 'if (c.getTimeInMillis() > simdi) return', 'if (c.getTimeInMillis() >= simdi) return', 'bitiş şimdiden sonradır, şimdi değil'),
    ('05-ay-sonu-kayar', M, '            c.setTimeInMillis(ilk);\n            c.add(yillik ? Calendar.YEAR : Calendar.MONTH, n);', '            if (n == 1) c.setTimeInMillis(ilk);\n            c.add(yillik ? Calendar.YEAR : Calendar.MONTH, 1);', "31'inde başlayan plan şubattan sonra yine 31'inde biter"),
    ('06-bekleyen-hak', M, 'if (!a.odendi()) continue;', 'if (false) continue;', 'bekleyen ödeme hak vermez'),
    ('07-omur-sonra', M, 'if (p.equals("omur")) return new Hak(u, p, null, true);', 'if (p.equals("omur")) { if (en == null) en = new Hak(u, p, Long.MIN_VALUE, true); continue; }', 'ömür boyu aboneliğin önündedir'),
    ('08-erken-biten', M, 'bitis > en.bitis', 'bitis < en.bitis', 'iki abonelikten geç biten gösterilir'),
    ('09-yenile-kaybolur', M, 'en = new Hak(u, p, bitis, a.yenile);', 'en = new Hak(u, p, bitis, true);', 'iptal edilen abonelik yenilenmez diye gösterilir'),
    ('10-biten-unutulur', M, 'l.addAll(bekleyenler(liste, yeniBiten));', 'l.addAll(new ArrayList<>());', 'biten alım listede görünene dek hak sayılır'),
    ('11-gorunen-kalir', M, 'a.urunler.containsAll(y.urunler)) gorundu = true;', 'a.urunler.containsAll(y.urunler)) gorundu = false;', 'listede görünen alım bekleyenlerden düşer'),
    ('12-odenmeyen-gorundu', M, 'if (a.odendi() && a.urunler', 'if (a.urunler', 'listedeki bekleyen ödeme, biten alımın görünmesi değildir'),
    ('13-odenmeyen-tutulur', M, 'boolean gorundu = !y.odendi();', 'boolean gorundu = false;', 'ödenmemiş alım bekleyen hak olmaz'),
    ('14-onayli-yeniden', M, 'if (!a.odendi() || a.onayli) return false;', 'if (!a.odendi()) return false;', 'onaylı alım yeniden onaylanmaz'),
    ('15-bekleyen-onay', M, 'if (!a.odendi() || a.onayli) return false;', 'if (a.onayli) return false;', 'bekleyen ödeme onaylanamaz'),
    ('16-onay-istenmez', M, 'if (plan(u) != null) return true;', 'if (plan(u) == null) return true;', 'Umi ürünü onaylanır, tanınmayan onaylanmaz'),
    ('17-baska-bekleyen', M, 'PENDING && a.urunler.contains(urun)', 'PENDING', 'başka ürünün bekleyen ödemesi bu alımı bekliyor yapmaz'),
    ('18-bekleyen-iptal', M, '? BEKLIYOR : IPTAL;', '? IPTAL : IPTAL;', 'bekleyen ödeme iptal diye söylenmez'),
    ('19-ok-ama-yok', M, 'return IPTAL.equals(s) ? null : s;', 'return s;', 'OK yanıtında liste boşsa iptal denmez, hesaba yeniden bakılır'),
    ('20-sahip-hata', M, 'case BillingResponseCode.ITEM_ALREADY_OWNED:\n                return null;', 'case BillingResponseCode.ITEM_ALREADY_OWNED:\n                return "";', 'zaten sahip olunan ürün hata değildir'),
    ('21-hata-iptal', M, 'default:\n                return "";', 'default:\n                return IPTAL;', 'hata kullanıcının iptali sayılmaz'),
    ('22-guven-sinir', O, 'HAM_ESIK = 0.75', 'HAM_ESIK = 0.70', "ham 0,75 Apple eşiği 0,80'e oturur"),
    ('23-guven-tasar', O, 'Math.min(1, Math.max(0, ham))', 'ham', 'güven 0-1 dışına çıkmaz'),
    ('24-sinama-iki-kez', O, '            n++;\n            break;', '            n++;', 'bir satır en çok bir kez sayılır'),
    ('25-binme-yok', O, 'BINDIRME = 0.2', 'BINDIRME = 0.0', 'yarımlar %20 biner'),
    ('26-kenar-disi', O, 'x < r[0] + r[2]', 'x <= r[0] + r[2]', 'sağ kenar yarımın dışındadır'),
    ('27-butce-asilir', O, 'return gecenMs + gecenMs / gecis <= BUTCE_MS;', 'return gecenMs <= BUTCE_MS;', 'sıradaki geçiş bütçeyi aşacaksa başlamaz'),
    ('28-buyutur', O, 'return Math.min(1, (double) EN_UZUN', 'return Math.max(0, (double) EN_UZUN', 'küçük görüntü büyütülmez'),
    ('29-ornek-fazla', O, '/ (n * 2) >= EN_UZUN', '/ n >= EN_UZUN', 'belleğe açarken çalışma boyunun altına inilmez'),
    ('30-upca-ham', O, 'return deger.length() == 12 ? "0" + deger : deger;', 'return deger;', '12 haneli UPC-A başına 0 alır'),
    ('31-tekrar-satir', O, 'if (gorulen.add(sade(s))) satir.add(s);', 'satir.add(s);', 'sonraki geçişin tekrar satırı eklenmez'),
    ('32-yazi-sinirsiz', Y, 'return Math.min(EN_COK, Math.round(olcek * 100));', 'return Math.round(olcek * 100);', "yazı boyu %130'u geçmez"),
]
