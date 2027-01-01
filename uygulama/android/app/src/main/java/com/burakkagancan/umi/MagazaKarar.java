package com.burakkagancan.umi;

import com.android.billingclient.api.BillingClient.BillingResponseCode;
import com.android.billingclient.api.Purchase;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Calendar;
import java.util.GregorianCalendar;
import java.util.List;
import java.util.TimeZone;

/**
 * Umi Premium hakkının saf mantığı (MagazaKararTest sınar); iPhone'daki MagazaCekirdek.swift'in karşılığı, sözleşme
 * belgeler/mimari/magaza.md. Ürün kimlikleri uygulama/arac/urunler.json ile aynı (test/magaza_urun.js denetler).
 */
final class MagazaKarar {

    static final String AYLIK = "umi_premium_aylik";
    static final String YILLIK = "umi_premium_yillik";
    static final List<String> OMURLER = Arrays.asList("umi_omur_t1", "umi_omur_t2", "umi_omur_t3", "umi_omur_t4");
    static final String TAMAM = "tamam", BEKLIYOR = "bekliyor", IPTAL = "iptal";

    /** Hesaptaki bir alım. zaman: ilk ödeme anı (ms); yenilemede değişmez. yenile: abonelik kendiliğinden yenilenecek mi. */
    static final class Alim {

        final List<String> urunler;
        final int durum;
        final boolean onayli, yenile;
        final long zaman;

        Alim(List<String> urunler, int durum, boolean onayli, long zaman, boolean yenile) {
            this.urunler = urunler;
            this.durum = durum;
            this.onayli = onayli;
            this.zaman = zaman;
            this.yenile = yenile;
        }

        boolean odendi() {
            return durum == Purchase.PurchaseState.PURCHASED;
        }
    }

    /** Sayfaya giden hak. bitis yalnız abonelikte (ms), ömür boyunda null. */
    static final class Hak {

        final String urun, plan;
        final Long bitis;
        final boolean yenile;

        Hak(String urun, String plan, Long bitis, boolean yenile) {
            this.urun = urun;
            this.plan = plan;
            this.bitis = bitis;
            this.yenile = yenile;
        }

        @Override
        public String toString() {
            return urun + "|" + bitis + "|" + yenile;
        }
    }

    private MagazaKarar() {}

    static String plan(String urun) {
        if (AYLIK.equals(urun)) return "aylik";
        if (YILLIK.equals(urun)) return "yillik";
        return OMURLER.contains(urun) ? "omur" : null;
    }

    static boolean abonelik(String urun) {
        return AYLIK.equals(urun) || YILLIK.equals(urun);
    }

    /**
     * Google aboneliğin bitişini cihaza vermez; listede olması "şu an geçerli" demektir. Sayfanın istediği bitiş, ilk ödemeden
     * başlayıp şimdiden sonraki ilk dönem sonudur; o anda mağazaya yeniden sorulur.
     */
    static long donemSonu(long ilk, boolean yillik, long simdi) {
        Calendar c = new GregorianCalendar(TimeZone.getTimeZone("UTC"));
        for (int n = 1; ; n++) {
            c.setTimeInMillis(ilk);
            c.add(yillik ? Calendar.YEAR : Calendar.MONTH, n);
            if (c.getTimeInMillis() > simdi) return c.getTimeInMillis();
        }
    }

    /** Ömür boyu her zaman önce; yoksa bitişi en geç olan abonelik. Bekleyen ödeme ve tanınmayan ürün hak vermez. */
    static Hak hak(List<Alim> alimlar, long simdi) {
        Hak en = null;
        for (Alim a : alimlar) {
            if (!a.odendi()) continue;
            for (String u : a.urunler) {
                String p = plan(u);
                if (p == null) continue;
                if (p.equals("omur")) return new Hak(u, p, null, true);
                long bitis = donemSonu(a.zaman, YILLIK.equals(u), simdi);
                if (en == null || bitis > en.bitis) en = new Hak(u, p, bitis, a.yenile);
            }
        }
        return en;
    }

    /** Biten alım mağazanın listesine geç düşebilir: listede görünene dek hak sayılır. */
    static List<Alim> birlestir(List<Alim> liste, List<Alim> yeniBiten) {
        List<Alim> l = new ArrayList<>(liste);
        l.addAll(bekleyenler(liste, yeniBiten));
        return l;
    }

    static List<Alim> bekleyenler(List<Alim> liste, List<Alim> yeniBiten) {
        List<Alim> kalan = new ArrayList<>();
        for (Alim y : yeniBiten) {
            boolean gorundu = !y.odendi();
            for (Alim a : liste) if (a.odendi() && a.urunler.containsAll(y.urunler)) gorundu = true;
            if (!gorundu) kalan.add(y);
        }
        return kalan;
    }

    /** Onaylanmayan alımı Google üç gün sonra iade eder; bekleyen ödeme onaylanamaz. */
    static boolean onayIster(Alim a) {
        if (!a.odendi() || a.onayli) return false;
        for (String u : a.urunler) if (plan(u) != null) return true;
        return false;
    }

    private static boolean bekliyor(List<Alim> alimlar, String urun) {
        for (Alim a : alimlar) if (a.durum == Purchase.PurchaseState.PENDING && a.urunler.contains(urun)) return true;
        return false;
    }

    /** Hesaptaki alımlardan sonuç: ödeme ekranı yanıtsız kapandığında okunur. */
    static String hesaptan(List<Alim> alimlar, String urun, long simdi) {
        if (hak(alimlar, simdi) != null) return TAMAM;
        return bekliyor(alimlar, urun) ? BEKLIYOR : IPTAL;
    }

    /** Ödeme ekranının yanıtı; null: hesaptaki alımlara bakılır, "": hata. */
    static String yanittan(int kod, List<Alim> alimlar, String urun, long simdi) {
        switch (kod) {
            case BillingResponseCode.OK:
                String s = hesaptan(alimlar, urun, simdi);
                return IPTAL.equals(s) ? null : s;
            case BillingResponseCode.ITEM_ALREADY_OWNED:
            // Bağlantı ödeme sürerken koptuysa para alınmış olabilir: hata demeden önce hesap okunur.
            case BillingResponseCode.SERVICE_DISCONNECTED:
            case BillingResponseCode.SERVICE_UNAVAILABLE:
            case BillingResponseCode.NETWORK_ERROR:
            case BillingResponseCode.ERROR:
                return null;
            case BillingResponseCode.USER_CANCELED:
                return IPTAL;
            default:
                return "";
        }
    }
}
