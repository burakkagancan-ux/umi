package com.burakkagancan.umi;

import android.Manifest;
import android.app.AlertDialog;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.webkit.JsResult;
import android.webkit.ValueCallback;
import android.webkit.WebView;
import androidx.core.content.ContextCompat;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebChromeClient;

/** Capacitor'ın web istemcisine iki ek: kamera izni reddedilince sayfa nedenini söyler; onay ve ileti kutularının düğmeleri uygulamanın dilinde. */
final class UmiKrom extends BridgeWebChromeClient {

    /** js/arayuz_sayfa.js: "Kamera izni kapalı" iletisi ve Ayarlar düğmesi. */
    private static final String IZIN_YOK = "typeof kameraIzniYaz==='function'&&kameraIzniYaz()";

    UmiKrom(Bridge bridge) {
        super(bridge);
    }

    @Override
    public boolean onShowFileChooser(WebView web, ValueCallback<Uri[]> yanit, FileChooserParams istek) {
        if (!istek.isCaptureEnabled()) return super.onShowFileChooser(web, yanit, istek);
        // İzinsizken Capacitor boş yanıt verir: sayfada "vazgeçildi" gibi görünür, düğme çalışmıyor sanılır.
        return super.onShowFileChooser(web, (dosya) -> {
            yanit.onReceiveValue(dosya);
            if (dosya == null && ContextCompat.checkSelfPermission(web.getContext(), Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED)
                web.evaluateJavascript(IZIN_YOK, null);
        }, istek);
    }

    @Override
    public boolean onJsAlert(WebView web, String url, String ileti, JsResult sonuc) {
        new AlertDialog.Builder(web.getContext())
            .setMessage(ileti)
            .setPositiveButton(android.R.string.ok, (d, n) -> sonuc.confirm())
            .setOnCancelListener((d) -> sonuc.confirm())
            .show();
        return true;
    }

    @Override
    public boolean onJsConfirm(WebView web, String url, String ileti, JsResult sonuc) {
        new AlertDialog.Builder(web.getContext())
            .setMessage(ileti)
            .setPositiveButton(android.R.string.ok, (d, n) -> sonuc.confirm())
            .setNegativeButton(android.R.string.cancel, (d, n) -> sonuc.cancel())
            .setOnCancelListener((d) -> sonuc.cancel())
            .show();
        return true;
    }
}
