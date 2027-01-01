"""Google Play paketinin içi okunur (çıkış kodu değil ürün; magaza_derle_android.sh çağırır).

  python3 -I uygulama/arac/android_paket.py <apk> <aab> "<sürüm> <kod>" <www klasörü>

Denetlenen: paket adı, sürüm ve kod, hedef API ≥ 36, izin kümesi (fazlası düşürür: konum, mikrofon, reklam izni yok), yedekleme kapalı,
sistem dil listesi, ölçümün kullanıcı izin vermeden başlamaması, cihaz içi okuma kitaplıkları, ürün kimlikleri, web dosyalarının
www/ ile aynılığı, AAB imzası, hata ayıklama bayrağı yok. Sınaması: uygulama/test/android_paket_test.py.
"""
import json
import os
import re
import subprocess
import sys
import zipfile

IMZA = 'CN=Little Hazelnut'
PAKET = 'com.burakkagancan.umi'
SDK = os.path.join(os.environ.get('ANDROID_HOME', ''), 'build-tools')
# Paketin isteyebileceği bütün izinler; listede olmayan izin yeni bir SDK davranışıdır, beyanlar gözden geçirilmeden geçmez.
IZINLER = {
    'android.permission.INTERNET', 'android.permission.CAMERA', 'android.permission.ACCESS_NETWORK_STATE', 'android.permission.VIBRATE',
    'android.permission.WAKE_LOCK', 'com.android.vending.BILLING',
    'com.google.android.finsky.permission.BIND_GET_INSTALL_REFERRER_SERVICE',
}
SART = ('android.permission.INTERNET', 'android.permission.CAMERA', 'android.permission.VIBRATE', 'com.android.vending.BILLING')
KAPALI = ('firebase_analytics_collection_enabled', 'google_analytics_adid_collection_enabled',
          'google_analytics_ssaid_collection_enabled', 'google_analytics_default_allow_analytics_storage',
          'google_analytics_default_allow_ad_storage', 'google_analytics_default_allow_ad_user_data',
          'google_analytics_default_allow_ad_personalization_signals')
OKUMA = ('libmlkit_google_ocr_pipeline.so', 'libbarhopper_v3.so')


def aapt():
    s = sorted((d for d in os.listdir(SDK) if re.fullmatch(r'[\d.]+', d)), key=lambda d: [int(x) for x in d.split('.')])
    return os.path.join(SDK, s[-1], 'aapt')


def cikti(*k):
    return subprocess.run(k, capture_output=True, text=True, check=True).stdout


def urunler():
    y = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'urunler.json')
    with open(y, encoding='utf-8') as f:
        return [u['kimlik'] for u in json.load(f)['urunler']]


def kapali_mi(manifest, ad):
    """<meta-data android:name=ad android:value=false>; aapt mantıksal değeri (type 0x12)0x0 diye yazar."""
    return re.search(r'android:name\([^)]*\)="' + re.escape(ad) + r'"[^\n]*\n\s*A: android:value\([^)]*\)=\(type 0x12\)0x0\s', manifest + '\n')


