# Ekonomi simülasyonu (otomatik üretilir: `npm run sim`)

Tohum sayısı: 12 (her hücre ortanca [p10–p90], dakika). Üst süre: 600 dk. Fiyat/denge değerleri **değiştirilmedi**; bu rapor mevcut `src/data` tablolarını ölçer.

> **DOĞRULANMAMIŞ TAHMİN.** Bu rapordaki süreler (ör. yağmacı için "merkez" Brigantin ≈ 11 dk) simülatörün **varsayımlarına** bağlıdır; insan oynanışıyla ölçülmedi. Bot sonucu (bölüm 5) kesin bir alt ya da üst sınır DEĞİLDİR: insan hızının botla simülatör arasında kalacağı da henüz bilinmiyor. İnsan verisi için oyundaki **Oynanış kaydı** (Ayarlar, varsayılan kapalı) kullanılacak; fiyat/denge kararı bu ölçümden sonra.

## Ne modelleniyor, ne ölçülmedi

Gerçek mantık modülleri kullanıldı: pazar fiyatları (günlük dalgalanma, satış baskısı, %15 makas), ganimet tabloları, tersane (gemi alımı, %50 iade, geliştirmelerin silinmesi, ambar kontrolü), onarım ve ölüm cezası. **Ölçülmemiş** olan savaş/ölüm/arama süreleri varsayımdır ve üç pakette aralık olarak verilir:

| Varsayım | kötümser | merkez | iyimser |
|---|---|---|---|
| Yağma hedefini bulma (sn) | 120 | 60 | 25 |
| Salvo isabet oranı | 0.35 | 0.55 | 0.8 |
| Düşman isabet oranı | 0.6 | 0.4 | 0.25 |
| Yağma başı ölüm olasılığı (silahlı hedef) | 0.06 | 0.02 | 0.005 |
| Savaş dışı hasar (azami canın oranı) | 0.15 | 0.08 | 0.03 |
| Ortalama rüzgâr çarpanı | 0.7 | 0.8 | 0.88 |
| Liman işlemi (sn) | 20 | 12 | 8 |
| Yeniden doğma + dönüş (sn) | 70 | 45 | 30 |

Sınırlamalar: ticaret tek mal/tek yön planlanır (en iyi altın/sn); yağmacı yalnızca ticaret gemilerini (şalupa, kalyon) avlar, donanmayı değil; ölüm olasılığı gemi büyüdükçe azalır (tahmin); geliştirme alımı Kızıl Liman'da varsayılır.

## 1. İlk Brigantin'e kadar süre (dk) — politika: sırayla

| Strateji | kötümser | merkez | iyimser |
|---|---|---|---|
| Tüccar | 40 [40–40] | 28 [28–28] | 28 [28–28] |
| Yağmacı | 20 [15–26] | 11 [8–12] | 5 [4–6] |
| Karma | 22 [19–27] | 12 [10–17] | 7 [4–10] |

⚠ Yağmacı "merkez" (11 [8–12] dk) **doğrulanmamış tahmindir**; gerçek insan süresi bu tablonun neresine düşeceği ölçülmedi.

## 2. Her gemiye ulaşma süresi (dk), merkez varsayım, politika: sırayla

| Strateji | Brigantin | Fırkateyn | Kalyon | Hat Gemisi | Amiral Gemisi |
|---|---|---|---|---|---|
| Tüccar | 28 [28–28] | >600 (0/12) | >600 (0/12) | >600 (0/12) | >600 (0/12) |
| Yağmacı | 11 [8–12] | 31 [27–36] | 69 [62–70] | 156 [135–170] | 361 [330–411] |
| Karma | 12 [10–17] | 49 [41–65] | >600 (0/12) | >600 (0/12) | >600 (0/12) |

Aralık (ortanca): Amiral Gemisi'ne ulaşma, kötümser ↔ iyimser

| Strateji | kötümser | iyimser |
|---|---|---|
| Tüccar | >600 (0/12) | >600 (0/12) |
| Yağmacı | >600 (0/12) | 187 [173–194] |
| Karma | >600 (0/12) | >600 (0/12) |

## 3. Net kazanç hızı (altın/dk), tüm süre boyunca

Net kazanç = yağma altını + satış gelirleri − ticaret alış maliyeti. Onarım, geliştirme, gemi ve ölüm kaybı ayrı sütunlar (merkez, toplam).

| Strateji | kötümser | merkez | iyimser | onarım (merkez) | ölüm kaybı (merkez) | ölüm sayısı (merkez) |
|---|---|---|---|---|---|---|
| Tüccar | 12.7 | 13.5 | 16.5 | 0 | 0 | 0.0 |
| Yağmacı | 253.6 | 606.6 | 1097.8 | 23938 | 0 | 0.0 |
| Karma | 31.7 | 32.6 | 46.8 | 850 | 0 | 0.0 |

