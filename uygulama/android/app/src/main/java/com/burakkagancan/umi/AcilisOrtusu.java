package com.burakkagancan.umi;

import android.app.Activity;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.ViewTreeObserver;
import android.webkit.WebView;
import android.widget.FrameLayout;
import android.widget.ImageView;

/**
 * Sistem açılışıyla aynı düzen (ortada logo, altta imza), sayfanın üstünde. Sistem açılışı açıkken pencere hiç
 * çizilmez; kalkınca WebView ilk karesini verene dek ekran boş kalıyordu. Örtü o arayı kapatır ve sayfanın ilk
 * karesi ekrana gelince solarak kalkar. Pencerenin ilk karesinde yalnız örtü çizilir: ağır sayfa ilk kareyi
 * geciktirince sistem açılışının altından siyah pencere görünüyordu.
 */
final class AcilisOrtusu {

    /** Sistem açılışının ölçüleri (Android 12+): 288 dp simge, 200x80 dp imza, alttan 60 dp. */
    private static final int LOGO_DP = 288, IMZA_EN_DP = 200, IMZA_BOY_DP = 80, IMZA_ALT_DP = 60;
    /** Sayfa hiç kare vermezse örtü en çok bu kadar kalır. */
    private static final long EN_COK_MS = 4000;
    private static final long SOLMA_MS = 200;

    private AcilisOrtusu() {}

    static void koy(Activity etkinlik, WebView web) {
        float dp = etkinlik.getResources().getDisplayMetrics().density;
        FrameLayout ortu = new FrameLayout(etkinlik);
        ortu.setBackgroundResource(R.color.zemin);
        ortu.setImportantForAccessibility(View.IMPORTANT_FOR_ACCESSIBILITY_NO_HIDE_DESCENDANTS);
        ortu.addView(resim(etkinlik, R.drawable.acilis_logo), yer(dp, LOGO_DP, LOGO_DP, Gravity.CENTER, 0));
        ortu.addView(
            resim(etkinlik, R.drawable.acilis_imza),
            yer(dp, IMZA_EN_DP, IMZA_BOY_DP, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL, IMZA_ALT_DP)
        );
        // Saydam görünüm çizilmez ama sayfa "gizli" sayılmaz (INVISIBLE sayfanın karelerini durdururdu).
        web.setAlpha(0f);
        ViewGroup kok = (ViewGroup) etkinlik.getWindow().getDecorView();
        kok.addView(
            ortu,
            new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
        );
        // Capacitor sistem çubuğu boşluğunu pencere köküne verir; örtü onu geri alır, yoksa logo yerinden kayar.
        kok.setClipToPadding(false);
        ortu.getViewTreeObserver().addOnPreDrawListener(() -> kenaraYay(kok, ortu));
        ortu.getViewTreeObserver().addOnDrawListener(
            new ViewTreeObserver.OnDrawListener() {
                private boolean ilk = true;

                @Override
                public void onDraw() {
                    if (!ilk) return;
                    ilk = false;
                    ortu.postDelayed(() -> kaldir(ortu), EN_COK_MS);
                    // Çizim sırasında dinleyici değiştirilemez; sonraki turda.
                    ortu.post(() -> {
                        ortu.getViewTreeObserver().removeOnDrawListener(this);
                        ikiKareSonra(ortu, () -> {
                            web.setAlpha(1f);
                            web.postVisualStateCallback(
                                0,
                                new WebView.VisualStateCallback() {
                                    @Override
                                    public void onComplete(long istek) {
                                        ikiKareSonra(web, () -> kaldir(ortu));
                                    }
                                }
                            );
                        });
                    });
                }
            }
        );
    }

    private static void ikiKareSonra(View g, Runnable is) {
        g.postOnAnimation(() -> g.postOnAnimation(is));
    }

    /** Örtüyü bütün ekrana yayar; yeri değiştiyse o kare çizilmez. */
    private static boolean kenaraYay(ViewGroup kok, View ortu) {
        FrameLayout.LayoutParams p = (FrameLayout.LayoutParams) ortu.getLayoutParams();
        int sol = -kok.getPaddingLeft(), ust = -kok.getPaddingTop(), sag = -kok.getPaddingRight(), alt = -kok.getPaddingBottom();
        if (ortu.getParent() == null || (p.leftMargin == sol && p.topMargin == ust && p.rightMargin == sag && p.bottomMargin == alt)) return true;
        p.setMargins(sol, ust, sag, alt);
        ortu.setLayoutParams(p);
        return false;
    }

    private static void kaldir(View ortu) {
        if (ortu.getParent() == null || ortu.getTag() != null) return;
        ortu.setTag(Boolean.TRUE);
        ortu.animate().alpha(0f).setDuration(SOLMA_MS).withEndAction(() -> {
            if (ortu.getParent() != null) ((ViewGroup) ortu.getParent()).removeView(ortu);
        });
    }

    private static ImageView resim(Activity etkinlik, int kaynak) {
        ImageView g = new ImageView(etkinlik);
        g.setImageResource(kaynak);
        g.setScaleType(ImageView.ScaleType.FIT_CENTER);
        return g;
    }

    private static FrameLayout.LayoutParams yer(float dp, int en, int boy, int konum, int alt) {
        FrameLayout.LayoutParams p = new FrameLayout.LayoutParams(Math.round(en * dp), Math.round(boy * dp), konum);
        p.bottomMargin = Math.round(alt * dp);
        return p;
    }
}
