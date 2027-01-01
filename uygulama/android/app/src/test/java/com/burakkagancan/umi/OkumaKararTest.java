package com.burakkagancan.umi;

import static org.junit.Assert.assertArrayEquals;
import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.util.List;
import org.junit.Test;

public class OkumaKararTest {

    /** Isınan model takılmış sayılmaz: 6-20 sn arası ısınmada okuma sırada bekler, aynı süredeki okuma takılmıştır. */
    @Test
    public void isinmaninTakilmaSiniriAyri() {
        assertFalse(OkumaKarar.takildi(6000, false));
        assertTrue(OkumaKarar.takildi(6001, false));
        assertFalse(OkumaKarar.takildi(6001, true));
        assertFalse(OkumaKarar.takildi(20000, true));
        assertTrue(OkumaKarar.takildi(20001, true));
    }

    @Test
    public void sadeKucukHarfVeBosluksuz() {
        assertEquals("sütvepeynir", OkumaKarar.sade(" SÜT ve\n Peynir\t"));
    }

    /** Yanıt gelmediyse hüküm yok (0/0, eşit: sağlam); boş ya da yanlış okuma bozuk modeldir (0/6). */
    @Test
    public void yanitsizSinamaHukumDegil() {
        assertEquals(0, OkumaKarar.beklenen(null));
        assertEquals(0, OkumaKarar.bulunan(null));
        assertEquals(6, OkumaKarar.beklenen(""));
        assertEquals(0, OkumaKarar.bulunan(""));
        assertEquals(6, OkumaKarar.bulunan(String.join("\n", OkumaKarar.SINAMA_SATIR)));
    }

    /** Sınama etiketi kendi beklenen sözcüklerini taşır; her satır ikisinden biriyle tanınır, ikisi de yoksa sayılmaz. */
    @Test
    public void sinamaEtiketi() {
        String hepsi = String.join("\n", OkumaKarar.SINAMA_SATIR);
        assertEquals(6, OkumaKarar.SINAMA_SATIR.length);
        assertEquals(6, OkumaKarar.sinamaBulunan(hepsi));
        assertEquals(6, OkumaKarar.sinamaBulunan(hepsi.replace("Bitter", "B1tt3r")));
        assertEquals(5, OkumaKarar.sinamaBulunan(hepsi.replace("whey", "wney").replace("polyglycerol", "po1yg1ycero1")));
        assertEquals(0, OkumaKarar.sinamaBulunan(""));
        for (int i = 0; i < 6; i++) assertEquals(1, OkumaKarar.sinamaBulunan(OkumaKarar.SINAMA_SATIR[i]));
    }

    /** 1800x1000: yarım 1000 px, 200 px binerek; toplam uzun kenarı tam kaplar. */
    @Test
    public void yarimlarUzunKenarBoyunca() {
        List<int[]> y = OkumaKarar.yarimlar(1800, 1000);
        assertEquals(2, y.size());
        assertArrayEquals(new int[] { 0, 0, 1000, 1000 }, y.get(0));
        assertArrayEquals(new int[] { 800, 0, 1000, 1000 }, y.get(1));
        y = OkumaKarar.yarimlar(900, 1800);
        assertArrayEquals(new int[] { 0, 0, 900, 1000 }, y.get(0));
        assertArrayEquals(new int[] { 0, 800, 900, 1000 }, y.get(1));
        assertTrue(OkumaKarar.yarimlar(15, 1000).isEmpty());
        assertTrue(OkumaKarar.yarimlar(1000, 15).isEmpty());
        assertEquals(2, OkumaKarar.yarimlar(16, 16).size());
    }

    @Test
    public void icindeSinirlari() {
        int[] r = { 800, 100, 1000, 500 };
        assertTrue(OkumaKarar.icinde(r, 800, 100));
        assertTrue(OkumaKarar.icinde(r, 1799.5, 599.5));
        assertFalse(OkumaKarar.icinde(r, 1800, 300));
        assertFalse(OkumaKarar.icinde(r, 799, 300));
        assertFalse(OkumaKarar.icinde(r, 900, 600));
        assertFalse(OkumaKarar.icinde(r, 900, 99));
    }

    /** Bütçe 800 ms: bir geçiş 400 ms sürdüyse ikincisi sığar, 401 sürdüyse sığmaz; iki geçiş 540 sürdüyse üçüncü sığmaz. */
    @Test
    public void butce() {
        assertTrue(OkumaKarar.sigar(400, 1));
        assertFalse(OkumaKarar.sigar(401, 1));
        assertTrue(OkumaKarar.sigar(533, 2));
        assertFalse(OkumaKarar.sigar(540, 2));
    }

    @Test
    public void kucultme() {
        assertEquals(1, OkumaKarar.oran(1800, 1000), 0);
        assertEquals(1, OkumaKarar.oran(2400, 100), 0);
        assertEquals(0.5, OkumaKarar.oran(1000, 4800), 1e-9);
        assertEquals(1, OkumaKarar.ornekleme(4799, 100));
        assertEquals(2, OkumaKarar.ornekleme(100, 4800));
        assertEquals(4, OkumaKarar.ornekleme(9600, 100));
    }

    @Test
    public void upcA() {
        assertEquals("0012345678905", OkumaKarar.upcA("012345678905"));
        assertEquals("4006381333931", OkumaKarar.upcA("4006381333931"));
    }

    /** İkinci geçişten yalnız yeni satır gelir; güven ilk geçişin harf ağırlıklı ortalamasıdır: (1.0x4 + 0.5x12) / 16 = 0.625, ölçekte 0.55. */
    @Test
    public void satirlarBirlesir() {
        OkumaKarar.Metin m = new OkumaKarar.Metin();
        assertEquals(0, m.guven(), 0);
        m.ilk("Süt.", 1f);
        m.ilk("Buğday unu 1", 0.5f);
        m.ek("BUĞDAY  UNU 1");
        m.ek("Tuz");
        m.ek("tuz");
        assertEquals("Süt.\nBuğday unu 1\nTuz", m.metin());
        assertEquals(0.55, m.guven(), 1e-9);
    }

    /** Ham 0.60 -> 0.50 (altı Google'a gider), ham 0.75 -> 0.80 (altı "okuma net değil"). */
    @Test
    public void guvenOlcegi() {
        double[][] beklenen = { { -1, 0 }, { 0, 0 }, { 0.3, 0.25 }, { 0.6, 0.5 }, { 0.65, 0.6 }, { 0.75, 0.8 }, { 0.875, 0.9 }, { 1, 1 }, { 2, 1 } };
        for (double[] b : beklenen) assertEquals("ham " + b[0], b[1], OkumaKarar.olcekle(b[0]), 1e-9);
        assertTrue(OkumaKarar.olcekle(0.599) < 0.5);
        assertTrue(OkumaKarar.olcekle(0.749) < 0.8);
        for (int i = 1; i <= 100; i++) assertTrue("artmıyor: " + i, OkumaKarar.olcekle(i / 100.0) > OkumaKarar.olcekle((i - 1) / 100.0));
    }

    /** Aynı yazı ilk geçişte iki kez görüldüyse ikisi de kalır (iPhone ile aynı). */
    @Test
    public void ilkGecisElenmez() {
        OkumaKarar.Metin m = new OkumaKarar.Metin();
        m.ilk("tuz", 1f);
        m.ilk("tuz", 1f);
        assertEquals("tuz\ntuz", m.metin());
    }
}
