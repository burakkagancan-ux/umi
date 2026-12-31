package com.burakkagancan.umi;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.google.firebase.FirebaseApp;
import com.google.firebase.FirebaseOptions;

/**
 * JavaScript'te Plugins.FirebaseIzin (js/uygulama_olcum.js faBaslat). baslat(): {hazir}; yalnız kullanıcı Google Analytics'e izin
 * verince çağrılır. Firebase'in kendiliğinden başlaması manifestte kapalıdır (FirebaseInitProvider çıkarılır): başlatılmayan
 * Firebase kimlik üretmez, ağa çıkmaz. iPhone'daki FirebaseIzinEklentisi.swift ile aynı söz.
 */
@CapacitorPlugin(name = "FirebaseIzin")
public class FirebaseIzinEklentisi extends Plugin {

    @PluginMethod
    public void baslat(PluginCall call) {
        getActivity().runOnUiThread(() -> {
            if (!hazir()) {
                FirebaseOptions secenek = FirebaseOptions.fromResource(getContext());
                if (secenek != null) FirebaseApp.initializeApp(getContext(), secenek);
            }
            call.resolve(new JSObject().put("hazir", hazir()));
        });
    }

    private boolean hazir() {
        return !FirebaseApp.getApps(getContext()).isEmpty();
    }
}
