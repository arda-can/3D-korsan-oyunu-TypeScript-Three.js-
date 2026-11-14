# Kara Bayrak — Eksik Haritası ve Yol Haritası

Tarih: 2026-11-13 · Kapsam: Faz 1 + "kıç kamerası / 13 ada" turu sonrası durum.
Kaynaklar: kod taraması, 114 birim testi, headless Chrome'da (Intel UHD, 1600x900) ölçümler.
Etiketler: **[ölçüldü]** çalıştırılıp görüldü · **[koddan]** kodda doğrulandı · **[tahmin]** veriden hesaplandı · **[doğrulanmadı]** şüphe, test edilmedi.

---

## 1. Şu an ne durumda (ölçümler)

| Konu | Sonuç |
|---|---|
| Açılış süresi (dev) | ~1,4 sn **[ölçüldü]** |
| Normal sahne | 42 çizim çağrısı, 176 bin üçgen **[ölçüldü]** |
| **22 gemi aynı anda ekranda (en kötü durum)** | **351 çizim çağrısı, 237 bin üçgen, ort. 23 ms/kare (≈43 FPS), p95 35 ms** **[ölçüldü]** |
| Sabit adım (fizik+AI) | 0,07 ms/adım, sorun yok **[ölçüldü]** |
| Bellek sızıntısı | 40 doğur-kaldır turundan sonra geometri sayısı başa döndü (243 → 13), sızıntı yok **[ölçüldü]** |
| Yeni gemi kurma | ~4 ms/gemi **[ölçüldü]** |
| Üretim paketi | 653 kB (174 kB gzip) **[ölçüldü]** |
| Test | 114 birim testi (logic, AI, arazi) · uçtan uca testler repoda **yok**, yalnızca benim geçici betiklerimde |

## 2. Artılar (korunacaklar)

- Saf mantık katmanı tam testli; denge sabitleri `src/data/` altında tek yerde.
- Sürümlü kayıt, ölüm cezası kayda anında işleniyor (sayfa yenileyerek kaçılamaz).
- Fizik/çizim ayrımı (60 Hz sabit adım), uzaktaki gemiler çizilmiyor.
- Görsel kimlik: low-poly adalar (13 farklı tip), dokulu yelkenler, rüzgâra tepki veren yelken ve bayrak.
- Faz 2/3 alanları (ün, mürettebat, mermi tipi) veri ve kayıtta hazır; Faz 2 adaları verisi hazır.
- F1 hata ayıklama paneli denge denemelerini kolaylaştırıyor.

## 3. Eksik haritası

Önem: 🔴 oyunu bozuyor/şimdi düzeltilmeli · 🟠 deneyimi ciddi zayıflatıyor · 🟡 cila.

### 3.1 Oynanış ve denge

| # | Eksik | Kanıt | Önem |
|---|---|---|---|
| G1 | **Tehdit yok.** Düşmanlar kışkırtılmadan asla saldırmıyor; ölmek yalnızca oyuncunun seçimi. Gerilim yok. | Devriye yalnızca `provoked` ile saldırır **[koddan]** | 🟠 |
| G2 | **Altın harcayacak yer az, hedef yok.** Tüm geliştirmelerin toplamı ≈ 26.900 altın; gemi satın alma yok (Brigantin listelenmiş ama alınamıyor); oyunun sonu/hedefi yok. | Hesap: taban x 15,8 toplam **[tahmin]** | 🟠 |
| G3 | **Ekonomi dengesi doğrulanmadı.** Bir ticaret şalupası ≈ 400 altın (≈100 altın + ≈300 değerinde mal); Altın Kumsal'a ipek taşımak ≈ 840 altın/sefer ama başlangıç sermayesi 100. Hangi yolun kazançlı olduğu bilinmiyor. | Veri tablolarından **[tahmin]** | 🟠 |
| G4 | **Silah derinliği az.** Tek mermi, sabit menzil, 1/2/3 tuşları bağlı değil, basılı tutarak ateş = spam. | `KeyQ/E` dışında silah girdisi yok **[koddan]** | 🟠 |
| G5 | **Rüzgâr oyuncuya görünmüyor.** Hızı etkiliyor ama dünyada işareti yok (yalnızca pusula). | HUD pusulası dışında gösterge yok **[koddan]** | 🟡 |
| G6 | Düşman çeşidi az (3 tip), hepsi benzer davranıyor; konvoy, avcı, rakip korsan yok. | `activeEnemies(1)` = 3 **[koddan]** | 🟡 |
| G7 | Zorluk eğrisi yalnızca düşman sayısı/donanma oranı; güçlü düşman ya da boss yok. | `spawnRules.ts` **[koddan]** | 🟡 |

