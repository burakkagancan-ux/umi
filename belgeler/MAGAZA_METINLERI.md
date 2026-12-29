# Mağaza metinleri: Umi

Durum (18.12.2026): TASLAK, 19 dil / 20 App Store yereli (`uygulama/arac/magaza_dilleri.json`). Ad App Store Connect'te
yazılı (20 yerel, `uygulama/arac/appstore_ad.py --dene`; API'den geri okundu 18.12.2026). Alt başlık, açıklama, anahtar
sözcükler ve tanıtım metni mağazaya YAZILMADI: kullanıcı onayından sonra bu dosyadan yüklenir (konsolda elle
düzenlenmez). Tek ayrıştırıcı `python3 -I uygulama/arac/magaza_metin.py --dok` (yerel kod → App Store alan adı → değer);
denetim `test/magaza_metinleri.py` ve `test/magaza_dilleri.py` o yükü okur (`node test/hepsi.js magaza`).

- Sınırlar: (a) okundu 16.12.2026, kaynak Systolo belgeler/MAGAZA_METINLERI.md'deki okunmuş satır:
  developer.apple.com/help/app-store-connect/reference/app-information/app-information (ad 2-30, alt başlık ≤30 karakter)
  ve .../platform-version-information (tanıtım ≤170, açıklama ≤4000 karakter, anahtar sözcükler ≤100 bayt UTF-8). Bu
  oturumda Apple sayfası yeniden okunmadı. Sürüm notu (`whats-new`) ilk sürümde mağazada yok: 1.0'da alan yazılmaz,
  ayrıştırıcı reddeder; 1.1'de `magaza_metin.py` ALANLAR'a eklenir.
- Çeviriler: Claude çevirisi; ana dili konuşan biri okumadı (doğrulanmadı). Türkçe ve İngilizce dışındaki 17 dil için
  geçerli; yayından önce en azından büyük pazarların (de, es, fr, ja) okunması önerilir.
- Anahtar sözcükler: (c) seçildi, doğrulanmadı. Arama hacmi verisi yok; ad ve alt başlıktaki sözcük tekrarlanmaz.
- Uygulamanın arayüzü ve bileşen tanıması yalnız Türkçe ve İngilizce (`i18n/diller.json`). Her açıklama bunu "English,
  Türkçe" satırıyla söyler; çevirisiz 17 dilde ana ekran adları uygulamada göründüğü gibi de yazılır (Read Label,
  Encyclopedia, My Profile). Türkçe ve İngilizce metindeki ekran ve özellik adları `i18n/tr.json` / `i18n/en.json`'dan
  aynen (Etiket Oku, Fotoğraf çek, Barkod okut, Birlikte Dikkat, Günlük sınır, Profilim…); i18n değişince test düşürür.
- Değişmez kararlar metinde: onay sözü ("safe / güvenli / healthy" ve her dildeki karşılıkları) ve skor ya da puan
  iddiası yok; "bulunamadı, bu bir onay değildir" uygulamadaki cümleyle. Fiyat ve "ücretsiz" sözü yok (mağazada
  görünür), başka mağaza ya da uygulama adı yok, uygulamada olmayan özellik yok (helal, Nutri-Score, diyet profilleri). Test dil başına reddeder.
- "Reklam yok, hesap yok" ve Umi Premium maddesi `uygulama/yayin_kapisi.json` `ozellikler`'e bağlı: reklam ya da hesap
  açılır, satın alma kapanırsa test düşer, önce metin güncellenir. Umi Premium maddesi 29.12.2026'da "satın alma yok"
  yerine girdi (D-02); taramanın ve uyarıların herkese açık olduğunu her dilde söyler (değişmez ilke).
- Kaynak adları her dilde çevrilmeden: EFSA, IARC, CosIng.
- Yasal bağlantılar açıklamanın son üç satırı: gizlilik, kullanım koşulları (Apple standart EULA), destek. Gizlilik ve
  destek sayfaları yayında (okundu 22.12.2026: iki adres de HTTP 200). Uygulama aynı adresleri açar: js/arayuz_ortak.js
  UMI_SAYFA; belgeyle eşitliğini `test/magaza_metinleri.py` denetler.
- Ad biçimi "Umi: <yerel karşılık>". Her ad belgeye yazılmadan önce App Store Connect'te denendi (18.12.2026): 19
  dilin ilk adayı kabul edildi, 409 (ad başka hesapta) dönen olmadı. Ad değişecekse önce `appstore_ad.py --dene`.
- Yapı: her dilin açıklaması kaynak dille (en) aynı satır, madde ve boş satır düzeninde; bir dili eski sürümde
  bırakmak testi düşürür.
- Bozma turu: `python3 belgeler/bozma/magaza_uret.py` yamaları yeniden üretir (metin değişince bayatlar), sonra
  `bash ~/.claude/skills/kanitli-yeniden-yapilanma/scripts/bozma-turu.sh -t "python3 test/magaza_metinleri.py && python3 test/magaza_dilleri.py" belgeler/bozma/magaza`.

- **Mağazada (18.12.2026):** ad `uygulama/arac/appstore_ad.py`, alt başlık + açıklama + anahtar sözcükler + tanıtım `uygulama/arac/appstore_metin.py` ile 20 yerelde 1.0 sürümüne yazıldı ve API'den geri okundu (fark yok). Metin değişince bu dosya düzenlenir, sonra iki araç yeniden koşulur; konsolda elle düzenlenmez.
- **Bağlantılar (18.12.2026):** gizlilik (`privacyPolicyUrl`) ve destek (`supportUrl`) adresi tek kaynaktan, `uygulama/arac/magaza_metin.py` GIZLILIK/DESTEK; `appstore_metin.py` 20 yerelde yazdı ve geri okudu. Sayfalar littlehazelnut.com'da yayında (aynı gün; `arac/yasal_araclar.py`, EN + TR tek sayfa).

---

## en

### name
Umi: Ingredient Checker

### subtitle
Food Additives & Allergen Info

### promo
Photograph an ingredient list or scan a barcode. Umi shows what is known about each ingredient, with its source. Food, cosmetics, cleaning. No ads, no account.

### keywords
scanner,cosmetics,e numbers,inci,allergy,barcode,skincare,vegan,detergent,nutrition,paraben,gluten

### description
Turn the fine print into plain facts. Umi reads the ingredient list on food, cosmetics and cleaning products and shows what is known about each ingredient, with the source beside it.

READ ANY LABEL
• Read Label: Take photo of the ingredient list, or Scan barcode
• Food · Cosmetics · Cleaning: three kinds of label, one place
• Recognised ingredients explained: what each one is and what regulators and researchers say about it
• Every statement names its source: EU and Turkish regulations, EFSA, IARC, the EU CosIng database

WHAT YOU SEE
• E numbers and additives, with the Daily limit where an authority has set one
• Cosmetic ingredients by INCI name: restricted, banned and watch-listed substances
• Hazard statements on cleaning products (H and EUH codes)
• Caution in Combination: ingredients that matter when they appear together
• Nutrition: the nutrition table read from the label
• Encyclopedia: pages on E numbers and on common cosmetic and cleaning ingredients

MADE FOR YOU
• My Profile: choose allergens, vegan or vegetarian, pregnancy, baby and more; matching ingredients are highlighted
• Compare two products side by side
• My Saved Products: keep a product to look at later
• Share a result as an image

SOURCES, NOT VERDICTS
• Checks label ingredients against official sources; it never gives approval.
• When nothing is found, Umi says so. This is not an approval; check the label yourself.
• Umi is not medical advice.

NO ADS, NO ACCOUNT
• No ads, no account
• Umi Premium is an optional in-app purchase (monthly, yearly or lifetime): family profiles, no daily limit on comparing products or opening your scan history. Scanning, every warning and its source stay open to everyone.
• Google Analytics only if you allow it; you can turn it off in My Profile
• Photos are not stored. Most are read on your device; when a reading is uncertain, the photo is sent to Google Cloud Vision only to read the text.

Languages: English, Türkçe. The app and its ingredient recognition work in English and Turkish.

Privacy: https://littlehazelnut.com/umi/gizlilik/
Terms of Use: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Support: https://littlehazelnut.com/umi/destek/

## tr

### name
Umi: İçindekiler Analizi

### subtitle
Gıda ve Kozmetik Etiketi Oku

### promo
İçindekiler listesinin fotoğrafını çekin ya da barkodu okutun. Umi her bileşen hakkında bilineni kaynağıyla gösterir. Gıda, kozmetik, temizlik. Reklam yok, hesap yok.

