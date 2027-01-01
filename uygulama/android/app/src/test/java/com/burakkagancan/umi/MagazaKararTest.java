package com.burakkagancan.umi;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import com.android.billingclient.api.BillingClient.BillingResponseCode;
import com.android.billingclient.api.Purchase.PurchaseState;
import java.time.Instant;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import org.junit.Test;

public class MagazaKararTest {

    private static final String AY = "umi_premium_aylik", YIL = "umi_premium_yillik", OMUR = "umi_omur_t3";
    private static final long SIMDI = an("2027-03-10T12:00:00Z");
    private static final List<MagazaKarar.Alim> YOK = Collections.emptyList();

    private static long an(String iso) {
        return Instant.parse(iso).toEpochMilli();
    }

    private static MagazaKarar.Alim alim(String urun, int durum, String ilk, boolean yenile) {
        return new MagazaKarar.Alim(Collections.singletonList(urun), durum, false, an(ilk), yenile);
    }

    private static MagazaKarar.Alim odendi(String urun, String ilk, boolean yenile) {
        return alim(urun, PurchaseState.PURCHASED, ilk, yenile);
    }

    private static final MagazaKarar.Alim AYLIK = odendi(AY, "2027-01-25T08:00:00Z", true);
    private static final MagazaKarar.Alim YILLIK = odendi(YIL, "2026-06-01T00:00:00Z", false);
    private static final MagazaKarar.Alim OMURLUK = odendi(OMUR, "2026-05-01T00:00:00Z", false);
    private static final MagazaKarar.Alim BEKLEYEN = alim(OMUR, PurchaseState.PENDING, "2027-03-10T11:00:00Z", false);
    private static final MagazaKarar.Alim BASKA = odendi("baska.urun", "2027-03-01T00:00:00Z", true);

    @Test
    public void planlar() {
        assertEquals("aylik", MagazaKarar.plan(AY));
        assertEquals("yillik", MagazaKarar.plan(YIL));
        for (int i = 1; i <= 4; i++) assertEquals("omur", MagazaKarar.plan("umi_omur_t" + i));
        assertNull(MagazaKarar.plan("umi_omur_t5"));
        assertNull(MagazaKarar.plan(null));
        assertTrue(MagazaKarar.abonelik(AY) && MagazaKarar.abonelik(YIL));
        assertFalse(MagazaKarar.abonelik(OMUR));
    }

    @Test
    public void donemSonuSimdidenSonrakiIlkYenileme() {
        long ilk = an("2027-01-25T08:00:00Z");
        assertEquals(an("2027-03-25T08:00:00Z"), MagazaKarar.donemSonu(ilk, false, SIMDI));
        assertEquals(an("2027-02-25T08:00:00Z"), MagazaKarar.donemSonu(ilk, false, ilk));
        // Tam yenileme anında bir sonraki dönem: bitişi "şimdi" olan hak hemen kapanırdı.
        assertEquals(an("2027-04-25T08:00:00Z"), MagazaKarar.donemSonu(ilk, false, an("2027-03-25T08:00:00Z")));
        assertEquals(an("2027-06-01T00:00:00Z"), MagazaKarar.donemSonu(an("2025-06-01T00:00:00Z"), true, SIMDI));
        // Ayın 31'i kısa ayda son güne iner, sonraki uzun ayda 31'e döner.
        long son = an("2027-01-31T10:00:00Z");
        assertEquals(an("2027-02-28T10:00:00Z"), MagazaKarar.donemSonu(son, false, an("2027-02-10T00:00:00Z")));
        assertEquals(an("2027-03-31T10:00:00Z"), MagazaKarar.donemSonu(son, false, SIMDI));
    }

    @Test
    public void omurBoyuOnce() {
        MagazaKarar.Hak h = MagazaKarar.hak(Arrays.asList(YILLIK, OMURLUK), SIMDI);
        assertEquals(OMUR, h.urun);
        assertEquals("omur", h.plan);
        assertNull(h.bitis);
        assertTrue(h.yenile);
    }