def hatalar(rozet, manifest, kaynaklar, dex, dosyalar, web, imza, surum, kimlikler, acilis):
    """Okunan metinlerden hata listesi (saf). web: www/ ile paketi farklı olan dosyalar."""
    h = []
    ad, kod = surum.split()
    if f"package: name='{PAKET}' versionCode='{kod}' versionName='{ad}'" not in rozet:
        h.append(f'paket adı ya da sürüm beklenen değil ({PAKET} {surum})')
    m = re.search(r"targetSdkVersion:'(\d+)'", rozet)
    if not m or int(m.group(1)) < 36:
        h.append(f'hedef API {m.group(1) if m else "yok"} < 36')
    izin = set(re.findall(r"uses-permission: name='([^']+)'", rozet)) - {PAKET + '.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION'}
    if izin - IZINLER:
        h.append('beklenmeyen izin: ' + ', '.join(sorted(izin - IZINLER)))
    h += [f'eksik izin: {i}' for i in SART if i not in izin]
    if 'application-debuggable' in rozet:
        h.append('paket hata ayıklanabilir')
    if 'android:localeConfig(' not in manifest:
        h.append('manifestte sistem dil listesi yok')
    # Uygulama "kayıtlarınız yalnızca bu cihazda" der: Android 12 öncesi allowBackup, sonrası dataExtractionRules okur.
    if not re.search(r'android:allowBackup\([^)]*\)=\(type 0x12\)0x0\s', manifest + '\n') or 'android:dataExtractionRules(' not in manifest:
        h.append('yedekleme kapalı değil')
    # Ölçüm yalnız kullanıcı izin verince başlar: hazır başlatıcı pakette olmaz, bütün varsayılanlar kapalıdır.
    if 'com.google.firebase.provider.FirebaseInitProvider' in manifest:
        h.append('Firebase izinsiz başlıyor (FirebaseInitProvider pakette)')
    acik = [a for a in KAPALI if not kapali_mi(manifest, a)]
    if acik:
        h.append('ölçüm varsayılanı kapalı değil: ' + ', '.join(acik))
    if 'google_app_id' not in kaynaklar:
        h.append('Firebase ayarı yok, paket ölçümsüz (google-services.json)')
    eksik = [k for k in OKUMA if not any(d.startswith('lib/arm64-v8a/') and d.endswith('/' + k) for d in dosyalar)]
    if eksik:
        h.append('cihaz içi okuma kitaplığı yok: ' + ', '.join(eksik))
    yok = [k for k in kimlikler if k not in dex]
    if yok:
        h.append('pakette olmayan ürün: ' + ', '.join(yok))
    if web:
        h.append(f'paketteki {len(web)} web dosyası www/ ile aynı değil, ilki {web[0]}')
    if not (acilis.startswith('/') and 'assets/public' + acilis in dosyalar):
        h.append(f'açılış yolu {acilis!r}: "/" ile başlamalı ve pakette olmalı (yoksa ekran boş)')
    if IMZA not in imza:
        h.append(f'AAB yükleme anahtarıyla imzalı değil ({IMZA} yok)')
    return h


def web_farki(z, www):
    """www/ altındaki her dosya pakette aynı baytlarla var mı; www/ boşsa bu da farktır."""
    adlar, fark, n = set(z.namelist()), [], 0
    for kok, _, ds in os.walk(www):
        for d in ds:
            y = os.path.join(kok, d)
            ic = 'assets/public/' + os.path.relpath(y, www)
            n += 1
            with open(y, 'rb') as f:
                if ic not in adlar or z.read(ic) != f.read():
                    fark.append(ic)
    return sorted(fark) if n else ['www/ boş']


def main(apk, aab, surum, www):
    a = aapt()
    with zipfile.ZipFile(apk) as z:
        dosyalar = z.namelist()
        dex = ''.join(z.read(n).decode('latin-1') for n in dosyalar if re.fullmatch(r'classes\d*\.dex', n))
        web = web_farki(z, www)
        acilis = json.loads(z.read('assets/capacitor.config.json')).get('server', {}).get('appStartPath', '')
    imza = cikti(os.path.join(os.environ['JAVA_HOME'], 'bin/keytool'), '-printcert', '-jarfile', aab)
    h = hatalar(cikti(a, 'dump', 'badging', apk), cikti(a, 'dump', 'xmltree', apk, 'AndroidManifest.xml'),
                cikti(a, 'dump', 'resources', apk), dex, dosyalar, web, imza, surum, urunler(), acilis)
    for x in h:
        print('HATA', x, file=sys.stderr)
    if not h:
        print(f'paket denetimi temiz: {PAKET} {surum}, izinler, yedek, ölçüm, okuma, ürünler, web, açılış yolu, imza')
    return 1 if h else 0


if __name__ == '__main__':
    if len(sys.argv) != 5:
        sys.exit(__doc__)
    sys.exit(main(*sys.argv[1:]))