### 3.2 Arayüz ve ilk deneyim

| # | Eksik | Kanıt | Önem |
|---|---|---|---|
| U1 | **Öğretici yok.** Kontroller yalnızca menüde küçük yazıyla; oyun içinde tek ipucu "W ile yelken aç". Rüzgâr, borda yayı, teslim kuralı öğretilmiyor. | `newGame()` bildirimi **[koddan]** | 🔴 |
| U2 | **Geliştirici dili oyuncuya sızıyor:** Tersane'de "Yeni gemi satın alma Faz 2'de eklenecek", Meyhane'de "ilerideki sürümlerde". | `portMenu.ts:185`, `renderTavern` **[koddan]** | 🔴 |
| U3 | **Ses kaydırıcısı hiçbir şey yapmıyor.** Kamera hassasiyeti yalnızca yakınlaştırmayı etkiliyor. Kalite, tam ekran, tuş atama ayarı yok. | `menus.ts` **[koddan]** | 🟠 |
| U4 | Hedef/görev göstergesi yok: oyuncu "şimdi ne yapmalıyım" sorusuna cevap bulamıyor. Büyük haritada rota, işaret, fiyat bilgisi yok. | `maps.ts` **[koddan]** | 🟠 |
| U5 | Ölüm ekranı yok: gemi batıyor, sonra sessizce yeniden doğuyor; ne kaybedildiği yalnızca iki bildirim. | `die()` **[koddan]** | 🟡 |
| U6 | Pazarda yalnızca "taban fiyata göre ▲/▼" ipucu var; en kârlı rota, fiyat geçmişi, ambar planı yok. | `portMenu.ts` **[koddan]** | 🟡 |
| U7 | Sekme odağı kaybolunca oyun duraklamıyor (zaman akıyor, düşman var). | blur'da yalnızca tuşlar bırakılır **[koddan]** | 🟡 |
| U8 | Erişilebilirlik: kırmızı/yeşil can çubuğu (renk körlüğü), yazı boyutu seçeneği yok. | **[koddan]** | 🟡 |
| U9 | Kamera adalara/dağlara girebilir (60 birimlik sivri kayalar). | **[doğrulanmadı]** | 🟡 |

### 3.3 Performans

| # | Eksik | Kanıt | Önem |
|---|---|---|---|
| P1 | **Kalabalık sahnede 43 FPS.** Gemi başına ~14 mesh + gölge geçişi; hedef 60 FPS. | 351 çizim çağrısı, 23 ms **[ölçüldü]** | 🟠 |
| P2 | Adalar her karede gölge haritasına da giriyor; 13 ada x ~13 bin üçgen. Palmiyeler/ağaçlar örneklenmiyor (instancing yok). | 176 bin üçgen **[ölçüldü]** | 🟠 |
| P3 | Kalite ayarı ve uyarlanabilir çözünürlük yok; zayıf ekran kartında düşürülemez. | **[koddan]** | 🟡 |

### 3.4 Görsel ve ses

| # | Eksik | Önem |
|---|---|---|
| V1 | **Ses ve müzik hiç yok** (Faz 3 planı; en büyük "bitmemişlik" hissi). | 🟠 |
| V2 | Gemi hasarı görünmüyor (delik, yırtık yelken, yangın); top geri tepmesi yok. | 🟡 |
| V3 | Gece-gündüz, hava, yağmur, fırtına yok; dalgalar rüzgârdan bağımsız. | 🟡 |
| V4 | Adalar ölü: hareketli tekne, kuş, baca dumanı yok; liman yaklaşırken geçiş animasyonu yok. | 🟡 |
| V5 | Arayüz yazı tipi varsayılan, simgeler yok; geçiş animasyonları az. | 🟡 |

### 3.5 Teknik borç ve kalite

| # | Eksik | Kanıt | Önem |
|---|---|---|---|
| T1 | **Uçtan uca testler repoda yok.** 45 kontrollük betik yalnızca geçici klasörümde. | **[koddan]** | 🔴 |
| T2 | `game.ts` 913 satır "tanrı sınıf": savaş, doğma, liman, kamera, giriş, kayıt hep orada; test edilemiyor. | **[ölçüldü]** | 🟠 |
| T3 | Üretim derlemesi tarayıcıda denenmedi (yalnızca `npm run dev`). | **[koddan]** | 🟠 |
| T4 | Kayıt: tek yuva, dışa/içe aktarma yok, bozuk kayıt yedeği yok, göç zinciri hiç denenmedi (henüz v1). | `save.ts` **[koddan]** | 🟡 |
| T5 | Lint/format yok, CI yok, uzak depo yok; hata raporlama yok. | **[koddan]** | 🟡 |
| T6 | F1 hata ayıklama paneli üretimde de açık. | **[koddan]** | 🟡 |

