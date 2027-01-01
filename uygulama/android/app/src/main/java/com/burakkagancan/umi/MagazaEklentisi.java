package com.burakkagancan.umi;

import android.os.Handler;
import android.os.Looper;
import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClient.BillingResponseCode;
import com.android.billingclient.api.BillingClient.ProductType;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * JavaScript'te Plugins.UmiMagaza (js/magaza.js): Google Play Faturalandırma, sunucu yok. Yöntemler, yanıtlar ve "hakDegisti" olayı
 * iPhone'daki MagazaEklentisi.swift ile aynı. Okunamayan hesap reddedilir, "hak yok" denmez: sayfa bilinen hakkı korur.
 */
@CapacitorPlugin(name = "UmiMagaza")
public class MagazaEklentisi extends Plugin {

    /** Yanıt vermeyen mağaza ekrandaki düğmeyi kilitli bırakmaz. */
    private static final long SURE_MS = 15_000;
    /** Ödeme ekranından dönüldükten sonra yanıt gelmediyse hesaba bakılır. */
    private static final long DONUS_MS = 4_000;

    private interface Alimlar {
        void geldi(List<MagazaKarar.Alim> alimlar);
    }

    private final Handler ana = new Handler(Looper.getMainLooper());
    private final Map<String, ProductDetails> urunler = new HashMap<>();
    private BillingClient istemci;
    private PluginCall satinAlma;
    private String satinAlinan;
    /** Ödeme ekranı açıldı mı: açılmadan "vazgeçildi" denmez, açıldıktan sonra süre işlemez. */
    private boolean odemeAcildi;
    /** Biten ama hesap listesinde daha görünmeyen alımlar. */
    private List<MagazaKarar.Alim> yeniBiten = new ArrayList<>();
    /** Sayfaya son bildirilen hak; null: hiç okunamadı. */
    private String bilinen;

    @Override
    public void load() {
        istemci = BillingClient.newBuilder(getContext())
            .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
            .enableAutoServiceReconnection()
            .setListener((yanit, alinan) -> ana.post(() -> odemeBitti(yanit, alinan)))
            .build();
    }

    @Override
    protected void handleOnDestroy() {
        if (istemci != null) istemci.endConnection();
    }

    /** Yenileme, iptal, iade, geç onaylanan ödeme ve başka cihazdaki alım öne gelince okunur; hak değiştiyse sayfaya bildirilir. */
    @Override
    protected void handleOnResume() {
        PluginCall c = satinAlma;
        if (c == null) degisiklikBak();
        else if (odemeAcildi) ana.postDelayed(() -> { if (satinAlma == c) hesaptanBitir(false); }, DONUS_MS);
    }

    private final BaglantiSirasi baglanti = new BaglantiSirasi();

    private void degisiklikBak() {
        Runnable bos = () -> {};
        bagliyken(oku(a -> {
            MagazaKarar.Hak h = hakBul(a);
            if (satinAlma == null && !String.valueOf(h).equals(bilinen)) {
                bilinen = String.valueOf(h);
                notifyListeners("hakDegisti", new JSObject().put("hak", hakJson(h)));
            }
        }, bos), bos);
    }

    @PluginMethod
    public void urunler(PluginCall call) {
        List<String> istenen = new ArrayList<>();
        try {
            JSArray k = call.getArray("kimlikler", new JSArray());
            for (int i = 0; i < k.length(); i++) if (MagazaKarar.plan(k.getString(i)) != null) istenen.add(k.getString(i));
        } catch (JSONException e) {
            call.reject("Ürün kimlikleri bozuk", "girdi");
            return;
        }
        Tek tek = new Tek();
        Runnable hata = () -> { if (tek.bitir()) call.reject("Ürünler yüklenemedi", "urun"); };
        ana.post(() -> bagliyken(urunSorgusu(istenen, () -> {
            JSArray l = new JSArray();
            for (String k : istenen) {
                String f = urunler.containsKey(k) ? fiyat(urunler.get(k)) : null;
                if (f != null) l.put(new JSObject().put("kimlik", k).put("fiyat", f));
            }
            if (l.length() == 0) hata.run();
            else if (tek.bitir()) call.resolve(new JSObject().put("urunler", l));
        }), hata));
        ana.postDelayed(hata, SURE_MS);
    }