Gemi basamağı başına net kazanç (altın/dk), merkez, politika: sırayla (basamakta ≥1 dk geçirilenler):

| Strateji | Şalupa | Brigantin | Fırkateyn | Kalyon | Hat Gemisi | Amiral Gemisi |
|---|---|---|---|---|---|---|
| Tüccar | 87 | 10 | — | — | — | — |
| Yağmacı | 288 | 482 | 614 | 616 | 626 | — |
| Karma | 221 | 271 | 14 | — | — | — |

## 4. Gemi politikaları: sırayla mı, atlayarak mı? (Amiral/son gemiye ulaşma, dk)

Merkez varsayım. "Hedef gemi" politikanın son gemisidir (atlayarak politikalarda bazı gemiler hiç alınmaz).

| Strateji | Politika | Brigantin | Fırkateyn | Kalyon | Hat Gemisi | Amiral Gemisi |
|---|---|---|---|---|---|---|
| Yağmacı | sırayla (hepsi) | 11 [8–12] | 31 [27–36] | 69 [62–70] | 156 [135–170] | 361 [330–411] |
| Yağmacı | sırayla + ucuz geliştirme | 11 [8–15] | 39 [31–41] | 102 [84–107] | 244 [226–269] | 597 [543–>600] |
| Yağmacı | atlayarak (Brigantin, Kalyon, Amiral) | 11 [8–12] | atlanır | 63 [56–67] | atlanır | 279 [267–338] |
| Yağmacı | atlayarak (Fırkateyn, Hat Gemisi) | atlanır | 37 [35–40] | atlanır | 139 [125–149] | atlanır |
| Karma | sırayla (hepsi) | 12 [10–17] | 49 [41–65] | >600 (0/12) | >600 (0/12) | >600 (0/12) |
| Karma | sırayla + ucuz geliştirme | 15 [12–21] | 74 [56–127] | >600 (0/12) | >600 (0/12) | >600 (0/12) |
| Karma | atlayarak (Brigantin, Kalyon, Amiral) | 12 [10–17] | atlanır | 151 [130–197] | atlanır | >600 (0/12) |
| Karma | atlayarak (Fırkateyn, Hat Gemisi) | atlanır | 53 [43–61] | atlanır | >600 (0/12) | atlanır |

Gemi harcamaları: tüm gemileri sırayla almanın iadeler sonrası toplam bedeli 188.250 altın (geliştirme ve onarım hariç); tek seferlik bir bakiye değil, zamana yayılan gider.

## 5. Gerçek oynanışla kontrol (tarayıcı botu, şalupa)

`npm run bot`: gerçek oyunda, gerçek doğma sistemiyle, 3 tohum × 25 dk, yağmacı bot (ticaret gemilerini kovalar, bordadan ateş eder, teslim olanı borda eder). Bot basit bir betiktir (ör. kaçan hedefi 300 sn sonra bırakır). Sonucu insan için **kesin bir sınır oluşturmaz**: insanın botla simülatör arasında kalacağı varsayımı henüz doğrulanmadı. Bot yalnızca simülatörün varsayımlarını gerçek oyunla karşılaştırmak içindir.

| Ölçüt | Bot (gerçek oyun) | Sim kötümser | Sim merkez | Sim iyimser |
|---|---|---|---|---|
| Yağma denemesi | 14 (5 borda, 7 vazgeçilen, 2 batırılan) | | | |
| Başarılı yağma başına döngü süresi (sn) | 904 | 152 | 84 | 56 |
| Bulma süresi, başarılı (sn, ortanca) | 4 | 120 | 60 | 25 |
| Savaş süresi, başarılı (sn, ortanca) | 182 | 26 | 18 | 25 |
| Yağma başına ganimet değeri (altın) | 583 | 507 | 507 | 1226 |
| Değer/dk (onarım öncesi) | 39 | 200 | 362 | 1322 |
| Ölüm / 100 dk | 1.3 | | | |

**Duyarlılık (bir ölçüm değil, "bot kadar yavaş olsaydı" senaryosu): bot hızında yağmacı** (findSec = 700, diğerleri kötümser), ortanca [p10–p90] dk:

| Brigantin | Fırkateyn | Kalyon | Hat Gemisi | Amiral Gemisi |
|---|---|---|---|---|
| 83 [58–92] | 341 [280–410] | >600 (1/12) | >600 (0/12) | >600 (0/12) |

Yorum: ganimet değeri tahminle uyumlu mu, süreler hangi paketin aralığında — rakamlara bakarak okunur; botun vazgeçtiği denemeler "kaçan hedef" sorununu gösterir (düşman şalupa oyuncudan yavaş ama kovalama zaman alır). Sim'in `findSec` değeri bu kovalamayı da kapsar.

