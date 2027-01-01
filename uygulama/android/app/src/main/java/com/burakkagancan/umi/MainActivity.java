package com.burakkagancan.umi;

import android.content.res.Configuration;
import android.os.Bundle;
import android.webkit.WebView;
import androidx.activity.OnBackPressedCallback;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /** js/yerel_yetenek.js: açık pencere ya da adresi değişmeyen ekran varsa kapatır ve true döner. */
    private static final String GERI = "typeof uygulamaGeri==='function'&&uygulamaGeri()===true";

    private void yaziBoyu(Configuration ayar) {
        if (bridge != null && bridge.getWebView() != null) bridge.getWebView().getSettings().setTextZoom(YaziOlcegi.yuzde(ayar.fontScale));
    }

    // fontScale bildirimde (configChanges): yazı boyu değişince etkinlik yeniden kurulmaz, ekrandaki okuma kaybolmaz.
    @Override
    public void onConfigurationChanged(Configuration yeni) {
        super.onConfigurationChanged(yeni);
        yaziBoyu(yeni);
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(YerelOkuEklentisi.class);
        registerPlugin(MagazaEklentisi.class);
        registerPlugin(FirebaseIzinEklentisi.class);
        registerPlugin(DosyaEklentisi.class);
        super.onCreate(savedInstanceState);
        yaziBoyu(getResources().getConfiguration());
        if (bridge != null && bridge.getWebView() != null) {
            bridge.getWebView().setWebChromeClient(new UmiKrom(bridge));
            AcilisOrtusu.koy(this, bridge.getWebView());
        }
        getOnBackPressedDispatcher()
            .addCallback(
                this,
                new OnBackPressedCallback(true) {
                    @Override
                    public void handleOnBackPressed() {
                        WebView web = bridge == null ? null : bridge.getWebView();
                        if (web == null) {
                            finish();
                            return;
                        }
                        // Önce açık pencere, sonra sayfa geçmişi; ikisi de yoksa uygulama arka plana gider, okuma kaybolmaz.
                        web.evaluateJavascript(GERI, (sonuc) -> {
                            if ("true".equals(sonuc)) return;
                            if (web.canGoBack()) web.goBack();
                            else moveTaskToBack(true);
                        });
                    }
                }
            );
    }
}