    @PluginMethod
    public void hak(PluginCall call) {
        hesap(call, a -> call.resolve(hakYaniti(a, null)), () -> call.reject("Google Play'e ulaşılamadı", "hak"));
    }

    @PluginMethod
    public void geriYukle(PluginCall call) {
        hesap(
            call,
            a -> call.resolve(hakYaniti(a, hakBul(a) == null ? "bulunamadi" : MagazaKarar.TAMAM)),
            () -> call.resolve(new JSObject().put("sonuc", "hata"))
        );
    }

    @PluginMethod
    public void satinAl(PluginCall call) {
        String urun = call.getString("kimlik");
        if (urun == null || MagazaKarar.plan(urun) == null) {
            call.reject("Ürün kimliği yok", "girdi");
            return;
        }
        ana.post(() -> {
            if (satinAlma != null) {
                call.reject("Satın alma sürüyor", "satin_alma");
                return;
            }
            satinAlma = call;
            satinAlinan = urun;
            odemeAcildi = false;
            Runnable hata = () -> { if (satinAlma == call && !odemeAcildi) satinAlmaHatasi(); };
            Runnable ac = () -> { if (satinAlma == call && !odemeAcildi) odemeyiAc(urun); };
            // Hesapta geçerli hak varken ikinci kez para alınmaz: hak sayfaya verilir.
            Alimlar bak = a -> {
                if (satinAlma != call || odemeAcildi) return;
                if (hakBul(a) != null) satinAlmaBitti(MagazaKarar.TAMAM, a);
                else if (urunler.containsKey(urun)) ac.run();
                else urunSorgusu(Collections.singletonList(urun), ac).run();
            };
            bagliyken(oku(bak, hata), hata);
            ana.postDelayed(hata, SURE_MS);
        });
    }

    private void odemeyiAc(String urun) {
        ProductDetails u = urunler.get(urun);
        BillingFlowParams.ProductDetailsParams.Builder p = u == null ? null : BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(u);
        if (p != null && MagazaKarar.abonelik(urun)) {
            ProductDetails.SubscriptionOfferDetails t = temelPlan(u);
            if (t == null) p = null;
            else p.setOfferToken(t.getOfferToken());
        }
        if (p == null || getActivity() == null) {
            satinAlmaHatasi();
            return;
        }
        odemeAcildi = true;
        BillingResult y = istemci.launchBillingFlow(
            getActivity(),
            BillingFlowParams.newBuilder().setProductDetailsParamsList(Collections.singletonList(p.build())).build()
        );
        if (y.getResponseCode() != BillingResponseCode.OK) odemeBitti(y, null);
    }

    private void odemeBitti(BillingResult yanit, List<Purchase> alinan) {
        List<MagazaKarar.Alim> liste = cevir(alinan);
        onayla(alinan);
        for (MagazaKarar.Alim a : liste) if (a.odendi()) yeniBiten.add(a);
        if (satinAlma == null) {
            degisiklikBak(); // ekran kapandıktan sonra gelen alım
            return;
        }
        int kod = yanit.getResponseCode();
        String sonuc = MagazaKarar.yanittan(kod, liste, satinAlinan, System.currentTimeMillis());
        if (sonuc == null) hesaptanBitir(kod != BillingResponseCode.OK);
        else if (sonuc.isEmpty()) satinAlmaHatasi();
        else satinAlmaBitti(sonuc, sonuc.equals(MagazaKarar.TAMAM) ? liste : null);
    }

