package com.burakkagancan.umi;

import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Matrix;
import android.graphics.Paint;
import android.graphics.Point;
import android.graphics.Rect;
import android.graphics.Typeface;
import android.media.ExifInterface;
import android.os.SystemClock;
import android.util.Base64;
import com.google.android.gms.tasks.Task;
import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.vision.barcode.BarcodeScanner;
import com.google.mlkit.vision.barcode.BarcodeScannerOptions;
import com.google.mlkit.vision.barcode.BarcodeScanning;
import com.google.mlkit.vision.barcode.common.Barcode;
import com.google.mlkit.vision.common.InputImage;
import com.google.mlkit.vision.text.Text;
import com.google.mlkit.vision.text.TextRecognition;
import com.google.mlkit.vision.text.TextRecognizer;
import com.google.mlkit.vision.text.latin.TextRecognizerOptions;
import java.io.ByteArrayInputStream;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * Cihaz içi okuma: ML Kit'in pakete gömülü Latin modeli, fotoğraf telefondan çıkmaz. Düzen ve çıktı biçimi iPhone'daki
 * YerelOkuma.swift ile aynı (belgeler/mimari/okuma.md §6). Çağrılar bekletir: yalnız arka plan sırasından çağrılır.
 */
final class YerelOkuma {

    /** Takılan model sırayı sonsuza dek tutmaz. */
    private static final long BEKLEME_SN = 10;

    private final TextRecognizer yazici = TextRecognition.getClient(TextRecognizerOptions.DEFAULT_OPTIONS);
    private final BarcodeScanner tarayici = BarcodeScanning.getClient(
        new BarcodeScannerOptions.Builder()
            .setBarcodeFormats(Barcode.FORMAT_EAN_13, Barcode.FORMAT_EAN_8, Barcode.FORMAT_UPC_A, Barcode.FORMAT_UPC_E)
            .build()
    );

    void kapat() {
        yazici.close();
        tarayici.close();
    }

    /** base64 JPEG/PNG: EXIF yönü uygulanmış, uzun kenarı en çok EN_UZUN olan görüntü; çözülemezse null. */
    static Bitmap goruntu(String base64) {
        try {
            byte[] veri = Base64.decode(base64, Base64.DEFAULT);
            BitmapFactory.Options o = new BitmapFactory.Options();
            o.inJustDecodeBounds = true;
            BitmapFactory.decodeByteArray(veri, 0, veri.length, o);
            if (o.outWidth <= 0 || o.outHeight <= 0) return null;
            o.inJustDecodeBounds = false;
            o.inSampleSize = OkumaKarar.ornekleme(o.outWidth, o.outHeight);
            Bitmap im = BitmapFactory.decodeByteArray(veri, 0, veri.length, o);
            if (im == null) return null;
            Matrix m = yon(new ExifInterface(new ByteArrayInputStream(veri)).getAttributeInt(ExifInterface.TAG_ORIENTATION, 1));
            float k = (float) OkumaKarar.oran(im.getWidth(), im.getHeight());
            m.postScale(k, k);
            return m.isIdentity() ? im : Bitmap.createBitmap(im, 0, 0, im.getWidth(), im.getHeight(), m, true);
        } catch (Exception | OutOfMemoryError e) {
            return null;
        }
    }

    private static Matrix yon(int exif) {
        Matrix m = new Matrix();
        switch (exif) {
            case ExifInterface.ORIENTATION_FLIP_HORIZONTAL: m.setScale(-1, 1); break;
            case ExifInterface.ORIENTATION_ROTATE_180: m.setRotate(180); break;
            case ExifInterface.ORIENTATION_FLIP_VERTICAL: m.setScale(1, -1); break;
            case ExifInterface.ORIENTATION_TRANSPOSE: m.setRotate(90); m.postScale(-1, 1); break;
            case ExifInterface.ORIENTATION_ROTATE_90: m.setRotate(90); break;
            case ExifInterface.ORIENTATION_TRANSVERSE: m.setRotate(-90); m.postScale(-1, 1); break;
            case ExifInterface.ORIENTATION_ROTATE_270: m.setRotate(270); break;
            default: break;
        }
        return m;
    }

    private static <T> T bekle(Task<T> is) throws Exception {
        return Tasks.await(is, BEKLEME_SN, TimeUnit.SECONDS);
    }

    private Text oku(Bitmap im) {
        try {
            return bekle(yazici.process(InputImage.fromBitmap(im, 0)));
        } catch (Exception e) {
            return null;
        }
    }

