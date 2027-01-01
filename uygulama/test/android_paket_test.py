"""android_paket.py denetiminin testi (ağsız, paketsiz): python3 -I uygulama/test/android_paket_test.py"""
import io
import os
import sys
import tempfile
import unittest
import zipfile

sys.path.insert(0, os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'arac'))
import android_paket as ap  # noqa: E402

ROZET = "\n".join(["package: name='com.burakkagancan.umi' versionCode='7' versionName='1.3.0' platformBuildVersionName='16'",
                   "targetSdkVersion:'36'"] +
                  [f"uses-permission: name='{i}'" for i in (
                      'android.permission.INTERNET', 'android.permission.CAMERA', 'android.permission.VIBRATE', 'com.android.vending.BILLING',
                      'com.burakkagancan.umi.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION')])


def meta(ad, deger='0x0'):
    return f'E: meta-data (line=50)\n  A: android:name(0x01010003)="{ad}" (Raw: "{ad}")\n  A: android:value(0x01010024)=(type 0x12){deger}'


OLCUM = ['firebase_analytics_collection_enabled', 'google_analytics_adid_collection_enabled', 'google_analytics_ssaid_collection_enabled',
         'google_analytics_default_allow_analytics_storage', 'google_analytics_default_allow_ad_storage',
         'google_analytics_default_allow_ad_user_data', 'google_analytics_default_allow_ad_personalization_signals']
MANIFEST = '\n'.join(['A: android:allowBackup(0x01010280)=(type 0x12)0x0', 'A: android:dataExtractionRules(0x0101063e)=@0x7f110003',
                      'A: android:localeConfig(0x0101065b)=@0x7f110002'] + [meta(a) for a in OLCUM])
DOSYA = ['lib/arm64-v8a/libmlkit_google_ocr_pipeline.so', 'lib/arm64-v8a/libbarhopper_v3.so', 'assets/public/ocr.html']
URUN = ['umi_premium_aylik', 'umi_omur_t1']
TEMIZ = dict(rozet=ROZET, manifest=MANIFEST, kaynaklar='string/google_app_id', dex='x umi_premium_aylik y umi_omur_t1', dosyalar=DOSYA,
             web=[], imza='Owner: CN=Little Hazelnut', surum='1.3.0 7', kimlikler=URUN, acilis='/ocr.html')


class Denetim(unittest.TestCase):
    def bak(self, **degisen):
        return ap.hatalar(**{**TEMIZ, **degisen})

    def test_temiz(self):
        self.assertEqual(self.bak(), [])

    def test_her_kusur_tek_hata(self):
        r, m = ROZET, MANIFEST
        kusur = {
            'sürüm kodu': dict(rozet=r.replace("versionCode='7'", "versionCode='6'")),
            'beklenen kod başka': dict(surum='1.3.0 8'),
            'sürüm adı': dict(rozet=r.replace("versionName='1.3.0'", "versionName='1.2.0'")),
            'hedef': dict(rozet=r.replace("targetSdkVersion:'36'", "targetSdkVersion:'35'")),
            'hedef yok': dict(rozet=r.replace("targetSdkVersion:'36'", '')),
            'reklam izni': dict(rozet=r + "\nuses-permission: name='com.google.android.gms.permission.AD_ID'"),
            'kamera izni yok (canlı barkod açılmaz)': dict(rozet=r.replace('android.permission.CAMERA', 'android.permission.INTERNET')),
            'mikrofon izni': dict(rozet=r + "\nuses-permission: name='android.permission.RECORD_AUDIO'"),
            'faturalandırma': dict(rozet=r.replace('com.android.vending.BILLING', 'android.permission.INTERNET')),
            'titreşim': dict(rozet=r.replace('android.permission.VIBRATE', 'android.permission.INTERNET')),
            'ağ': dict(rozet=r.replace('android.permission.INTERNET', 'android.permission.VIBRATE')),
            'debug': dict(rozet=r + '\napplication-debuggable'),
            'dil listesi': dict(manifest=m.replace('localeConfig', 'baska')),
            'yedek açık': dict(manifest=m.replace('allowBackup(0x01010280)=(type 0x12)0x0', 'allowBackup(0x01010280)=(type 0x12)0xffffffff')),
            'yedek kuralı': dict(manifest=m.replace('dataExtractionRules', 'baska')),
            'izinsiz başlatıcı': dict(manifest=m + '\nA: android:name="com.google.firebase.provider.FirebaseInitProvider"'),
            'ölçüm ayarı': dict(kaynaklar=''),
            'okuma': dict(dosyalar=DOSYA[1:]),
            'barkod': dict(dosyalar=DOSYA[:1] + DOSYA[2:]),
            'okuma yalnız eski işlemcide': dict(dosyalar=[DOSYA[0].replace('arm64-v8a', 'armeabi-v7a')] + DOSYA[1:]),
            'ürün': dict(dex='x umi_premium_aylik y'),
            'web': dict(web=['assets/public/ocr.html']),
            'açılış yolu eğik çizgisiz (31.12.2026, boş ekran)': dict(acilis='ocr.html'),
            'açılış yolu yok': dict(acilis=''),
            'açılış sayfası pakette yok': dict(acilis='/baslangic.html'),
            'imza': dict(imza='Owner: CN=Android Debug'),
        }
        for a in OLCUM:
            kusur['açık: ' + a] = dict(manifest=m.replace(meta(a), meta(a, '0xffffffff')))
            kusur['yok: ' + a] = dict(manifest=m.replace(meta(a), ''))
        for ad, d in kusur.items():
            with self.subTest(ad):
                self.assertEqual(len(self.bak(**d)), 1, self.bak(**d))

    def test_urunler_kaynaktan(self):
        self.assertEqual(ap.urunler(), ['umi_premium_aylik', 'umi_premium_yillik', 'umi_omur_t1', 'umi_omur_t2', 'umi_omur_t3', 'umi_omur_t4'])

    def test_web_farki(self):
        with tempfile.TemporaryDirectory() as t:
            os.makedirs(t + '/js')
            for y, v in (('ocr.html', 'a'), ('js/x.js', 'b')):
                with open(t + '/' + y, 'w') as f:
                    f.write(v)

            def paket(**icerik):
                b = io.BytesIO()
                with zipfile.ZipFile(b, 'w') as z:
                    for ad, v in icerik.items():
                        z.writestr('assets/public/' + ad.replace('__', '/').replace('_', '.'), v)
                return zipfile.ZipFile(b)
            self.assertEqual(ap.web_farki(paket(ocr_html='a', js__x_js='b', cordova_js='c'), t), [])
            self.assertEqual(ap.web_farki(paket(ocr_html='a', js__x_js='eski'), t), ['assets/public/js/x.js'])
            self.assertEqual(ap.web_farki(paket(ocr_html='a'), t), ['assets/public/js/x.js'])
        with tempfile.TemporaryDirectory() as t:
            self.assertEqual(len(ap.web_farki(paket(ocr_html='a'), t)), 1, 'boş www temiz sayıldı')


if __name__ == '__main__':
    unittest.main()