### 3.6 Tasarımdan kalan içerik (Faz 2 / Faz 3)

Mermi tipleri (1/2/3) · ün sistemi · mürettebat ve meyhane · konvoylar · donanma fırkateyni · Kraliyet Kalesi · Kaçakçı Koyu · gemi satın alma · rakip korsanlar · hazine haritası ve Kemik Resifi · fırtınalar · Hayalet Kalyon · söylentiler · ses ve müzik · gece-gündüz · "adalara akın" (büyük özellik, ayrıca tasarlanacak).

---

## 4. Plan v2 (geri bildirimle revize edildi)

İlkeler: her aşamanın **ayrı tamamlanma ölçütü** var · performans çalışması **zaman kutulu** (oynanışı süresiz ertelemez) · ölçmeden optimize edilmez · "bitti" demek için komutla doğrulanan kanıt gerekir.

**v1'den değişenler:** otomasyon M0'a alındı; M1 hedefi "çizim çağrısı" yerine akıcılık oldu ve önce teşhis yapılıyor (gövde zaten birleşik, adalar zaten ada başına birleşik); M2 ikiye bölündü; ekonomi simülatörü satın almadan önce, strateji karşılaştırmalı; görünür kısa vadeli hedef M2a'ya çekildi; ses hibrit; ses ayarı M2a'ya alındı.

### M0 — Güvenilirlik ve ilk deneyim
**Tamamlanma ölçütü:**
- `npm run verify` tek komut: birim testleri + tür kontrolü + üretim derlemesi + **üretim sunucusunda (`vite preview`)** uçtan uca test; çıkış kodu 0.
- E2E senaryoları: yeni oyun · limanda al/sat/geliştir/onar · ölüm → ceza → yeniden doğma · kaydet → sayfayı yenile → Devam Et · sekme gizlenince duraklama (dönünce **oyuncu başlatana kadar** akmaz) · konsolda hata yok.
- Kısa öğretici: 6 adım, atlanabilir, ayarlardan yeniden açılır, tamamlanınca tekrar çıkmaz.
- Oyuncuya dönük metinlerde "Faz / ilerideki sürüm" yok; çalışmayan ses ayarı yanıltmıyor (devre dışı ve açıklamalı).
- Üretimde F1 paneli ve `window.game` yok; `?debug` ile açılır.
- CI bağlantısı depo hazır olunca eklenir; script'ler buna hazır (`verify` tek giriş noktası).

### M1 — Ölçümle sınırlı performans
**Zaman kutusu:** tek çalışma dilimi. Dilim biterse mevcut sonuçla M2'ye geçilir, kalan iş kalite seçeneklerine bırakılır.
- **Tekrarlanabilir senaryo:** 1600x900, piksel oranı 1, kalite "yüksek", sabit gemi dağılımı (22 sabit gemi), sabit kamera ve rüzgâr; 3 tekrar. Çıktı: kare süresi **ort. / p95 / p99**, `gl.finish()` ile saf çizim maliyeti, çizim çağrısı ve üçgen (çağrı sayısı yardımcı göstergedir, başarı ölçütü değildir).
- **Önce teşhis:** gölge, yelkenler, adalar, okyanus ve çözünürlüğü tek tek aç/kapa; yalnızca en büyük payı hedefle.
- **Ölçüt:** bu senaryoda p95 ≤ 16,7 ms. Sağlanamazsa en büyük pay kalite seçeneğine (gölge kapalı/düşük/yüksek, çözünürlük %100/75/50) bağlanır ve sonuç yazılır.
- Otomatik kalite ve uzak ada detay seviyeleri **yalnızca** ölçüm gerektirirse.