### keywords
içerik,katkı maddesi,e kodu,barkod,alerjen,inci,vegan,temizlik,deterjan,cilt bakımı,paraben

### description
Küçük yazıyı anlaşılır bilgiye çevirin. Umi; gıda, kozmetik ve temizlik ürünlerinin içindekiler listesini okur, her bileşen hakkında bilineni kaynağıyla birlikte gösterir.

HER ETİKETİ OKUYUN
• Etiket Oku: içindekiler listesi için Fotoğraf çek ya da Barkod okut
• Gıda · Kozmetik · Temizlik: üç tür etiket tek yerde
• Tanınan bileşenlerin açıklaması: ne olduğu, kurumların ve araştırmaların ne dediği
• Her bilginin kaynağı yanında: AB ve Türkiye mevzuatı, EFSA, IARC, AB CosIng veritabanı

NELER GÖRÜRSÜNÜZ
• E kodları ve katkı maddeleri; bir kurum belirlediyse Günlük sınır
• INCI adıyla kozmetik bileşenleri: kısıtlı, yasaklı ve izleme listesindeki maddeler
• Temizlik ürünlerinde zararlılık ifadeleri (H ve EUH kodları)
• Birlikte Dikkat: bir arada bulunduğunda önem kazanan bileşenler
• Besin Değerleri: etiketten okunan besin tablosu
• Ansiklopedi: E kodları ile yaygın kozmetik ve temizlik bileşenlerinin sayfaları

SİZE GÖRE
• Profilim: alerjen, vegan ya da vejetaryen, hamilelik, bebek ve daha fazlasını seçin; eşleşen bileşenler öne çıkar
• Karşılaştır: iki ürünü yan yana görün
• Kaydedilen Ürünlerim: ürünü sonra bakmak için saklayın
• Paylaş: sonucu görsel olarak gönderin

HÜKÜM DEĞİL, KAYNAK
• Etiketteki içerikleri resmi kaynaklarla karşılaştırır; onay vermez.
• Bir şey bulunamadıysa Umi bunu söyler. Bu bir onay değildir; etiketi kendiniz kontrol edin.
• Umi tıbbi tavsiye vermez.

REKLAM YOK, HESAP YOK
• Reklam yok, hesap yok
• Umi Premium isteğe bağlı bir uygulama içi satın almadır (aylık, yıllık ya da ömür boyu): aile profilleri, ürün karşılaştırmayı ve tarama geçmişini günlük sınır olmadan açma. Tarama, bütün uyarılar ve kaynakları herkese açık kalır.
• Google Analytics yalnızca izin verirseniz; Profilim'den kapatabilirsiniz
• Fotoğraf saklanmaz. Çoğu fotoğraf cihazınızda okunur; okuma belirsizse fotoğraf yalnızca yazının okunması için Google Cloud Vision'a gönderilir.

Diller: Türkçe, English. Uygulama ve bileşen tanıma Türkçe ve İngilizce çalışır.

Gizlilik: https://littlehazelnut.com/umi/gizlilik/
Kullanım Koşulları: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Destek: https://littlehazelnut.com/umi/destek/

## de

### name
Umi: Inhaltsstoff-Check

### subtitle
Zutaten & INCI, mit Quellen

### promo
Zutatenliste fotografieren oder Barcode scannen. Umi zeigt, was über jeden Inhaltsstoff bekannt ist, mit Quelle. Essen, Kosmetik, Reiniger. Keine Werbung, kein Konto.

### keywords
lebensmittel,kosmetik,zusatzstoffe,e nummern,allergene,barcode,etikett,vegan,reiniger,nährwerte

### description
Aus Kleingedrucktem werden klare Fakten. Umi liest die Zutatenliste von Lebensmitteln, Kosmetik und Reinigungsmitteln und zeigt, was über jeden Inhaltsstoff bekannt ist, mit der Quelle daneben.

JEDES ETIKETT LESEN
• Etikett lesen (in der App: Read Label): Zutatenliste fotografieren oder Barcode scannen
• Lebensmittel · Kosmetik · Reinigung: drei Arten von Etiketten an einem Ort
• Erkannte Inhaltsstoffe erklärt: was sie sind und was Behörden und Forschung dazu sagen
• Jede Aussage nennt ihre Quelle: EU-Recht und türkisches Recht, EFSA, IARC, die EU-Datenbank CosIng

WAS SIE SEHEN
• E-Nummern und Zusatzstoffe, mit Tagesgrenze, wo eine Behörde sie festgelegt hat
• Kosmetische Inhaltsstoffe nach INCI-Namen: eingeschränkte, verbotene und beobachtete Stoffe
• Gefahrenhinweise auf Reinigungsmitteln (H- und EUH-Codes)
• Gemeinsam beachten: Inhaltsstoffe, die zusammen eine Rolle spielen
• Nährwerte: die vom Etikett gelesene Nährwerttabelle
• Enzyklopädie (Encyclopedia): Seiten zu E-Nummern und zu häufigen Inhaltsstoffen in Kosmetik und Reinigern

FÜR SIE GEMACHT
• Mein Profil (My Profile): Allergene, vegan oder vegetarisch, Schwangerschaft, Baby und mehr wählen; passende Inhaltsstoffe werden hervorgehoben
• Zwei Produkte nebeneinander vergleichen
• Gespeicherte Produkte: ein Produkt für später merken
• Ein Ergebnis als Bild teilen

QUELLEN STATT URTEILE
• Umi vergleicht die Inhaltsstoffe auf dem Etikett mit offiziellen Quellen und gibt nie eine Freigabe.
• Wird nichts gefunden, sagt Umi das. Das ist keine Freigabe; prüfen Sie das Etikett selbst.
• Umi ist keine medizinische Beratung.

KEINE WERBUNG, KEIN KONTO
• Keine Werbung, kein Konto
• Umi Premium ist ein optionaler In-App-Kauf (monatlich, jährlich oder lebenslang): Familienprofile, Produkte vergleichen und den Verlauf öffnen ohne Tageslimit. Das Scannen, alle Warnhinweise und ihre Quellen bleiben für alle offen.
• Google Analytics nur mit Ihrer Erlaubnis; in „Mein Profil“ abschaltbar
• Fotos werden nicht gespeichert. Die meisten werden auf Ihrem Gerät gelesen; ist das Ergebnis unklar, geht das Foto nur zum Lesen des Textes an Google Cloud Vision.

Sprachen der App: English, Türkçe. Die App und ihre Erkennung der Inhaltsstoffe arbeiten auf Englisch und Türkisch.

Datenschutz: https://littlehazelnut.com/umi/gizlilik/
Nutzungsbedingungen: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Support: https://littlehazelnut.com/umi/destek/

## es

### name
Umi: Lector de Ingredientes

### subtitle
Alimentos, cosmética, limpieza

### promo
Fotografía la lista de ingredientes o escanea el código de barras. Umi muestra lo que se sabe de cada ingrediente, con su fuente. Sin anuncios y sin cuenta.

### keywords
aditivos,números e,inci,alérgenos,código,barras,etiqueta,vegano,nutrición,parabenos,gluten

### description
Convierte la letra pequeña en datos claros. Umi lee la lista de ingredientes de alimentos, cosméticos y productos de limpieza y muestra lo que se sabe de cada ingrediente, con la fuente al lado.

LEE CUALQUIER ETIQUETA
• Leer etiqueta (en la app: Read Label): fotografía la lista de ingredientes o escanea el código de barras
• Alimentos · Cosméticos · Limpieza: tres tipos de etiqueta en un solo lugar
• Ingredientes reconocidos, explicados: qué son y qué dicen las autoridades y la investigación
• Cada dato indica su fuente: normativa de la UE y de Turquía, EFSA, IARC, la base de datos CosIng de la UE

LO QUE VES
• Números E y aditivos, con el límite diario cuando una autoridad lo ha fijado
• Ingredientes cosméticos por nombre INCI: sustancias restringidas, prohibidas y en listas de vigilancia
• Indicaciones de peligro en productos de limpieza (códigos H y EUH)
• Atención en combinación: ingredientes que importan cuando aparecen juntos
• Información nutricional: la tabla leída de la etiqueta
• Enciclopedia (Encyclopedia): páginas sobre números E e ingredientes comunes de cosméticos y limpieza

HECHO PARA TI
• Mi perfil (My Profile): elige alérgenos, vegano o vegetariano, embarazo, bebé y más; los ingredientes que coinciden se destacan
• Compara dos productos lado a lado
• Productos guardados: guarda un producto para verlo después
• Comparte un resultado como imagen

