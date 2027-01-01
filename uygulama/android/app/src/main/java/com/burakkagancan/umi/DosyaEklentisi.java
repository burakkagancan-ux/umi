package com.burakkagancan.umi;

import android.net.Uri;
import android.util.Base64;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.OutputStream;

/**
 * JavaScript'te Plugins.UmiDosya (js/yerel_yetenek.js). yaz({ad, veri: base64}) → {yol}: paylaşılacak dosya önbelleğe yazılır, sistem
 * menüsünü Capacitor'ın Share eklentisi açar. Klasörde tek dosya durur: alan uygulama önceki dosyayı çoktan okumuştur.
 */
@CapacitorPlugin(name = "UmiDosya")
public class DosyaEklentisi extends Plugin {

    @PluginMethod
    public void yaz(PluginCall call) {
        try {
            File k = new File(getContext().getCacheDir(), "paylas");
            File[] eski = k.listFiles();
            if (eski != null) for (File f : eski) f.delete();
            k.mkdirs();
            File f = new File(k, call.getString("ad", "umi").replaceAll("[^A-Za-z0-9._-]", "_"));
            try (OutputStream o = new FileOutputStream(f)) {
                o.write(Base64.decode(call.getString("veri", ""), Base64.DEFAULT));
            }
            call.resolve(new JSObject().put("yol", Uri.fromFile(f).toString()));
        } catch (Exception e) {
            call.reject("dosya yazılamadı", "DOSYA_HATA");
        }
    }
}