### M2a — Para kazan → gemi al → tehditle karşılaş
**Tamamlanma ölçütü:** sıfırdan başlayan oyuncu Brigantin'e ulaşabiliyor, hedefi HUD'da görüyor ve yolda tehditle karşılaşıyor; bot senaryosu bunu kanıtlıyor.
1. `game.ts`'i sistemlere böl (savaş, doğma, liman, kamera, giriş); davranış değişmez, E2E koruyucu.
2. **Ekonomi simülatörü** (satın almadan *önce*): tüccar / yağmacı / karma stratejiler, sabit rastgelelik tohumları; seyahat, tamir, ölüm ve yükseltme kayıpları dahil; metrikler: altın/dk ve **ilk Brigantin'e kadar geçen süre**. Ölüm olasılığı gibi ölçülmemiş varsayımlar için duyarlılık aralığı verilir. Sonuçlar, tarayıcıda oynayan botla gerçek oynanışa karşı kontrol edilir.
3. **Gemi satın alma** + HUD hedef takibi ("Brigantin: 1.240 / 2.500").
4. **Ün + devriye döngüsü:** yağma +0,5, donanma batırma +1, günlük -0,5; ün 1+ iken devriyeler saldırır. Ölüm sarmalına karşı: devriye sayısı/sıklığı üst sınırlı, ün yalnızca belirli etkiler açar (fırkateyn M2b'de). **Ünün düşürülmesi aynı aşamada çözülür:** pasif düşüş + (Öneri) Kızıl Liman'da ücretli rüşvet; tasarım rüşveti Kaçakçı Koyu'na koyuyor, o ada gelince taşınır.
5. **Düşman mürettebatı hasarla azalsın.** Şu an hiç azalmıyor, teslim kuralının mürettebat kolu çalışmıyor.
6. **Ses altyapısı (hibrit):** AudioContext ilk oyuncu etkileşiminde başlar; sentez: menü tıklaması, top, isabet, liman işlemi; çalışan ses kaydırıcısı. Kayıt örnekleri (top, ahşap, yelken, deniz, martı) açık lisanslı, tercihen **CC0**; kaynak ve lisans `assets/audio/LICENSES.md`'de tutulur. Müzik temel döngü oturunca.

### M2b — Tehdit derinliği
- Donanma Fırkateyni (ün 3+ iken avlar).
- Mermi tipleri 1/2/3. **Saçma'nın somut avantajı** (mürettebat yokken bile): düşman mürettebatını öldürür → can düşmeden teslim → ganimetin **tamamı** (batırınca yarısı kaybolur). Zincir gülle: hedef hızı -%40 → kaçan tüccarı yakalamak. Bedeli: kısa menzil ve az gövde hasarı.

### M3 — Dünya ve çeşitlilik
Kraliyet Kalesi + Kaçakçı Koyu · mürettebat + Meyhane · konvoy ve düşman çeşitleri · büyük haritada rota/işaret, pazarda en kârlı rota ipucu.

### M4 — His ve cila
Hasar görseli ve top geri tepmesi · gece-gündüz ve hava · rüzgâr göstergeleri · ölüm/özet ekranı · erişilebilirlik · adalara canlılık · müzik.

### M5 — Final içerik
Söylentiler · hazine haritası ve Kemik Resifi · fırtınalar · rakip korsanlar · **Hayalet Kalyon** (uzun vadeli hedef) · adalara akın (ayrı tasarım).

### M6 — Yayın hazırlığı
Lint/format · CI bağlantısı · kayıt dışa/içe aktarma ve yedek · barındırma · sürüm numarası.

## 5. Karar bekleyen noktalar

1. **Ses örnekleri:** seçilen CC0 kayıtları ben dinleyemem; seçim ve onay sende olmalı (kaynak/lisans kaydı bende).
2. **Rüşvet yeri:** M2a'da Kızıl Liman'da geçici rüşvet uygun mu, yoksa ün yalnızca pasif mi düşsün?
3. **Referans cihaz:** ölçümler bu makinedeki Intel UHD'de; farklı bir hedef cihaz varsa söyle.
---

## 6. Durum günlüğü

### M0 — tamamlandı (2026-11-13)
Ölçüt karşılandı: `npm run verify` = tür kontrolü + 131 birim testi + üretim derlemesi + üretim sunucusunda **62 E2E kontrolü**, çıkış kodu 0 (E2E art arda 4 turda kararlı). Yeni: kısa öğretici (6 adım, atlanır, ayardan yeniden açılır), sekme/odak kaybında duraklama (dönünce oyuncu "Devam"a basar), `?debug` kapısı (üretimde F1 ve `window.game` yok), oyuncu metinlerinden "Faz" dili temizlendi, Meyhane sekmesi gizlendi, ses kaydırıcısı devre dışı.
Çıkarım: oyunda mürettebat hasarı hâlâ yok (M2a/5).

### M1 — ölçümle tamamlandı, kısmen
Düzenek: `npm run perf` (1600x900@1, 22 sabit gemi, 3 tekrar) ve `npm run perf -- --profile=hidpi` (1920x1080@2). Kapı: `-- --check`.
**Düzeltme:** bölüm 1'deki "22 gemi = ~43 FPS" ölçümü temsil edici değildi (derleme takılmaları, dağınık dizilim). Tekrarlanabilir ölçüm:

| Profil / varyant | kare ort. | saf çizim ort. | not |
|---|---|---|---|
| ref (1600x900@1), mevcut | 10,1 ms | 6,2 ms | **bütçe içinde**; kare p95 14,1 ms (144 Hz ekranda 6,9 ms basamaklı) |
| ref, gölge kapalı | 7,1 ms | 2,9 ms | gölge ≈ 3 ms |
| hidpi (1920x1080@2), otomatik (oran ≈1,12) | 19,2 ms | 10,3 ms | **bütçe dışı** (≈52 FPS) |
| hidpi, gölge kapalı | 12,1 ms | 5,1 ms | |
| hidpi, %100 (oran 2) | 45,4 ms | 24,6 ms | |

Bulgular: çizim çağrısı/gemi birleştirme darboğaz **değil**; maliyet pikselle artıyor (çizim ≈ 5,3 + 2,6 × MP ms) ve gölge ek yük. Yapılan: otomatik çözünürlük (~2,6 MP piksel bütçesi), manuel çözünürlük (%100/75/50) ve gölge seçeneği, kalıcı.
Açık kalan: retina/4K + zayıf iGPU'da varsayılan 60 FPS'e ulaşmıyor; bu ekranlarda gölgeyi kapatmak gerekiyor. İstenirse sonraki adım: uyarlanabilir çözünürlük veya DPR≥2'de gölge varsayılanı kapalı. Ölçüm gürültüsü: arka planda başka süreç varken ±%30 oynama görüldü.

### M2a (kısmen) — gemi satın alma, `game.ts` bölme, simülatör, oynanış kaydı
- **Yapıldı:** gemi satın alma (6 gemi, Hat Gemisi ve Amiral Gemisi dahil), ambar kontrolü; `game.ts` → `src/systems/` (savaş, doğma, liman, giriş); `npm run sim` (`docs/economy-sim.md`) ve `npm run bot`.
- **Simülatör sonuçları [doğrulanmamış tahmin]:** yağmacı merkez varsayımda ilk Brigantin ≈ 11 dk (aralık 5–20). Bu sayı **insan oynanışıyla ölçülmedi**. Bot sonucu (cycle 904 sn, Brigantin ≈ 83 dk "bot hızı" senaryosu) kesin bir sınır **değildir**; insan hızının botla simülatör arasında kalacağı da henüz bilinmiyor. Güncel fiyatlarda ticaret neredeyse kârsız (1200 rotadan 3'ü kârlı); fiyatlara **dokunulmadı**, karar insan verisinden sonra.
- **Oynanış kaydı (yeni, varsayılan KAPALI):** Ayarlar → "Oynanış kaydı". Yalnızca yerel `localStorage`, hiçbir yere gönderilmez; açma/kapama, "JSON olarak indir", iki adımlı "Kayıtları sil". Kaydedilenler: **tüm** denemeler (borda, batırma, hedef kaçtı, vazgeçildi, oyuncu öldü), süreler ayrı (arama, takip, savaş, ganimete ulaşma, limana dönüş; duraklama/menü ayrı ve altın/dk'ya girmez), gemi + geliştirmeler + oyun sürümü. Net kazanç yalnızca gerçekleşen altın (ganimet altını + satış geliri − ticaret alışı − onarım − ölümde kaybedilen altın); **elde kalan mallar değerlenmez**, birim olarak ayrı raporlanır; gemi/geliştirme alımları yatırım olarak ayrı. Modül: `src/logic/telemetry.ts`.
- **Nasıl kullanılır:** Ayarlar'dan aç → normal oyna → JSON'u indir. `summary` alanı gemi+geliştirme koşuluna göre gruplar (deneme sonuçları, ortanca süreler, altın/aktif dk). Bu verilerle simülatör varsayımları (`findSec`, `hitRate`, `deathPerRaid`…) kalibre edilir.
- **Test:** 12 birim testi (kapalıyken hiçbir şey yazılmaz/değişmez, süre ve net hesabı, sonuç türleri, koşul ayrımı) + E2E: aynı tohum ve betikle kayıt kapalı/açık koşularda oyun sonucu (konum, altın, can, düşmanlar, rastgele sayı akışı) birebir aynı.
- **Kalan M2a:** HUD hedef takibi, ün + devriye, düşman mürettebatı hasarı, ses.

### Koordinasyon notu
Çalışma sırasında dosyalar dışarıdan değişti (harita 8000, 20 ada, yeni doğma sistemi, `ocean.test.ts`). Geri alınmadı; testlerim değişmezlere bağlı kalacak şekilde tutuldu.