FUENTES, NO VEREDICTOS
• Umi compara los ingredientes de la etiqueta con fuentes oficiales y nunca da una aprobación.
• Si no se encuentra nada, Umi lo dice. Eso no es una aprobación; revisa la etiqueta tú mismo.
• Umi no es consejo médico.

SIN ANUNCIOS, SIN CUENTA
• Sin anuncios, sin cuenta
• Umi Premium es una compra opcional dentro de la app (mensual, anual o de por vida): perfiles familiares, comparar productos y abrir el historial sin límite diario. El escaneo, todas las advertencias y sus fuentes siguen abiertos para todos.
• Google Analytics solo si lo permites; puedes desactivarlo en Mi perfil
• Las fotos no se guardan. La mayoría se lee en tu dispositivo; si la lectura es dudosa, la foto se envía a Google Cloud Vision solo para leer el texto.

Idiomas de la app: English, Türkçe. La app y su reconocimiento de ingredientes funcionan en inglés y turco.

Privacidad: https://littlehazelnut.com/umi/gizlilik/
Términos de uso: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Soporte: https://littlehazelnut.com/umi/destek/

## fr

### name
Umi: Analyse des ingrédients

### subtitle
Aliments, cosmétiques, ménage

### promo
Photographiez la liste d'ingrédients ou scannez le code-barres. Umi montre ce que l'on sait de chaque ingrédient, avec sa source. Sans publicité, sans compte.

### keywords
additifs,numéros e,inci,allergènes,code-barres,étiquette,vegan,lessive,nutrition,gluten,soin

### description
Les petits caractères deviennent des faits clairs. Umi lit la liste d'ingrédients des aliments, des cosmétiques et des produits ménagers et montre ce que l'on sait de chaque ingrédient, avec la source à côté.

LISEZ TOUTE ÉTIQUETTE
• Lire l'étiquette (dans l'app : Read Label) : photographiez la liste d'ingrédients ou scannez le code-barres
• Aliments · Cosmétiques · Entretien : trois types d'étiquettes au même endroit
• Ingrédients reconnus, expliqués : ce qu'ils sont et ce qu'en disent les autorités et la recherche
• Chaque information cite sa source : réglementation de l'UE et de la Turquie, EFSA, IARC, base de données CosIng de l'UE

CE QUE VOUS VOYEZ
• Numéros E et additifs, avec la limite journalière lorsqu'une autorité en a fixé une
• Ingrédients cosmétiques par nom INCI : substances restreintes, interdites ou sous surveillance
• Mentions de danger des produits d'entretien (codes H et EUH)
• À surveiller ensemble : des ingrédients qui comptent lorsqu'ils sont réunis
• Valeurs nutritionnelles : le tableau lu sur l'étiquette
• Encyclopédie (Encyclopedia) : des pages sur les numéros E et les ingrédients courants des cosmétiques et produits d'entretien

FAIT POUR VOUS
• Mon profil (My Profile) : choisissez allergènes, végan ou végétarien, grossesse, bébé et plus ; les ingrédients concernés sont mis en avant
• Comparez deux produits côte à côte
• Produits enregistrés : gardez un produit pour plus tard
• Partagez un résultat sous forme d'image

DES SOURCES, PAS DES VERDICTS
• Umi compare les ingrédients de l'étiquette aux sources officielles et ne donne jamais d'approbation.
• Si rien n'est trouvé, Umi le dit. Ce n'est pas une approbation ; vérifiez vous-même l'étiquette.
• Umi n'est pas un avis médical.

SANS PUBLICITÉ, SANS COMPTE
• Sans publicité, sans compte
• Umi Premium est un achat intégré facultatif (mensuel, annuel ou à vie) : profils famille, comparaison de produits et consultation de l'historique sans limite quotidienne. La lecture des étiquettes, tous les avertissements et leurs sources restent ouverts à tous.
• Google Analytics uniquement si vous l'autorisez ; désactivable dans Mon profil
• Les photos ne sont pas conservées. La plupart sont lues sur votre appareil ; si la lecture est incertaine, la photo est envoyée à Google Cloud Vision uniquement pour lire le texte.

Langues de l'app : English, Türkçe. L'app et sa reconnaissance des ingrédients fonctionnent en anglais et en turc.

Confidentialité : https://littlehazelnut.com/umi/gizlilik/
Conditions d'utilisation : https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Assistance : https://littlehazelnut.com/umi/destek/

## it

### name
Umi: Analisi Ingredienti

### subtitle
Alimenti, cosmetici, detersivi

### promo
Fotografa la lista degli ingredienti o scansiona il codice a barre. Umi mostra ciò che si sa di ogni ingrediente, con la fonte. Niente pubblicità, niente account.

### keywords
additivi,numeri e,inci,allergeni,codice a barre,etichetta,vegano,nutrizione,parabeni,glutine,pulizia

### description
Le scritte in piccolo diventano fatti chiari. Umi legge la lista degli ingredienti di alimenti, cosmetici e prodotti per la pulizia e mostra ciò che si sa di ogni ingrediente, con la fonte accanto.

