package com.burakkagancan.umi;

/**
 * Android'in sayfa görünümü telefonun yazı boyunu sayfaya uygular (iPhone'unki uygulamaz). %130'a dek uyulur: arayüz testleri
 * dar ekranı bu orana kadar ölçer.
 */
final class YaziOlcegi {

    static final int EN_COK = 130;

    static int yuzde(float olcek) {
        return Math.min(EN_COK, Math.round(olcek * 100));
    }

    private YaziOlcegi() {}
}
