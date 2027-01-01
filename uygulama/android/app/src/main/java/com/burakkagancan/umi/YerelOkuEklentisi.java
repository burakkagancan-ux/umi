package com.burakkagancan.umi;

import android.content.Intent;
import android.graphics.Bitmap;
import android.net.Uri;
import android.os.Environment;
import android.os.SystemClock;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * JavaScript'te Plugins.YerelOku (js/yerel_oku.js); sözleşme iPhone'daki YerelOkuEklentisi.swift ile aynı. Android'de kendi kamera
 * ekranı ve galeri seçicisi yoktur (durum ikisine de false der): sayfa kendi dosya girdisini açar, sistem kamerası gelir.
 */
@CapacitorPlugin(name = "YerelOku")
public class YerelOkuEklentisi extends Plugin {

    /** Bir okuma bu kadar sürdüyse takılmış sayılır (ms): yeni okuma beklemeden MESGUL döner, sayfa sunucu yoluna geçer. */
    private static final long TAKILMA = 6000;

    private final ExecutorService sira = Executors.newSingleThreadExecutor();
    private volatile long isBasi;
    private YerelOkuma okuma; // yalnız sırada
    private JSONObject isinma; // yalnız sırada: oturumda bir kez

    @Override
    public void load() {
        // Sistem kamerasının çektiği fotoğraflar uygulamanın klasörüne yazılır; önceki oturumunkiler silinir.
        sira.execute(() -> {
            File k = getContext().getExternalFilesDir(Environment.DIRECTORY_PICTURES);
            File[] eski = k == null ? null : k.listFiles();
            if (eski != null) for (File f : eski) if (System.currentTimeMillis() - f.lastModified() > 3_600_000) f.delete();
        });
    }

    @Override
    protected void handleOnDestroy() {
        sira.execute(() -> { if (okuma != null) okuma.kapat(); });
        sira.shutdown();
    }

    @PluginMethod
    public void durum(PluginCall call) {
        call.resolve(new JSObject().put("tarayici", false).put("secici", false).put("surum", 1));
    }

    @PluginMethod
    public void isit(PluginCall call) {
        yap(call, () -> {
            if (isinma != null) return isinma;
            JSONObject y = okuma.isit();
            if (y.getInt("beklenen") > 0) isinma = y; // hüküm vermeyen sınama sonraki açılışta yeniden denenir
            return y;
        });
    }

    @PluginMethod
    public void metinOku(PluginCall call) {
        goruntuyle(call, (im) -> okuma.metin(im));
    }

    @PluginMethod
    public void barkodOku(PluginCall call) {
        goruntuyle(call, (im) -> new JSONObject().put("kodlar", okuma.barkod(im)));
    }

    @PluginMethod
    public void ayarlar(PluginCall call) {
        try {
            getActivity()
                .startActivity(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getContext().getPackageName(), null)));
            call.resolve();
        } catch (Exception e) {
            call.reject("ayarlar açılamadı", "AYAR_HATA");
        }
    }

    private interface Is {
        JSONObject yap() throws JSONException;
    }

    private interface GoruntuIsi {
        JSONObject yap(Bitmap im) throws JSONException;
    }

    private void goruntuyle(PluginCall call, GoruntuIsi is) {
        if (call.getString("kaynak") != null) {
            call.reject("fotoğraf artık elde değil", "KAYNAK_YOK");
            return;
        }
        String b64 = call.getString("image");
        if (b64 == null) {
            call.reject("görüntü yok", "GORUNTU_HATA");
            return;
        }
        yap(call, () -> {
            Bitmap im = YerelOkuma.goruntu(b64);
            return im == null ? null : is.yap(im);
        });
    }

    /** İşi sırada yapar; null yanıt çözülemeyen görüntüdür. */
    private void yap(PluginCall call, Is is) {
        long b = isBasi;
        if (b != 0 && SystemClock.elapsedRealtime() - b > TAKILMA) {
            call.reject("okuma meşgul", "MESGUL");
            return;
        }
        sira.execute(() -> {
            isBasi = SystemClock.elapsedRealtime();
            try {
                if (okuma == null) okuma = new YerelOkuma();
                JSONObject y = is.yap();
                if (y == null) call.reject("görüntü çözülemedi", "GORUNTU_HATA");
                else call.resolve(JSObject.fromJSONObject(y));
            } catch (Throwable e) {
                call.reject("okunamadı", "GECICI");
            } finally {
                isBasi = 0;
            }
        });
    }
}