LEGGI OGNI ETICHETTA
• Leggi etichetta (nell'app: Read Label): fotografa la lista degli ingredienti o scansiona il codice a barre
• Alimenti · Cosmetici · Pulizia: tre tipi di etichetta in un unico posto
• Ingredienti riconosciuti, spiegati: che cosa sono e che cosa ne dicono autorità e ricerca
• Ogni informazione cita la fonte: normativa UE e turca, EFSA, IARC, banca dati CosIng dell'UE

CHE COSA VEDI
• Numeri E e additivi, con il limite giornaliero quando un'autorità lo ha fissato
• Ingredienti cosmetici per nome INCI: sostanze soggette a restrizioni, vietate o sotto osservazione
• Indicazioni di pericolo sui prodotti per la pulizia (codici H ed EUH)
• Attenzione in combinazione: ingredienti che contano quando compaiono insieme
• Valori nutrizionali: la tabella letta dall'etichetta
• Enciclopedia (Encyclopedia): pagine sui numeri E e sugli ingredienti comuni di cosmetici e detergenti

FATTO PER TE
• Il mio profilo (My Profile): scegli allergeni, vegano o vegetariano, gravidanza, neonato e altro; gli ingredienti corrispondenti vengono evidenziati
• Confronta due prodotti fianco a fianco
• Prodotti salvati: conserva un prodotto per dopo
• Condividi un risultato come immagine

FONTI, NON VERDETTI
• Umi confronta gli ingredienti dell'etichetta con le fonti ufficiali e non dà mai un'approvazione.
• Se non viene trovato nulla, Umi lo dice. Non è un'approvazione; controlla tu stesso l'etichetta.
• Umi non è un parere medico.

NIENTE PUBBLICITÀ, NIENTE ACCOUNT
• Niente pubblicità, niente account
• Umi Premium è un acquisto in-app facoltativo (mensile, annuale o a vita): profili famiglia, confronto dei prodotti e consultazione della cronologia senza limite giornaliero. La scansione, tutti gli avvisi e le loro fonti restano aperti a tutti.
• Google Analytics solo se lo consenti; puoi disattivarlo in Il mio profilo
• Le foto non vengono conservate. La maggior parte viene letta sul tuo dispositivo; se la lettura è incerta, la foto viene inviata a Google Cloud Vision solo per leggere il testo.

Lingue dell'app: English, Türkçe. L'app e il riconoscimento degli ingredienti funzionano in inglese e in turco.

Privacy: https://littlehazelnut.com/umi/gizlilik/
Condizioni d'uso: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Assistenza: https://littlehazelnut.com/umi/destek/

## pt

### name
Umi: Análise de Ingredientes

### subtitle
Alimentos, cosmética, limpeza

### promo
Fotografe a lista de ingredientes ou leia o código de barras. O Umi mostra o que se sabe sobre cada ingrediente, com a fonte. Sem anúncios, sem conta.

### keywords
aditivos,números e,inci,alergénios,código,barras,rótulo,vegano,nutrição,parabenos,glúten

### description
As letras pequenas tornam-se factos claros. O Umi lê a lista de ingredientes de alimentos, cosméticos e produtos de limpeza e mostra o que se sabe sobre cada ingrediente, com a fonte ao lado.

LEIA QUALQUER RÓTULO
• Ler rótulo (na app: Read Label): fotografe a lista de ingredientes ou leia o código de barras
• Alimentos · Cosméticos · Limpeza: três tipos de rótulo num só lugar
• Ingredientes reconhecidos, explicados: o que são e o que dizem as autoridades e a investigação
• Cada informação indica a fonte: legislação da UE e da Turquia, EFSA, IARC, base de dados CosIng da UE

O QUE VÊ
• Números E e aditivos, com o limite diário quando uma autoridade o fixou
• Ingredientes cosméticos por nome INCI: substâncias restritas, proibidas e em listas de vigilância
• Advertências de perigo em produtos de limpeza (códigos H e EUH)
• Atenção em combinação: ingredientes que contam quando aparecem juntos
• Valores nutricionais: a tabela lida no rótulo
• Enciclopédia (Encyclopedia): páginas sobre números E e ingredientes comuns de cosméticos e produtos de limpeza

FEITO PARA SI
• O meu perfil (My Profile): escolha alergénios, vegano ou vegetariano, gravidez, bebé e mais; os ingredientes correspondentes ficam em destaque
• Compare dois produtos lado a lado
• Produtos guardados: guarde um produto para ver mais tarde
• Partilhe um resultado como imagem

FONTES, NÃO VEREDICTOS
• O Umi compara os ingredientes do rótulo com fontes oficiais e nunca dá uma aprovação.
• Se nada for encontrado, o Umi di-lo. Isso não é uma aprovação; verifique o rótulo por si.
• O Umi não é aconselhamento médico.

SEM ANÚNCIOS, SEM CONTA
• Sem anúncios, sem conta
• O Umi Premium é uma compra opcional na app (mensal, anual ou vitalícia): perfis de família, comparação de produtos e consulta do histórico sem limite diário. A leitura, todos os avisos e as respetivas fontes continuam abertos a todos.
• Google Analytics apenas se o permitir; pode desativá-lo em O meu perfil
• As fotos não são guardadas. A maioria é lida no seu dispositivo; se a leitura for incerta, a foto é enviada para o Google Cloud Vision apenas para ler o texto.

Idiomas da app: English, Türkçe. A app e o reconhecimento de ingredientes funcionam em inglês e turco.

Privacidade: https://littlehazelnut.com/umi/gizlilik/
Termos de utilização: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Apoio: https://littlehazelnut.com/umi/destek/

## pt_BR

### name
Umi: Leitor de Ingredientes

### subtitle
Alimentos, cosméticos, limpeza

### promo
Fotografe a lista de ingredientes ou escaneie o código de barras. O Umi mostra o que se sabe sobre cada ingrediente, com a fonte. Sem anúncios, sem conta.

### keywords
aditivos,números e,inci,alergênicos,código,barras,rótulo,vegano,nutrição,parabenos,glúten

### description
As letras miúdas viram fatos claros. O Umi lê a lista de ingredientes de alimentos, cosméticos e produtos de limpeza e mostra o que se sabe sobre cada ingrediente, com a fonte ao lado.

LEIA QUALQUER RÓTULO
• Ler rótulo (no app: Read Label): fotografe a lista de ingredientes ou escaneie o código de barras
• Alimentos · Cosméticos · Limpeza: três tipos de rótulo em um só lugar
• Ingredientes reconhecidos, explicados: o que são e o que dizem as autoridades e a pesquisa
• Cada informação indica a fonte: legislação da UE e da Turquia, EFSA, IARC, banco de dados CosIng da UE

O QUE VOCÊ VÊ
• Números E e aditivos, com o limite diário quando uma autoridade o definiu
• Ingredientes cosméticos pelo nome INCI: substâncias restritas, proibidas e em listas de monitoramento
• Frases de perigo em produtos de limpeza (códigos H e EUH)
• Atenção em combinação: ingredientes que importam quando aparecem juntos
• Tabela nutricional: os valores lidos no rótulo
• Enciclopédia (Encyclopedia): páginas sobre números E e ingredientes comuns de cosméticos e produtos de limpeza

FEITO PARA VOCÊ
• Meu perfil (My Profile): escolha alérgenos, vegano ou vegetariano, gravidez, bebê e mais; os ingredientes correspondentes ficam em destaque
• Compare dois produtos lado a lado
• Produtos salvos: guarde um produto para ver depois
• Compartilhe um resultado como imagem

FONTES, NÃO VEREDITOS
• O Umi compara os ingredientes do rótulo com fontes oficiais e nunca dá uma aprovação.
• Se nada for encontrado, o Umi avisa. Isso não é uma aprovação; confira o rótulo você mesmo.
• O Umi não é orientação médica.

SEM ANÚNCIOS, SEM CONTA
• Sem anúncios, sem conta
• O Umi Premium é uma compra opcional no app (mensal, anual ou vitalícia): perfis da família, comparação de produtos e consulta do histórico sem limite diário. A leitura, todos os avisos e suas fontes continuam abertos a todos.
• Google Analytics somente se você permitir; dá para desativar em Meu perfil
• As fotos não são armazenadas. A maioria é lida no seu dispositivo; se a leitura for incerta, a foto é enviada ao Google Cloud Vision somente para ler o texto.

Idiomas do app: English, Türkçe. O app e o reconhecimento de ingredientes funcionam em inglês e turco.

Privacidade: https://littlehazelnut.com/umi/gizlilik/
Termos de uso: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Suporte: https://littlehazelnut.com/umi/destek/

## ru

### name
Umi: Анализ состава

### subtitle
Еда, косметика, бытовая химия

### promo
Сфотографируйте состав или отсканируйте штрихкод. Umi покажет, что известно о каждом ингредиенте, с указанием источника. Без рекламы и без аккаунта.

### keywords
добавки,е коды,inci,аллергены,штрихкод,веган,глютен,уход

### description
Мелкий шрифт превращается в понятные факты. Umi читает состав продуктов питания, косметики и бытовой химии и показывает, что известно о каждом ингредиенте, с указанием источника.

ПРОЧИТАЙТЕ ЛЮБУЮ ЭТИКЕТКУ
• Чтение этикетки (в приложении: Read Label): сфотографируйте состав или отсканируйте штрихкод
• Продукты · Косметика · Бытовая химия: три вида этикеток в одном месте
• Распознанные ингредиенты с пояснением: что это и что о них говорят ведомства и исследования
• У каждого утверждения указан источник: законодательство ЕС и Турции, EFSA, IARC, база данных ЕС CosIng

ЧТО ВЫ УВИДИТЕ
• Е-коды и пищевые добавки, с суточным пределом там, где его установило ведомство
• Косметические ингредиенты по названию INCI: ограниченные, запрещённые вещества и вещества под наблюдением
• Обозначения опасности на бытовой химии (коды H и EUH)
• Внимание к сочетаниям: ингредиенты, которые важны, когда встречаются вместе
• Пищевая ценность: таблица, прочитанная с этикетки
• Энциклопедия (Encyclopedia): страницы о Е-кодах и распространённых ингредиентах косметики и бытовой химии

СДЕЛАНО ДЛЯ ВАС
• Мой профиль (My Profile): выберите аллергены, веганство или вегетарианство, беременность, младенца и другое; совпавшие ингредиенты выделяются
• Сравните два продукта рядом
• Сохранённые продукты: отложите продукт, чтобы посмотреть позже
• Поделитесь результатом в виде изображения

ИСТОЧНИКИ, А НЕ ВЕРДИКТЫ
• Umi сверяет ингредиенты с этикетки с официальными источниками и никогда не даёт одобрения.
• Если ничего не найдено, Umi так и говорит. Это не одобрение; проверьте этикетку сами.
• Umi не является медицинской консультацией.

БЕЗ РЕКЛАМЫ, БЕЗ АККАУНТА
• Без рекламы, без аккаунта
• Umi Premium — необязательная встроенная покупка (на месяц, на год или навсегда): профили семьи, сравнение продуктов и просмотр истории без дневного лимита. Сканирование, все предупреждения и их источники остаются открытыми для всех.
• Google Analytics только с вашего разрешения; отключается в разделе «Мой профиль»
• Фотографии не сохраняются. Большинство читается на вашем устройстве; если чтение неуверенное, фото отправляется в Google Cloud Vision только для чтения текста.

Языки приложения: English, Türkçe. Приложение и распознавание ингредиентов работают на английском и турецком.

Конфиденциальность: https://littlehazelnut.com/umi/gizlilik/
Условия использования: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Поддержка: https://littlehazelnut.com/umi/destek/

## pl

### name
Umi: Analiza składu

### subtitle
Żywność, kosmetyki, chemia

### promo
Sfotografuj skład albo zeskanuj kod kreskowy. Umi pokaże, co wiadomo o każdym składniku, razem ze źródłem. Żywność, kosmetyki, chemia domowa. Bez reklam i bez konta.

### keywords
dodatki,numery e,inci,alergeny,kod kreskowy,etykieta,wegańskie,parabeny,gluten,skład

### description
Drobny druk zamienia się w jasne fakty. Umi czyta skład żywności, kosmetyków i środków czystości i pokazuje, co wiadomo o każdym składniku, razem ze źródłem.

PRZECZYTAJ KAŻDĄ ETYKIETĘ
• Czytaj etykietę (w aplikacji: Read Label): sfotografuj skład albo zeskanuj kod kreskowy
• Żywność · Kosmetyki · Środki czystości: trzy rodzaje etykiet w jednym miejscu
• Rozpoznane składniki z objaśnieniem: czym są i co mówią o nich urzędy i badania
• Każda informacja podaje źródło: prawo UE i Turcji, EFSA, IARC, unijna baza CosIng

CO ZOBACZYSZ
• Numery E i dodatki, z dziennym limitem tam, gdzie ustalił go urząd
• Składniki kosmetyków według nazw INCI: substancje ograniczone, zakazane i obserwowane
• Zwroty wskazujące rodzaj zagrożenia na środkach czystości (kody H i EUH)
• Uwaga na połączenia: składniki, które mają znaczenie, gdy występują razem
• Wartości odżywcze: tabela odczytana z etykiety
• Encyklopedia (Encyclopedia): strony o numerach E oraz częstych składnikach kosmetyków i środków czystości

DLA CIEBIE
• Mój profil (My Profile): wybierz alergeny, weganizm lub wegetarianizm, ciążę, niemowlę i inne; pasujące składniki są wyróżniane
• Porównaj dwa produkty obok siebie
• Zapisane produkty: zachowaj produkt na później
• Udostępnij wynik jako obraz

ŹRÓDŁA, NIE WERDYKTY
• Umi porównuje składniki z etykiety z oficjalnymi źródłami i nigdy nie wydaje aprobaty.
• Gdy nic nie zostanie znalezione, Umi to powie. To nie jest aprobata; sprawdź etykietę samodzielnie.
• Umi nie jest poradą medyczną.

BEZ REKLAM, BEZ KONTA
• Bez reklam, bez konta
• Umi Premium to opcjonalny zakup w aplikacji (miesięcznie, rocznie lub na zawsze): profile rodziny, porównywanie produktów i przeglądanie historii bez dziennego limitu. Skanowanie, wszystkie ostrzeżenia i ich źródła pozostają dostępne dla każdego.
• Google Analytics tylko za Twoją zgodą; można wyłączyć w sekcji Mój profil
• Zdjęcia nie są przechowywane. Większość jest odczytywana na Twoim urządzeniu; gdy odczyt jest niepewny, zdjęcie trafia do Google Cloud Vision wyłącznie w celu odczytania tekstu.

Języki aplikacji: English, Türkçe. Aplikacja i rozpoznawanie składników działają po angielsku i turecku.

Prywatność: https://littlehazelnut.com/umi/gizlilik/
Warunki użytkowania: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Pomoc: https://littlehazelnut.com/umi/destek/

## ja

### name
Umi: 成分チェッカー

### subtitle
食品・化粧品・洗剤のラベルを読む

### promo
原材料表示を撮影するか、バーコードをスキャン。Umiが各成分について分かっていることを出典つきで表示します。食品・化粧品・洗剤に対応。広告なし、アカウント不要。

### keywords
添加物,原材料,アレルゲン,バーコード,スキンケア,栄養,E番号,INCI,洗濯

### description
小さな文字を、分かりやすい事実に。Umiは食品・化粧品・洗剤の成分表示を読み取り、各成分について分かっていることを出典とともに表示します。

どんなラベルも読める
• ラベルを読む（アプリ内表記：Read Label）：成分表示を撮影、またはバーコードをスキャン
• 食品・化粧品・洗剤：3種類のラベルをひとつの場所で
• 認識した成分の解説：何であるか、規制当局や研究が何を述べているか
• すべての情報に出典を明記：EUとトルコの法令、EFSA、IARC、EUのCosIngデータベース

表示される内容
• E番号と食品添加物。当局が定めている場合は一日の上限も表示
• INCI名による化粧品成分：制限・禁止・監視リストの物質
• 洗剤などの危険有害性情報（HコードとEUHコード）
• 組み合わせに注意：一緒に含まれると意味を持つ成分
• 栄養成分：ラベルから読み取った栄養成分表
• 事典（Encyclopedia）：E番号と、化粧品・洗剤によく使われる成分のページ

あなたに合わせて
• マイプロフィール（My Profile）：アレルゲン、ヴィーガン・ベジタリアン、妊娠中、乳児などを選ぶと、該当する成分が強調されます
• 2つの製品を並べて比較
• 保存した製品：あとで見返せるように保存
• 結果を画像で共有

判定ではなく、出典を
• Umiはラベルの成分を公的な情報源と照合します。承認を与えることはありません。
• 何も見つからなかった場合はそのとおり表示します。これは承認ではありません。ラベルはご自身でご確認ください。
• Umiは医学的な助言ではありません。

広告なし、アカウント不要
• 広告なし、アカウント不要
• Umi Premiumは任意のアプリ内課金です（月額、年額、買い切り）：家族プロフィール、製品の比較と履歴の表示が1日の回数制限なし。読み取り、すべての警告とその出典は、だれでも利用できます。
• Google Analyticsは許可した場合のみ。マイプロフィールからオフにできます
• 写真は保存されません。ほとんどは端末上で読み取られ、読み取りが不確かな場合のみ、文字を読むためだけにGoogle Cloud Visionへ送信されます。

アプリの言語：English、Türkçe。アプリと成分の認識は英語とトルコ語に対応しています。

プライバシー：https://littlehazelnut.com/umi/gizlilik/
利用規約：https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
サポート：https://littlehazelnut.com/umi/destek/

## ko

### name
Umi: 성분 분석

### subtitle
식품·화장품·세제 라벨 읽기

### promo
성분표를 촬영하거나 바코드를 스캔하세요. Umi가 각 성분에 대해 알려진 내용을 출처와 함께 보여 줍니다. 식품·화장품·세제. 광고 없음, 계정 없음.

### keywords
첨가물,원재료,알레르기,바코드,스킨케어,비건,영양,전성분,INCI,E번호

### description
작은 글씨를 알기 쉬운 사실로. Umi는 식품, 화장품, 세제의 성분표를 읽고 각 성분에 대해 알려진 내용을 출처와 함께 보여 줍니다.

어떤 라벨이든 읽기
• 라벨 읽기(앱 내 표기: Read Label): 성분표를 촬영하거나 바코드를 스캔
• 식품 · 화장품 · 세제: 세 가지 라벨을 한곳에서
• 인식된 성분 설명: 무엇인지, 규제 기관과 연구에서 무엇이라고 하는지
• 모든 정보에 출처 표시: EU 및 튀르키예 법령, EFSA, IARC, EU CosIng 데이터베이스

볼 수 있는 내용
• E 번호와 식품첨가물, 기관이 정한 경우 일일 한도 표시
• INCI 이름 기준 화장품 성분: 제한, 금지, 감시 목록 물질
• 세제류의 유해·위험 문구(H 및 EUH 코드)
• 함께 있을 때 주의: 같이 들어 있으면 의미가 있는 성분
• 영양 정보: 라벨에서 읽은 영양성분표
• 백과사전(Encyclopedia): E 번호와 화장품·세제에 흔히 쓰이는 성분 페이지

나에게 맞게
• 내 프로필(My Profile): 알레르기 유발 성분, 비건·채식, 임신, 영아 등을 선택하면 해당 성분이 강조됩니다
• 두 제품을 나란히 비교
• 저장한 제품: 나중에 다시 볼 수 있도록 보관
• 결과를 이미지로 공유

판정이 아닌 출처
• Umi는 라벨의 성분을 공식 출처와 대조하며, 승인을 해 주지 않습니다.
• 아무것도 찾지 못하면 그대로 알려 줍니다. 이는 승인이 아닙니다. 라벨을 직접 확인하세요.
• Umi는 의학적 조언이 아닙니다.

광고 없음, 계정 없음
• 광고 없음, 계정 없음
• Umi Premium은 선택 사항인 앱 내 구입입니다(월간, 연간, 평생): 가족 프로필, 하루 횟수 제한 없는 제품 비교와 기록 보기. 스캔과 모든 경고, 그 출처는 누구에게나 열려 있습니다.
• Google Analytics는 허용한 경우에만 사용되며, 내 프로필에서 끌 수 있습니다
• 사진은 저장되지 않습니다. 대부분 기기에서 읽으며, 읽기가 불확실할 때만 글자를 읽기 위해 Google Cloud Vision으로 전송됩니다.

앱 언어: English, Türkçe. 앱과 성분 인식은 영어와 튀르키예어로 작동합니다.

개인정보 처리방침: https://littlehazelnut.com/umi/gizlilik/
이용 약관: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
지원: https://littlehazelnut.com/umi/destek/

## zh_Hans

### name
Umi: 成分查询

### subtitle
食品、化妆品、清洁用品标签解读

### promo
拍下配料表或扫描条形码，Umi 会显示每种成分的已知信息并注明来源。支持食品、化妆品和清洁用品。无广告，无需账号。

### keywords
添加剂,配料表,过敏原,条形码,护肤,纯素,营养,E编号,INCI,防腐剂,洗涤剂

### description
把小字变成清楚的事实。Umi 读取食品、化妆品和清洁用品的成分表，显示每种成分的已知信息，并注明来源。

读懂任何标签
• 读取标签（应用内显示：Read Label）：拍摄成分表，或扫描条形码
• 食品 · 化妆品 · 清洁用品：三类标签，一处查看
• 已识别成分的说明：它是什么，监管机构和研究怎么说
• 每条信息都注明来源：欧盟和土耳其法规、EFSA、IARC、欧盟 CosIng 数据库

你会看到
• E 编号和食品添加剂；如有机构设定，则显示每日限量
• 按 INCI 名称列出的化妆品成分：受限、禁用和列入观察名单的物质
• 清洁用品上的危险说明（H 和 EUH 代码）
• 组合注意：同时出现时值得留意的成分
• 营养成分：从标签读取的营养成分表
• 百科（Encyclopedia）：E 编号以及化妆品和清洁用品常见成分的页面

为你而设
• 我的资料（My Profile）：选择过敏原、纯素或素食、孕期、婴儿等，相关成分会被突出显示
• 并排比较两件产品
• 已保存的产品：留着以后再看
• 以图片形式分享结果

给出来源，而非结论
• Umi 将标签上的成分与官方来源进行比对，绝不给予认可。
• 如果什么都没找到，Umi 会如实告知。这并不代表认可；请自行核对标签。
• Umi 不构成医疗建议。

无广告，无需账号
• 无广告、无需账号
• Umi Premium是可选的应用内购买（月度、年度或终身）：家庭成员档案、不限次数的产品对比和历史记录。扫描、所有警示及其来源始终对所有人开放。
• 仅在你允许时使用 Google Analytics；可在“我的资料”中关闭
• 照片不会被保存。大多数在你的设备上读取；读取结果不确定时，照片才会发送至 Google Cloud Vision，且仅用于读取文字。

应用语言：English、Türkçe。应用及其成分识别支持英语和土耳其语。

隐私政策：https://littlehazelnut.com/umi/gizlilik/
使用条款：https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
支持：https://littlehazelnut.com/umi/destek/

## zh_Hant

### name
Umi: 成分查詢

### subtitle
食品、化妝品、清潔用品標籤解讀

### promo
拍下成分表或掃描條碼，Umi 會顯示每種成分的已知資訊並註明來源。支援食品、化妝品和清潔用品。無廣告，無需帳號。

### keywords
添加物,原料,過敏原,條碼,保養,純素,營養,E編號,INCI,防腐劑,洗劑,麩質

### description
把小字變成清楚的事實。Umi 讀取食品、化妝品和清潔用品的成分表，顯示每種成分的已知資訊，並註明來源。

讀懂任何標籤
• 讀取標籤（App 內顯示：Read Label）：拍攝成分表，或掃描條碼
• 食品 · 化妝品 · 清潔用品：三類標籤，一處查看
• 已辨識成分的說明：它是什麼，主管機關和研究怎麼說
• 每項資訊都註明來源：歐盟和土耳其法規、EFSA、IARC、歐盟 CosIng 資料庫

你會看到
• E 編號和食品添加物；如有機關訂定，則顯示每日上限
• 依 INCI 名稱列出的化妝品成分：受限、禁用和列入觀察名單的物質
• 清潔用品上的危害說明（H 和 EUH 代碼）
• 組合注意：同時出現時值得留意的成分
• 營養成分：從標籤讀取的營養標示
• 百科（Encyclopedia）：E 編號以及化妝品和清潔用品常見成分的頁面

為你而設
• 我的檔案（My Profile）：選擇過敏原、純素或素食、孕期、嬰兒等，相關成分會被標示出來
• 並排比較兩件產品
• 已儲存的產品：留著之後再看
• 以圖片形式分享結果

提供來源，而非結論
• Umi 將標籤上的成分與官方來源比對，絕不給予認可。
• 如果什麼都沒找到，Umi 會如實告知。這並不代表認可；請自行核對標籤。
• Umi 不構成醫療建議。

無廣告，無需帳號
• 無廣告、無需帳號
• Umi Premium是選購的App內購買（月訂閱、年訂閱或終身）：家庭成員檔案、不限次數的產品比較和歷史記錄。掃描、所有警示及其來源始終對所有人開放。
• 僅在你允許時使用 Google Analytics；可在「我的檔案」中關閉
• 照片不會被儲存。大多數在你的裝置上讀取；讀取結果不確定時，照片才會傳送至 Google Cloud Vision，且僅用於讀取文字。

App 語言：English、Türkçe。App 及其成分辨識支援英語和土耳其語。

隱私權政策：https://littlehazelnut.com/umi/gizlilik/
使用條款：https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
支援：https://littlehazelnut.com/umi/destek/

## id

### name
Umi: Cek Komposisi

### subtitle
Makanan, Kosmetik, Pembersih

### promo
Foto daftar komposisi atau pindai barcode. Umi menampilkan apa yang diketahui tentang tiap bahan, lengkap dengan sumbernya. Tanpa iklan, tanpa akun.

### keywords
bahan,aditif,kode e,inci,alergen,barcode,label,vegan,deterjen,gizi,paraben,gluten,skincare

### description
Ubah tulisan kecil menjadi fakta yang jelas. Umi membaca daftar komposisi pada makanan, kosmetik, dan produk pembersih, lalu menampilkan apa yang diketahui tentang tiap bahan, lengkap dengan sumbernya.

BACA LABEL APA PUN
• Baca label (di aplikasi: Read Label): foto daftar komposisi atau pindai barcode
• Makanan · Kosmetik · Pembersih: tiga jenis label di satu tempat
• Penjelasan bahan yang dikenali: apa itu dan apa kata regulator serta penelitian
• Setiap informasi menyebut sumbernya: peraturan Uni Eropa dan Turki, EFSA, IARC, basis data CosIng Uni Eropa

YANG ANDA LIHAT
• Kode E dan bahan tambahan pangan, dengan batas harian bila ada otoritas yang menetapkannya
• Bahan kosmetik menurut nama INCI: zat yang dibatasi, dilarang, dan masuk daftar pantauan
• Pernyataan bahaya pada produk pembersih (kode H dan EUH)
• Perhatian bila digabung: bahan yang penting ketika muncul bersamaan
• Informasi gizi: tabel yang dibaca dari label
• Ensiklopedia (Encyclopedia): halaman tentang kode E serta bahan umum kosmetik dan pembersih

DIBUAT UNTUK ANDA
• Profil saya (My Profile): pilih alergen, vegan atau vegetarian, kehamilan, bayi, dan lainnya; bahan yang cocok akan ditonjolkan
• Bandingkan dua produk berdampingan
• Produk tersimpan: simpan produk untuk dilihat nanti
• Bagikan hasil sebagai gambar

SUMBER, BUKAN VONIS
• Umi membandingkan bahan pada label dengan sumber resmi dan tidak pernah memberi persetujuan.
• Jika tidak ada yang ditemukan, Umi mengatakannya. Itu bukan persetujuan; periksa sendiri labelnya.
• Umi bukan nasihat medis.

TANPA IKLAN, TANPA AKUN
• Tanpa iklan, tanpa akun
• Umi Premium adalah pembelian opsional dalam aplikasi (bulanan, tahunan, atau seumur hidup): profil keluarga, serta membandingkan produk dan membuka riwayat tanpa batas harian. Pemindaian, semua peringatan, dan sumbernya tetap terbuka untuk semua orang.
• Google Analytics hanya jika Anda mengizinkan; bisa dimatikan di Profil saya
• Foto tidak disimpan. Sebagian besar dibaca di perangkat Anda; bila pembacaan meragukan, foto dikirim ke Google Cloud Vision hanya untuk membaca teksnya.

Bahasa aplikasi: English, Türkçe. Aplikasi dan pengenalan bahannya bekerja dalam bahasa Inggris dan Turki.

Privasi: https://littlehazelnut.com/umi/gizlilik/
Ketentuan Penggunaan: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Dukungan: https://littlehazelnut.com/umi/destek/

## vi

### name
Umi: Kiểm tra thành phần

### subtitle
Thực phẩm, mỹ phẩm, tẩy rửa

### promo
Chụp bảng thành phần hoặc quét mã vạch. Umi cho biết những gì đã biết về từng thành phần, kèm nguồn. Thực phẩm, mỹ phẩm, chất tẩy rửa. Không quảng cáo, không tài khoản.

### keywords
phụ gia,số e,inci,dị ứng,quét mã vạch,nhãn,thuần chay,dinh dưỡng,paraben,gluten

### description
Biến dòng chữ nhỏ thành thông tin rõ ràng. Umi đọc bảng thành phần trên thực phẩm, mỹ phẩm và sản phẩm tẩy rửa, rồi cho biết những gì đã biết về từng thành phần, kèm nguồn bên cạnh.

ĐỌC MỌI NHÃN
• Đọc nhãn (trong ứng dụng: Read Label): chụp bảng thành phần hoặc quét mã vạch
• Thực phẩm · Mỹ phẩm · Tẩy rửa: ba loại nhãn ở một nơi
• Giải thích các thành phần nhận diện được: đó là gì, cơ quan quản lý và nghiên cứu nói gì
• Mỗi thông tin đều ghi nguồn: quy định của EU và Thổ Nhĩ Kỳ, EFSA, IARC, cơ sở dữ liệu CosIng của EU

BẠN SẼ THẤY
• Số E và phụ gia, kèm giới hạn hằng ngày khi có cơ quan đặt ra
• Thành phần mỹ phẩm theo tên INCI: chất bị hạn chế, bị cấm và nằm trong danh sách theo dõi
• Cảnh báo nguy hiểm trên sản phẩm tẩy rửa (mã H và EUH)
• Lưu ý khi kết hợp: những thành phần đáng chú ý khi xuất hiện cùng nhau
• Giá trị dinh dưỡng: bảng được đọc từ nhãn
• Bách khoa (Encyclopedia): các trang về số E và thành phần phổ biến trong mỹ phẩm, chất tẩy rửa

DÀNH CHO BẠN
• Hồ sơ của tôi (My Profile): chọn chất gây dị ứng, thuần chay hoặc ăn chay, mang thai, em bé và hơn thế; thành phần trùng khớp sẽ được làm nổi bật
• So sánh hai sản phẩm cạnh nhau
• Sản phẩm đã lưu: giữ lại để xem sau
• Chia sẻ kết quả dưới dạng hình ảnh

NGUỒN, KHÔNG PHẢI PHÁN QUYẾT
• Umi đối chiếu thành phần trên nhãn với nguồn chính thức và không bao giờ đưa ra sự chấp thuận.
• Nếu không tìm thấy gì, Umi sẽ nói rõ. Đó không phải là sự chấp thuận; hãy tự kiểm tra nhãn.
• Umi không phải là lời khuyên y tế.

KHÔNG QUẢNG CÁO, KHÔNG TÀI KHOẢN
• Không quảng cáo, không tài khoản
• Umi Premium là giao dịch mua tùy chọn trong ứng dụng (hằng tháng, hằng năm hoặc trọn đời): hồ sơ gia đình, so sánh sản phẩm và xem lịch sử không giới hạn số lần mỗi ngày. Quét nhãn, mọi cảnh báo và nguồn của chúng luôn mở cho tất cả mọi người.
• Google Analytics chỉ khi bạn cho phép; có thể tắt trong Hồ sơ của tôi
• Ảnh không được lưu. Phần lớn được đọc trên thiết bị của bạn; khi kết quả đọc chưa chắc chắn, ảnh được gửi tới Google Cloud Vision chỉ để đọc chữ.

Ngôn ngữ của ứng dụng: English, Türkçe. Ứng dụng và phần nhận diện thành phần hoạt động bằng tiếng Anh và tiếng Thổ Nhĩ Kỳ.

Quyền riêng tư: https://littlehazelnut.com/umi/gizlilik/
Điều khoản sử dụng: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
Hỗ trợ: https://littlehazelnut.com/umi/destek/

## th

### name
Umi: ตรวจส่วนผสม

### subtitle
อ่านฉลากอาหารและเครื่องสำอาง

### promo
ถ่ายรูปรายการส่วนผสมหรือสแกนบาร์โค้ด Umi จะแสดงสิ่งที่ทราบเกี่ยวกับส่วนผสมแต่ละชนิดพร้อมแหล่งอ้างอิง ไม่มีโฆษณา ไม่ต้องมีบัญชี

### keywords
สารกันเสีย,ภูมิแพ้,บาร์โค้ด,วีแกน,INCI

### description
เปลี่ยนตัวหนังสือเล็ก ๆ ให้เป็นข้อเท็จจริงที่เข้าใจง่าย Umi อ่านรายการส่วนผสมของอาหาร เครื่องสำอาง และผลิตภัณฑ์ทำความสะอาด แล้วแสดงสิ่งที่ทราบเกี่ยวกับส่วนผสมแต่ละชนิดพร้อมแหล่งอ้างอิง

อ่านได้ทุกฉลาก
• อ่านฉลาก (ในแอปแสดงเป็น Read Label): ถ่ายรูปรายการส่วนผสม หรือสแกนบาร์โค้ด
• อาหาร · เครื่องสำอาง · ทำความสะอาด: ฉลากสามประเภทในที่เดียว
• คำอธิบายส่วนผสมที่ระบบรู้จัก: คืออะไร และหน่วยงานกำกับดูแลกับงานวิจัยกล่าวไว้อย่างไร
• ทุกข้อมูลระบุแหล่งอ้างอิง: กฎหมายของสหภาพยุโรปและตุรกี, EFSA, IARC, ฐานข้อมูล CosIng ของสหภาพยุโรป

สิ่งที่คุณจะเห็น
• เลข E และวัตถุเจือปนอาหาร พร้อมขีดจำกัดต่อวันเมื่อมีหน่วยงานกำหนดไว้
• ส่วนผสมเครื่องสำอางตามชื่อ INCI: สารที่ถูกจำกัด ห้ามใช้ และอยู่ในรายการเฝ้าระวัง
• ข้อความแสดงความเป็นอันตรายบนผลิตภัณฑ์ทำความสะอาด (รหัส H และ EUH)
• ข้อควรระวังเมื่อใช้ร่วมกัน: ส่วนผสมที่มีความสำคัญเมื่อพบอยู่ด้วยกัน
• ข้อมูลโภชนาการ: ตารางที่อ่านจากฉลาก
• สารานุกรม (Encyclopedia): หน้าข้อมูลเลข E และส่วนผสมที่พบบ่อยในเครื่องสำอางและผลิตภัณฑ์ทำความสะอาด

ออกแบบมาเพื่อคุณ
• โปรไฟล์ของฉัน (My Profile): เลือกสารก่อภูมิแพ้ วีแกนหรือมังสวิรัติ การตั้งครรภ์ ทารก และอื่น ๆ ส่วนผสมที่ตรงกันจะถูกเน้นให้เห็น
• เปรียบเทียบสองผลิตภัณฑ์เคียงข้างกัน
• ผลิตภัณฑ์ที่บันทึกไว้: เก็บไว้ดูภายหลัง
• แชร์ผลลัพธ์เป็นรูปภาพ

แหล่งอ้างอิง ไม่ใช่คำตัดสิน
• Umi เทียบส่วนผสมบนฉลากกับแหล่งข้อมูลทางการ และไม่เคยให้การรับรอง
• หากไม่พบสิ่งใด Umi จะบอกตามนั้น ซึ่งไม่ใช่การรับรอง โปรดตรวจสอบฉลากด้วยตนเอง
• Umi ไม่ใช่คำแนะนำทางการแพทย์

ไม่มีโฆษณา ไม่ต้องมีบัญชี
• ไม่มีโฆษณา ไม่ต้องมีบัญชี
• Umi Premium คือการซื้อภายในแอปที่เลือกได้ (รายเดือน รายปี หรือตลอดชีพ): โปรไฟล์ครอบครัว เปรียบเทียบสินค้าและดูประวัติได้โดยไม่จำกัดจำนวนครั้งต่อวัน การสแกน คำเตือนทั้งหมด และแหล่งที่มายังคงเปิดให้ทุกคนใช้
• ใช้ Google Analytics เฉพาะเมื่อคุณอนุญาต และปิดได้ในโปรไฟล์ของฉัน
• ระบบไม่เก็บรูปภาพ ส่วนใหญ่อ่านบนอุปกรณ์ของคุณ เมื่อผลการอ่านไม่แน่ชัด รูปจะถูกส่งไปยัง Google Cloud Vision เพื่ออ่านข้อความเท่านั้น

ภาษาของแอป: English, Türkçe แอปและการรู้จำส่วนผสมทำงานเป็นภาษาอังกฤษและภาษาตุรกี

ความเป็นส่วนตัว: https://littlehazelnut.com/umi/gizlilik/
ข้อกำหนดการใช้งาน: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
การสนับสนุน: https://littlehazelnut.com/umi/destek/

## ar

### name
Umi: فاحص المكونات

### subtitle
أغذية، تجميل، منظفات

### promo
صوّر قائمة المكونات أو امسح الباركود. يعرض Umi ما هو معروف عن كل مكوّن مع ذكر المصدر. للأغذية ومستحضرات التجميل والمنظفات. بلا إعلانات وبلا حساب.

### keywords
مضافات,حساسية,باركود,ملصق,نباتي,غلوتين,بارابين,INCI

### description
حوّل الخط الصغير إلى حقائق واضحة. يقرأ Umi قائمة المكونات على الأغذية ومستحضرات التجميل ومواد التنظيف، ويعرض ما هو معروف عن كل مكوّن مع ذكر المصدر.

اقرأ أي ملصق
• قراءة الملصق (في التطبيق: Read Label): صوّر قائمة المكونات أو امسح الباركود
• أغذية · مستحضرات تجميل · تنظيف: ثلاثة أنواع من الملصقات في مكان واحد
• شرح المكونات التي يتعرّف عليها: ما هي وماذا تقول عنها الجهات الرقابية والأبحاث
• كل معلومة تذكر مصدرها: تشريعات الاتحاد الأوروبي وتركيا، EFSA، IARC، قاعدة بيانات CosIng الأوروبية

ما الذي تراه
• أرقام E والمضافات الغذائية، مع الحد اليومي حين تحدده جهة رسمية
• مكونات التجميل بأسماء INCI: مواد مقيّدة ومحظورة وخاضعة للمراقبة
• عبارات الخطر على مواد التنظيف (رموز H و EUH)
• انتباه عند الاجتماع: مكونات تصبح مهمة حين توجد معًا
• القيم الغذائية: الجدول المقروء من الملصق
• الموسوعة (Encyclopedia): صفحات عن أرقام E والمكونات الشائعة في مستحضرات التجميل ومواد التنظيف

مصمَّم لك
• ملفي الشخصي (My Profile): اختر مسببات الحساسية، النباتي الصرف أو النباتي، الحمل، الرضّع وغير ذلك؛ وتُبرَز المكونات المطابقة
• قارن بين منتجين جنبًا إلى جنب
• المنتجات المحفوظة: احتفظ بمنتج للعودة إليه لاحقًا
• شارك النتيجة كصورة

مصادر لا أحكام
• يقارن Umi مكونات الملصق بالمصادر الرسمية ولا يمنح أي موافقة أبدًا.
• إذا لم يُعثر على شيء، يقول Umi ذلك. هذه ليست موافقة؛ تحقق من الملصق بنفسك.
• Umi ليس نصيحة طبية.

بلا إعلانات، بلا حساب
• بلا إعلانات، بلا حساب
• Umi Premium شراء اختياري داخل التطبيق (شهري أو سنوي أو مدى الحياة): ملفات العائلة، ومقارنة المنتجات وفتح السجل دون حد يومي. يبقى المسح وكل التحذيرات ومصادرها متاحة للجميع.
• Google Analytics فقط إذا سمحت بذلك؛ ويمكن إيقافه من ملفي الشخصي
• لا تُحفظ الصور. يُقرأ معظمها على جهازك؛ وإذا كانت القراءة غير مؤكدة تُرسل الصورة إلى Google Cloud Vision لقراءة النص فقط.

لغات التطبيق: English, Türkçe. يعمل التطبيق والتعرّف على المكونات بالإنجليزية والتركية.

الخصوصية: https://littlehazelnut.com/umi/gizlilik/
شروط الاستخدام: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
الدعم: https://littlehazelnut.com/umi/destek/

## hi

### name
Umi: सामग्री जाँच

### subtitle
खाद्य व कॉस्मेटिक लेबल पढ़ें

### promo
सामग्री सूची की फ़ोटो लें या बारकोड स्कैन करें। Umi हर सामग्री के बारे में जो ज्ञात है, उसे स्रोत के साथ दिखाता है। न विज्ञापन, न खाता।

### keywords
एडिटिव,एलर्जी,बारकोड,वीगन,ग्लूटेन,INCI

### description
बारीक अक्षरों को साफ़ तथ्यों में बदलें। Umi खाद्य, कॉस्मेटिक और सफ़ाई उत्पादों की सामग्री सूची पढ़ता है और हर सामग्री के बारे में जो ज्ञात है, उसे स्रोत के साथ दिखाता है।

कोई भी लेबल पढ़ें
• लेबल पढ़ें (ऐप में: Read Label): सामग्री सूची की फ़ोटो लें या बारकोड स्कैन करें
• खाद्य · कॉस्मेटिक · सफ़ाई: तीन तरह के लेबल एक ही जगह
• पहचानी गई सामग्री की व्याख्या: वह क्या है और नियामक संस्थाएँ व शोध उसके बारे में क्या कहते हैं
• हर जानकारी के साथ उसका स्रोत: यूरोपीय संघ और तुर्किये के नियम, EFSA, IARC, यूरोपीय संघ का CosIng डेटाबेस

आप क्या देखते हैं
• E नंबर और खाद्य योजक; जहाँ किसी संस्था ने तय की हो, वहाँ दैनिक सीमा भी
• INCI नाम से कॉस्मेटिक सामग्री: प्रतिबंधित, निषिद्ध और निगरानी सूची वाले पदार्थ
• सफ़ाई उत्पादों पर ख़तरे के कथन (H और EUH कोड)
• साथ होने पर ध्यान दें: वे सामग्री जो एक साथ होने पर मायने रखती हैं
• पोषण मान: लेबल से पढ़ी गई तालिका
• विश्वकोश (Encyclopedia): E नंबरों और कॉस्मेटिक व सफ़ाई उत्पादों की आम सामग्री के पन्ने

आपके लिए
• मेरी प्रोफ़ाइल (My Profile): एलर्जेन, वीगन या शाकाहारी, गर्भावस्था, शिशु आदि चुनें; मेल खाने वाली सामग्री उभारकर दिखाई जाती है
• दो उत्पादों की साथ-साथ तुलना करें
• सहेजे गए उत्पाद: बाद में देखने के लिए उत्पाद रखें
• नतीजे को तस्वीर के रूप में साझा करें

फ़ैसले नहीं, स्रोत
• Umi लेबल की सामग्री को आधिकारिक स्रोतों से मिलाता है और कभी मंज़ूरी नहीं देता।
• कुछ न मिलने पर Umi यही बताता है। यह मंज़ूरी नहीं है; लेबल ख़ुद जाँचें।
• Umi चिकित्सा सलाह नहीं है।

न विज्ञापन, न खाता
• न विज्ञापन, न खाता
• Umi Premium एक वैकल्पिक इन-ऐप ख़रीदारी है (मासिक, वार्षिक या आजीवन): परिवार प्रोफ़ाइल, उत्पादों की तुलना और इतिहास देखने पर कोई दैनिक सीमा नहीं। स्कैन, हर चेतावनी और उसका स्रोत सबके लिए खुले रहते हैं।
• Google Analytics केवल आपकी अनुमति से; इसे मेरी प्रोफ़ाइल में बंद किया जा सकता है
• फ़ोटो सहेजी नहीं जातीं। ज़्यादातर आपके डिवाइस पर ही पढ़ी जाती हैं; पढ़ाई अनिश्चित हो तो फ़ोटो केवल पाठ पढ़ने के लिए Google Cloud Vision को भेजी जाती है।

ऐप की भाषाएँ: English, Türkçe. ऐप और सामग्री की पहचान अंग्रेज़ी और तुर्की में काम करती है।

गोपनीयता: https://littlehazelnut.com/umi/gizlilik/
उपयोग की शर्तें: https://www.apple.com/legal/internet-services/itunes/dev/stdeula/
सहायता: https://littlehazelnut.com/umi/destek/