    /** hataDendi: Google hata ya da "zaten alınmış" dedi; alım hesapta görünmüyorsa vazgeçme değil hatadır. */
    private void hesaptanBitir(boolean hataDendi) {
        PluginCall c = satinAlma;
        ana.postDelayed(() -> { if (c != null && satinAlma == c) satinAlmaHatasi(); }, SURE_MS);
        Runnable hata = () -> { if (c != null && satinAlma == c) satinAlmaHatasi(); };
        bagliyken(oku(a -> {
            if (c == null || satinAlma != c) return;
            String s = MagazaKarar.hesaptan(tumu(a), satinAlinan, System.currentTimeMillis());
            if (hataDendi && s.equals(MagazaKarar.IPTAL)) satinAlmaHatasi();
            else satinAlmaBitti(s, a);
        }, hata), hata);
    }

    /** alimlar null: hesap okunmadı, hak alanı yazılmaz (sayfa kaydı değiştirmez). */
    private void satinAlmaBitti(String sonuc, List<MagazaKarar.Alim> alimlar) {
        PluginCall c = satinAlma;
        if (c == null) return;
        satinAlma = null;
        c.resolve(alimlar == null ? new JSObject().put("sonuc", sonuc) : hakYaniti(alimlar, sonuc));
    }

    private void satinAlmaHatasi() {
        PluginCall c = satinAlma;
        satinAlma = null;
        if (c != null) c.reject("Satın alma tamamlanamadı", "satin_alma");
    }

    private List<MagazaKarar.Alim> tumu(List<MagazaKarar.Alim> alimlar) {
        return MagazaKarar.birlestir(alimlar, yeniBiten);
    }

    private MagazaKarar.Hak hakBul(List<MagazaKarar.Alim> alimlar) {
        return MagazaKarar.hak(tumu(alimlar), System.currentTimeMillis());
    }

    private JSObject hakYaniti(List<MagazaKarar.Alim> alimlar, String sonuc) {
        MagazaKarar.Hak h = hakBul(alimlar);
        bilinen = String.valueOf(h);
        JSObject y = new JSObject().put("hak", hakJson(h));
        return sonuc == null ? y : y.put("sonuc", sonuc);
    }

    private static Object hakJson(MagazaKarar.Hak h) {
        if (h == null) return JSONObject.NULL;
        return new JSObject()
            .put("urun", h.urun)
            .put("plan", h.plan)
            .put("bitis", h.bitis == null ? JSONObject.NULL : h.bitis)
            .put("yenile", h.yenile);
    }

    /** Aboneliğin indirimsiz temel planı. */
    private static ProductDetails.SubscriptionOfferDetails temelPlan(ProductDetails u) {
        if (u.getSubscriptionOfferDetails() == null) return null;
        for (ProductDetails.SubscriptionOfferDetails t : u.getSubscriptionOfferDetails()) if (t.getOfferId() == null) return t;
        return null;
    }

    private static String fiyat(ProductDetails u) {
        if (!MagazaKarar.abonelik(u.getProductId())) {
            ProductDetails.OneTimePurchaseOfferDetails t = u.getOneTimePurchaseOfferDetails();
            return t == null ? null : t.getFormattedPrice();
        }
        ProductDetails.SubscriptionOfferDetails t = temelPlan(u);
        if (t == null || t.getPricingPhases().getPricingPhaseList().isEmpty()) return null;
        return t.getPricingPhases().getPricingPhaseList().get(0).getFormattedPrice();
    }

    /** Yanıtın bir kez verilmesini sağlar: süre dolduktan sonra gelen mağaza yanıtı düşer. */
    private static final class Tek {

        private boolean bitti;

        boolean bitir() {
            if (bitti) return false;
            bitti = true;
            return true;
        }
    }

    private void hesap(PluginCall call, Alimlar is, Runnable olmadi) {
        Tek tek = new Tek();
        Runnable hata = () -> { if (tek.bitir()) olmadi.run(); };
        ana.post(() -> bagliyken(oku(a -> { if (tek.bitir()) is.geldi(a); }, hata), hata));
        ana.postDelayed(hata, SURE_MS);
    }

