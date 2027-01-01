package com.burakkagancan.umi;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import org.junit.Test;

public class BaglantiSirasiTest {

    private final List<String> olan = new ArrayList<>();
    private final BaglantiSirasi sira = new BaglantiSirasi();

    private boolean ekle(String ad) {
        return sira.ekle(() -> olan.add(ad), () -> olan.add(ad + " hata"));
    }

    @Test
    public void ayniAndaGelenlerTekBaglantiyiBekler() {
        assertTrue(ekle("fiyat"));
        assertFalse(ekle("hak"));
        assertTrue(olan.isEmpty());
        sira.bitti(true);
        assertEquals(Arrays.asList("fiyat", "hak"), olan);
    }

    @Test
    public void baglantiOlmazsaHepsiHataAlirSonrakiYenidenBaglanir() {
        ekle("fiyat");
        ekle("hak");
        sira.bitti(false);
        assertEquals(Arrays.asList("fiyat hata", "hak hata"), olan);
        assertTrue(ekle("yeniden"));
    }

    @Test
    public void isIcindenGelenIstekSonrakiBaglantiyiBekler() {
        boolean[] yeni = new boolean[1];
        sira.ekle(() -> yeni[0] = ekle("iç"), () -> {});
        sira.bitti(true);
        assertTrue(yeni[0]);
        assertTrue(olan.isEmpty());
        sira.bitti(true);
        assertEquals(Arrays.asList("iç"), olan);
    }
}