    JSONObject metin(Bitmap im) throws JSONException {
        long t0 = SystemClock.elapsedRealtime();
        int w = im.getWidth(), h = im.getHeight();
        List<int[]> yarim = OkumaKarar.yarimlar(w, h);
        JSONObject c = new JSONObject().put("boyut", new JSONArray().put(w).put(h)).put("kutu_surum", 1).put("plan", 1 + yarim.size());
        JSONArray kutu = new JSONArray();
        Text t = oku(im);
        long ilk = SystemClock.elapsedRealtime() - t0;
        c.put("ilk", ilk);
        if (t == null) return c.put("hata", true).put("text", "").put("kutu", kutu).put("guven", 0).put("gecis", 1).put("sure", ilk);

        OkumaKarar.Metin m = new OkumaKarar.Metin();
        int[] yazi = new int[yarim.size()];
        int blok = 0;
        for (Text.TextBlock b : t.getTextBlocks()) {
            for (Text.Line s : b.getLines()) {
                m.ilk(s.getText(), s.getConfidence());
                Rect r = s.getBoundingBox();
                if (r != null) for (int i = 0; i < yazi.length; i++) {
                    if (OkumaKarar.icinde(yarim.get(i), r.exactCenterX(), r.exactCenterY())) yazi[i] += s.getText().length();
                }
                List<Text.Element> soz = s.getElements();
                for (int i = 0; i < soz.size(); i++) kutu.put(kutusu(soz.get(i), blok, i == soz.size() - 1));
            }
            blok++;
        }
        // Yazısı çok olan yarım önce: bütçe yalnız birine yeterse o okunur.
        if (yazi.length == 2 && yazi[1] > yazi[0]) yarim.add(yarim.remove(0));
        int gecis = 1;
        for (int[] r : yarim) {
            if (!OkumaKarar.sigar(SystemClock.elapsedRealtime() - t0, gecis)) break;
            gecis++;
            Text y = oku(Bitmap.createBitmap(im, r[0], r[1], r[2], r[3]));
            if (y != null) for (Text.TextBlock b : y.getTextBlocks()) for (Text.Line s : b.getLines()) m.ek(s.getText());
        }
        return c.put("text", m.metin()).put("kutu", kutu).put("guven", m.guven()).put("gecis", gecis).put("sure", SystemClock.elapsedRealtime() - t0);
    }

    /** [sözcük, sol üstten saat yönünde dört köşe, blok, satır sonu] */
    private static JSONArray kutusu(Text.Element e, int blok, boolean son) {
        JSONArray k = new JSONArray().put(e.getText());
        Point[] p = e.getCornerPoints();
        for (int i = 0; i < 4; i++) k.put(p == null ? 0 : p[i].x).put(p == null ? 0 : p[i].y);
        return k.put(blok).put(son ? 1 : 0);
    }

    JSONArray barkod(Bitmap im) throws JSONException {
        JSONArray l = new JSONArray();
        Set<String> gorulen = new HashSet<>();
        List<Barcode> kodlar;
        try {
            kodlar = bekle(tarayici.process(InputImage.fromBitmap(im, 0)));
        } catch (Exception e) {
            return l;
        }
        for (Barcode b : kodlar) {
            String d = b.getRawValue();
            if (d == null) continue;
            int f = b.getFormat();
            if (f == Barcode.FORMAT_UPC_A) d = OkumaKarar.upcA(d);
            if (!gorulen.add(d)) continue;
            l.put(new JSONObject().put("deger", d).put("tur", f == Barcode.FORMAT_EAN_8 ? "ean8" : f == Barcode.FORMAT_UPC_E ? "upce" : "ean13"));
        }
        return l;
    }

    /** Modelleri yükler ve bilinen bir etiketi okuyarak kendini sınar. */
    JSONObject isit() throws JSONException {
        long t0 = SystemClock.elapsedRealtime();
        Bitmap im = Bitmap.createBitmap(1800, 380, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(im);
        c.drawColor(Color.WHITE);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(Color.rgb(20, 20, 20));
        p.setTypeface(Typeface.SANS_SERIF);
        p.setTextSize(30);
        for (int i = 0; i < OkumaKarar.SINAMA_SATIR.length; i++) c.drawText(OkumaKarar.SINAMA_SATIR[i], 28, 48 + i * 58, p);
        Text t = oku(im);
        barkod(im);
        String okunan = t == null ? null : t.getText();
        int bulunan = OkumaKarar.bulunan(okunan), beklenen = OkumaKarar.beklenen(okunan);
        return new JSONObject()
            .put("saglam", bulunan == beklenen)
            .put("bulunan", bulunan)
            .put("beklenen", beklenen)
            .put("ms", SystemClock.elapsedRealtime() - t0);
    }
}