    private void bagliyken(Runnable is, Runnable hata) {
        if (istemci.isReady()) {
            is.run();
            return;
        }
        if (!baglanti.ekle(is, hata)) return;
        Tek tek = new Tek();
        // Yanıt hiç gelmezse sıra kilitli kalmasın: sonraki istek yeniden bağlanır.
        ana.postDelayed(() -> { if (tek.bitir()) baglanti.bitti(false); }, SURE_MS);
        istemci.startConnection(
            new BillingClientStateListener() {
                @Override
                public void onBillingSetupFinished(BillingResult y) {
                    ana.post(() -> { if (tek.bitir()) baglanti.bitti(y.getResponseCode() == BillingResponseCode.OK); });
                }

                @Override
                public void onBillingServiceDisconnected() {
                    ana.post(() -> { if (tek.bitir()) baglanti.bitti(false); });
                }
            }
        );
    }

    /** Abonelikler ve tek seferlikler ayrı sorulur (Google ikisini bir sorguda kabul etmez); gelen ürünler saklanır. */
    private Runnable urunSorgusu(List<String> kimlikler, Runnable bitince) {
        return () -> urunTuru(kimlikler, ProductType.SUBS, () -> urunTuru(kimlikler, ProductType.INAPP, bitince));
    }

    private void urunTuru(List<String> kimlikler, String tur, Runnable bitince) {
        List<QueryProductDetailsParams.Product> l = new ArrayList<>();
        for (String k : kimlikler) if (MagazaKarar.abonelik(k) == tur.equals(ProductType.SUBS)) l.add(
            QueryProductDetailsParams.Product.newBuilder().setProductId(k).setProductType(tur).build()
        );
        if (l.isEmpty()) {
            bitince.run();
            return;
        }
        istemci.queryProductDetailsAsync(QueryProductDetailsParams.newBuilder().setProductList(l).build(), (y, r) ->
            ana.post(() -> {
                if (y.getResponseCode() == BillingResponseCode.OK) for (ProductDetails u : r.getProductDetailsList()) urunler.put(u.getProductId(), u);
                bitince.run();
            })
        );
    }

    /** Hesabın bütün alımları; iki sorgudan biri okunamazsa hata (eksik liste "hak yok" sayılmasın). */
    private Runnable oku(Alimlar is, Runnable hata) {
        return () ->
            turOku(ProductType.INAPP, tek -> turOku(ProductType.SUBS, abone -> {
                List<Purchase> hepsi = new ArrayList<>(tek);
                hepsi.addAll(abone);
                onayla(hepsi);
                List<MagazaKarar.Alim> l = cevir(hepsi);
                yeniBiten = MagazaKarar.bekleyenler(l, yeniBiten);
                is.geldi(l);
            }, hata), hata);
    }

    private interface Hesap {
        void geldi(List<Purchase> liste);
    }

    private void turOku(String tur, Hesap is, Runnable hata) {
        istemci.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(tur).build(), (y, liste) ->
            ana.post(() -> {
                if (y.getResponseCode() == BillingResponseCode.OK) is.geldi(liste);
                else hata.run();
            })
        );
    }

    private static MagazaKarar.Alim cevir(Purchase p) {
        return new MagazaKarar.Alim(p.getProducts(), p.getPurchaseState(), p.isAcknowledged(), p.getPurchaseTime(), p.isAutoRenewing());
    }

    private static List<MagazaKarar.Alim> cevir(List<Purchase> liste) {
        List<MagazaKarar.Alim> s = new ArrayList<>();
        if (liste != null) for (Purchase p : liste) s.add(cevir(p));
        return s;
    }

    private void onayla(List<Purchase> liste) {
        if (liste == null) return;
        for (Purchase p : liste) if (MagazaKarar.onayIster(cevir(p))) istemci.acknowledgePurchase(
            AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.getPurchaseToken()).build(),
            (y) -> {} // olmazsa sonraki okumada yeniden denenir
        );
    }
}
