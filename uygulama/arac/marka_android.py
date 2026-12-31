"""Android simgesi ve açılış görselleri: kökteki icon-maskable-512.png ile ios-kaynak/acilis görsellerinden üretir.
Çıktı depodadır; yalnız kaynak görsel değişince: python3 uygulama/arac/marka_android.py (Pillow ister)."""
import os
from PIL import Image, ImageChops, ImageDraw

U = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
R = os.path.join(U, "android/app/src/main/res")
YOGUNLUK = {"mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}


def yaz(im, yol, en, boy):
    yol = os.path.join(R, yol)
    os.makedirs(os.path.dirname(yol), exist_ok=True)
    im.resize((en, boy), Image.LANCZOS).save(yol, optimize=True)


def isaret(im):
    """Düz zeminden ayrılan işaret: saydamlık, zemine uzaklıktır (beyaz işarette kenar yumuşak kalır)."""
    zemin = im.getpixel((2, 2))
    fark = ImageChops.difference(im, Image.new("RGB", im.size, zemin)).split()
    uzak = ImageChops.lighter(ImageChops.lighter(fark[0], fark[1]), fark[2])
    tepe = uzak.getextrema()[1]
    return zemin, uzak.point(lambda v: min(255, round(v * 255 / tepe)))


def simge():
    im = Image.open(os.path.join(os.path.dirname(U), "icon-maskable-512.png")).convert("RGB")
    zemin, alfa = isaret(im)
    # Uyarlanır simgenin görünen kısmı 108 dp'nin ortadaki 72 dp'sidir; işaret 66 dp'lik güvenli daireye sığar.
    kutu = alfa.getbbox()
    kat = 1024 * 58 / 108 / max(kutu[2] - kutu[0], kutu[3] - kutu[1])

    def ortala(k, zemini):
        k = k.crop(kutu)
        k = k.resize((round(k.width * kat), round(k.height * kat)), Image.LANCZOS)
        t = Image.new(k.mode, (1024, 1024), zemini)
        t.paste(k, ((1024 - k.width) // 2, (1024 - k.height) // 2))
        return t

    # Işınlar renklidir: ön katman işareti kendi renkleriyle ve aynı mavi zeminle taşır; tek renkli katman yalnız saydamlıktır.
    on = ortala(im, zemin).convert("RGBA")
    tek = Image.new("RGBA", on.size, (255, 255, 255, 0))
    tek.putalpha(ortala(alfa, 0))
    for ad, k in YOGUNLUK.items():
        n = round(108 * k)
        yaz(on, f"mipmap-{ad}/ic_launcher_on.png", n, n)
        yaz(tek, f"mipmap-{ad}/ic_launcher_tek.png", n, n)
        yaz(Image.new("RGB", (8, 8), zemin), f"mipmap-{ad}/ic_launcher_zemin.png", n, n)
        eski = on.crop((171, 171, 853, 853)).resize((768, 768), Image.LANCZOS)
        maske = Image.new("L", (768, 768), 0)
        ImageDraw.Draw(maske).rounded_rectangle((0, 0, 767, 767), 170, fill=255)
        eski.putalpha(maske)
        yaz(eski, f"mipmap-{ad}/ic_launcher.png", round(48 * k), round(48 * k))


def acilis():
    A = os.path.join(U, "ios-kaynak/acilis")
    for ek, klasor in (("", "drawable-xxxhdpi"), ("_koyu", "drawable-night-xxxhdpi")):
        im = Image.open(os.path.join(A, f"AcilisLogo.imageset/acilis_logo{ek}.png")).convert("RGBA")
        im = im.crop(im.getchannel("A").getbbox())
        # Açılışta yalnız ortadaki 192 dp'lik daire görünür (768 px): köşegen 700 px'e sığar.
        kat = 700 / (im.width ** 2 + im.height ** 2) ** 0.5
        im = im.resize((round(im.width * kat), round(im.height * kat)), Image.LANCZOS)
        tuval = Image.new("RGBA", (1152, 1152), (0, 0, 0, 0))
        tuval.paste(im, ((1152 - im.width) // 2, (1152 - im.height) // 2))
        yaz(tuval, f"{klasor}/acilis_logo.png", 1152, 1152)
        im = Image.open(os.path.join(A, f"AcilisImza.imageset/acilis_imza{ek}.png")).convert("RGBA")
        yaz(im, f"{klasor}/acilis_imza.png", 800, 320)


simge()
acilis()