    @Test
    public void ikiAboneliktenGecBiten() {
        for (List<MagazaKarar.Alim> l : Arrays.asList(Arrays.asList(AYLIK, YILLIK), Arrays.asList(YILLIK, AYLIK))) {
            MagazaKarar.Hak h = MagazaKarar.hak(l, SIMDI);
            assertEquals(YIL, h.urun);
            assertEquals("yillik", h.plan);
            assertEquals(an("2027-06-01T00:00:00Z"), (long) h.bitis);
            assertFalse(h.yenile);
        }
        assertTrue(MagazaKarar.hak(Collections.singletonList(AYLIK), SIMDI).yenile);
    }

    @Test
    public void bekleyenVeTaninmayanHakVermez() {
        assertNull(MagazaKarar.hak(YOK, SIMDI));
        assertNull(MagazaKarar.hak(Arrays.asList(BEKLEYEN, BASKA), SIMDI));
        assertNull(MagazaKarar.hak(Collections.singletonList(alim(AY, PurchaseState.UNSPECIFIED_STATE, "2027-03-01T00:00:00Z", true)), SIMDI));
    }

    @Test
    public void yeniBitenAlimListedeGorunenedekSayilir() {
        List<MagazaKarar.Alim> yeni = Arrays.asList(OMURLUK, BEKLEYEN);
        assertEquals(Collections.singletonList(OMURLUK), MagazaKarar.bekleyenler(Arrays.asList(AYLIK, BEKLEYEN), yeni));
        assertTrue(MagazaKarar.bekleyenler(Arrays.asList(AYLIK, OMURLUK), yeni).isEmpty());
        assertEquals(Arrays.asList(AYLIK, OMURLUK), MagazaKarar.birlestir(Collections.singletonList(AYLIK), yeni));
        assertEquals(Collections.singletonList(OMURLUK), MagazaKarar.birlestir(Collections.singletonList(OMURLUK), yeni));
    }

    @Test
    public void onayYalnizOdenenOnaylanmamisUmiAliminda() {
        assertTrue(MagazaKarar.onayIster(OMURLUK));
        assertTrue(MagazaKarar.onayIster(AYLIK));
        assertFalse(MagazaKarar.onayIster(BEKLEYEN));
        assertFalse(MagazaKarar.onayIster(BASKA));
        assertFalse(MagazaKarar.onayIster(new MagazaKarar.Alim(Collections.singletonList(AY), PurchaseState.PURCHASED, true, SIMDI, true)));
    }

    @Test
    public void odemeEkranininYaniti() {
        List<MagazaKarar.Alim> tamam = Collections.singletonList(OMURLUK), bekleyen = Collections.singletonList(BEKLEYEN);
        assertEquals("tamam", MagazaKarar.yanittan(BillingResponseCode.OK, tamam, OMUR, SIMDI));
        assertEquals("bekliyor", MagazaKarar.yanittan(BillingResponseCode.OK, bekleyen, OMUR, SIMDI));
        assertEquals("iptal", MagazaKarar.yanittan(BillingResponseCode.USER_CANCELED, YOK, OMUR, SIMDI));
        for (int kod : new int[] {
            BillingResponseCode.SERVICE_UNAVAILABLE,
            BillingResponseCode.SERVICE_DISCONNECTED,
            BillingResponseCode.NETWORK_ERROR,
            BillingResponseCode.ERROR
        }) assertNull("kod " + kod, MagazaKarar.yanittan(kod, YOK, OMUR, SIMDI));
        assertEquals("", MagazaKarar.yanittan(BillingResponseCode.ITEM_UNAVAILABLE, YOK, OMUR, SIMDI));
        assertNull(MagazaKarar.yanittan(BillingResponseCode.ITEM_ALREADY_OWNED, YOK, OMUR, SIMDI));
        assertNull(MagazaKarar.yanittan(BillingResponseCode.OK, YOK, OMUR, SIMDI));
    }

    @Test
    public void hesaptanSonuc() {
        assertEquals("tamam", MagazaKarar.hesaptan(Collections.singletonList(AYLIK), OMUR, SIMDI));
        assertEquals("bekliyor", MagazaKarar.hesaptan(Collections.singletonList(BEKLEYEN), OMUR, SIMDI));
        // Başka üründe bekleyen ödeme, bu alımın bekleyen ödemesi değildir.
        assertEquals("iptal", MagazaKarar.hesaptan(Collections.singletonList(BEKLEYEN), AY, SIMDI));
        assertEquals("iptal", MagazaKarar.hesaptan(YOK, AY, SIMDI));
    }
}
