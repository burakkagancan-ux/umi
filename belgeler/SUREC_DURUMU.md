# Süreç durumu: Umi

Kaynak: `~/Documents/Claude_Yedek/YENI_PROJE_SURECI.md`. Güncelleme: 26.12.2026.

Bu uygulama süreç belgesinden (12.11.2026) önce başladı (ilk kayıt 02.10.2026; okundu: git log). F0-F11 satırları geriye dönük doldurulmadı. İş planı `YOL_HARITASI.md`'dir (§4 sıra, §6 kullanıcı kararları); bu dosya onun yerine geçmez,
yalnız mağaza yolunun ve ortak adımların durumunu taşır.
Bu dosya yalnız ölçülebilen durumu taşır: mağaza durumu canlı okundu, ortak adımlar `ortak_olc.py` çıktısıdır. Yenilemek için:
`python3 -I ~/Documents/Claude_Yedek/yayin_kapisi/ortak_olc.py --uygulama "Umi"`. İşaretler: [x] tamam, [ ] eksik, [?] ölçülemedi, [–] gerekmez.

## Mağaza
- App Store: 1.0 PREPARE_FOR_SUBMISSION (okundu: ASC API `appStoreVersions`, 26.12.2026); incelemeye gönderilmedi.
- TestFlight: derleme 5 VALID, 23.12.2026 (okundu: ASC API).

## Ortak adımlar (okundu: ortak_olc.py canlı, 26.12.2026; ana çalışma ağacı `claude/yerel-okuma-hizli` dalındaydı)
- [x] BELGE · belge (F1·5): CLAUDE.md, belgeler/SUREC_DURUMU.md, TEKNIK_BORC.md (26.12.2026, bu kayıtla)
- [ ] GIT · git (F1·5): main yerel 316b697 ≠ uzak 10006a0
- [x] CI · ci (F1 çıkış): main son koşu Veri bayatlık nöbetçisi 2026-12-24: success
- [x] KAPI · kapı (F1·8): uygulama/yayin_kapisi.json
- [x] ACILIS · açılış (F1·10a): Tek açılış ekranı: ortada ürün logosu + adı, altta küçük Little Hazelnut imzası, 1,5 sn (karar 12.11 + 13.11.2026)
- [ ] IMZA · imza (F1·10a): D-ACILIS-IMZA: Açılışta Little Hazelnut imzası standart boyda: içerik 393 pt ekranda 88-104 pt (1000x400 görsel 250x100 pt); ölçülen 75 pt
- [x] DIL · dil (F1·9): 19/19; her dilin başlığı var
- [ ] DILSECIM · dilseçim (F1·9): L-DIL-SECIMI: Uygulama içi dil seçimi: yollar.dil_secimi tanımlı değil (eksik ekran, kimlik, test)
- [?] ANALITIK · analitik (F1 (karar 07.12)): GA bağlı: A-GA-BAGLI UYARI: Firebase proje kimliği depoda okunamadı: Google Analytics bağlantısı sınanmadı
- [x] MANIFEST · manifest (F4·23): Uygulama düzeyi PrivacyInfo.xcprivacy Runner hedefinde (Intona; SoClose/Onecade 11.11); NSPrivacyTracking true ise en az bir alan adı (Intona 1.0.1+8 ITMS-91064 reddi)
- [x] WEB · web (F4·24): GET https://littlehazelnut.com/umi/gizlilik/ 200; GET https://littlehazelnut.com/umi/gizlilik/ 200; GET https://littlehazelnut.com/umi/destek/ 200; Gizlilik politikası bağlantısı uygulama…
- [–] URUN · ürün (F4·22): satın alma yok
- [–] BOLGE · bölge (F4·22): App Store'da satın alma yok
- [–] REKLAM · reklam (F2·13): reklam yok
- [x] DERLE · derle (F1·11): arac/magaza_derle.sh
- [ ] KALIP · kalıp (F1·11): kalıba geçmedi (arac/KALIP.json yok; geçiş uygulamanın bir sonraki sürümünde)
- [x] TESTFLIGHT · tflight (F2·13): 1 iç grup; 5 2026-12-23 VALID
- [x] SOZCUK · sözcük (F5·30): ABD rakip sözcük taraması en çok 30 günlük (3 gün); yerel dil sözcük taraması en çok 30 günlük (2 gün)

## Açık [C] (Claude)
- Uygulama içi dil seçimi (DILSECIM): Ayarlar'a tek satır + test. Ayrıntı `TEKNIK_BORC.md`.
- Betiklerin kalıba geçişi (KALIP): bir sonraki sürümde.
- İmza boyu (IMZA): düzeltme umi#263'te; birleşince kapanır.
- GIT: yerel `main` uzaktakinden geride (316b697 ≠ 10006a0); `git pull` ile kapanır.
- ANALITIK: Firebase proje kimliği depodan okunamıyor, Google Analytics bağlantısı sınanamadı.

## Açık [S] (kullanıcı)
- umi#263'ü birleştirmek (açılış imzası boyu).
- 1.0'ı incelemeye gönderme kararı.
