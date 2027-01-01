package com.burakkagancan.umi;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/** Cihaz içi okumanın Android'siz kısmı (OkumaKararTest sınar). iPhone'daki YerelOkuma.swift ile aynı kurallar. */
final class OkumaKarar {

    /** Çalışma boyu (px), okuma bütçesi (ms), yarımların binme oranı: YerelOkuma.swift ile aynı. */
    static final int EN_UZUN = 2400;
    static final double BUTCE_MS = 800, BINDIRME = 0.2;

    /**
     * ML Kit'in ham güveni Apple'ınkinden düşük dağılır. Bu iki ham sınır, js/yerel_oku.js YEREL_AYAR'daki alt ve eşik değerlerine
     * oturtulur; web kodu iki telefonda aynı kuralla karar verir (ölçüm: belgeler/mimari/okuma.md §6, Android).
     */
    static final double HAM_ALT = 0.60, HAM_ESIK = 0.75, ALT = 0.50, ESIK = 0.80;

    /** Sınama etiketi ve her satırından aranan iki sözcük: YerelOkuma.swift sinamaSatirlar ve sinamaBeklenen. */
    static final String[] SINAMA_SATIR = {
        "TR Bitter Cikolata. Icindekiler: Kakao kitlesi, seker, kakao yagi, yagi azaltilmis kakao tozu, peynir alti",
        "suyu tozu, sade yag (sut), emulgatorler (soya lesitini, poligliserol polirisinoleat), aroma verici. Kakao",
        "kuru maddesi en az %60. Eser miktarda gluten, yumurta, yer fistigi ve sert kabuklu meyveler",
        "icerebilir. EN Dark Chocolate. Ingredients: Cocoa mass, sugar, cocoa butter, fat reduced cocoa",
        "powder, whey powder, butter oil (milk), emulsifiers (soy lecithin, polyglycerol polyricinoleate),",
        "flavouring. Cocoa solids: 60% minimum. May contain traces of gluten, egg, peanuts and nuts."
    };
    static final String[][] SINAMA_BEKLENEN = {
        { "bitter", "peynir" },
        { "lesitini", "polirisinoleat" },
        { "miktarda", "yumurta" },
        { "ingredients", "reduced" },
        { "whey", "polyglycerol" },
        { "traces", "peanuts" }
    };

    /** Süren iş bu kadar sürdüyse (ms) takılmış sayılır. Açılıştaki ısınma modeli yükler, yavaş telefonda 6 sn'yi aşar: sınırı ayrıdır. */
    static final long TAKILMA = 6000, ISINMA_TAKILMA = 20000;

    private OkumaKarar() {}

    /** Takılmış iş varken yeni okuma beklemeden MESGUL döner, sayfa sunucu yoluna geçer. */
    static boolean takildi(long gecenMs, boolean isinma) {
        return gecenMs > (isinma ? ISINMA_TAKILMA : TAKILMA);
    }

    /** Ham güven (0-1) -> Apple ölçeği (0-1): üç doğru parça, sınırlarda birleşir, hep artar. */
    static double olcekle(double ham) {
        double h = Math.min(1, Math.max(0, ham));
        if (h < HAM_ALT) return h * ALT / HAM_ALT;
        if (h < HAM_ESIK) return ALT + (h - HAM_ALT) * (ESIK - ALT) / (HAM_ESIK - HAM_ALT);
        return ESIK + (h - HAM_ESIK) * (1 - ESIK) / (1 - HAM_ESIK);
    }

    /** Karşılaştırma biçimi: küçük harf, boşluksuz. */
    static String sade(String s) {
        return s.toLowerCase(Locale.ROOT).replaceAll("\\s+", "");
    }

    /** Model süresinde yanıt vermediyse (null) hüküm yoktur: sağlam ama beklenen 0; sayfa cihaz okumasını kapatmaz, katkıyı da açmaz. */
    static int beklenen(String okunan) {
        return okunan == null ? 0 : SINAMA_BEKLENEN.length;
    }

    static int bulunan(String okunan) {
        return okunan == null ? 0 : sinamaBulunan(okunan);
    }

    static int sinamaBulunan(String okunan) {
        String o = sade(okunan);
        int n = 0;
        for (String[] satir : SINAMA_BEKLENEN) for (String s : satir) if (o.contains(s)) {
            n++;
            break;
        }
        return n;
    }

    /** Uzun kenar boyunca %20 binen iki yarım: {x, y, en, boy}. Küçük görüntüde boş. */
    static List<int[]> yarimlar(int w, int h) {
        if (w < 16 || h < 16) return new ArrayList<>();
        int p = (int) Math.round(Math.max(w, h) / (2 - BINDIRME));
        return w >= h
            ? new ArrayList<>(Arrays.asList(new int[] { 0, 0, p, h }, new int[] { w - p, 0, p, h }))
            : new ArrayList<>(Arrays.asList(new int[] { 0, 0, w, p }, new int[] { 0, h - p, w, p }));
    }

    static boolean icinde(int[] r, double x, double y) {
        return x >= r[0] && x < r[0] + r[2] && y >= r[1] && y < r[1] + r[3];
    }

    /** Bir geçiş daha ancak geçen süre + geçiş ortalaması bütçeyi aşmıyorsa başlar. */
    static boolean sigar(double gecenMs, int gecis) {
        return gecenMs + gecenMs / gecis <= BUTCE_MS;
    }

    /** Uzun kenarı EN_UZUN'u geçmeyecek küçültme oranı (büyütme yok). */
    static double oran(int w, int h) {
        return Math.min(1, (double) EN_UZUN / Math.max(1, Math.max(w, h)));
    }

    /** Dosyayı belleğe açarken 2'nin kuvveti küçültme: sonuç EN_UZUN'un altına inmez. */
    static int ornekleme(int w, int h) {
        int n = 1;
        while (Math.max(w, h) / (n * 2) >= EN_UZUN) n *= 2;
        return n;
    }

    /** ML Kit UPC-A'yı 12 haneyle verir; iPhone başına 0 koyup EAN-13 der. */
    static String upcA(String deger) {
        return deger.length() == 12 ? "0" + deger : deger;
    }

    /** Okunan satırlar: ilk geçiş olduğu gibi, sonraki geçişlerden yalnız daha önce görülmeyen satırlar eklenir. */
    static final class Metin {

        private final List<String> satir = new ArrayList<>();
        private final Set<String> gorulen = new HashSet<>();
        private double agirlik;
        private int harf;

        void ilk(String s, float guven) {
            satir.add(s);
            gorulen.add(sade(s));
            agirlik += (double) guven * s.length();
            harf += s.length();
        }

        void ek(String s) {
            if (gorulen.add(sade(s))) satir.add(s);
        }

        String metin() {
            return String.join("\n", satir);
        }

        /** Satır güveni x harf / toplam harf, Apple ölçeğinde; 0-1. */
        double guven() {
            return harf == 0 ? 0 : olcekle(agirlik / harf);
        }
    }
}
