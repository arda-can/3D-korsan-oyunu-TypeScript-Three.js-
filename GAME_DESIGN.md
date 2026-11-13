# Kara Bayrak — Oyun Tasarım Belgesi

Masaüstü Google Chrome'da oynanan, tepeden açılı kameralı, 3D low-poly korsan oyunu. Mobil desteği yok.
Teknoloji: TypeScript + Vite + Three.js, testler Vitest.

> Bu belgedeki "**Öneri:**" ile başlayan satırlar tasarımın parçası değildir; uygulama sırasında yapılan ek önerilerdir ve ayrı işaretlenmiştir.

---

## 1. Oyunun Özü

Küçük bir korsan şalupasıyla başlarsın. Ticaret gemilerini yağmalar, ganimeti adalarda satar, altınla gemini geliştirir veya daha büyük gemi alırsın. Çok yağmaladıkça donanma peşine düşer. Amaç: en sonda "Hayalet Kalyon"u yenip Korsan Kralı olmak.

Oturum ritmi: 5-10 dakikada bir yağma + limana dönüş döngüsü tamamlanabilmeli.

## 2. Kontroller

| Tuş | İşlev |
|---|---|
| W / S | Yelken aç / kıs (3 kademe: dur, yarım, tam) |
| A / D | Dümen |
| Q | İskele (sol) bordası ateşi |
| E | Sancak (sağ) bordası ateşi |
| 1 / 2 / 3 | Mermi tipi: Gülle / Zincir gülle / Saçma **[Faz 2]** |
| F | Teslim olan gemiye borda (yaklaşınca) |
| M | Büyük harita |
| ESC | Duraklat menüsü |
| Fare tekerleği | Kamera yakınlaştır / uzaklaştır (sınırlı) |

Kamera gemiyi 50-60 derece açıyla yumuşak takip eder.

## 3. Dünya

- Harita yaklaşık 4000x4000 birim, kenarlarda görünmez sınır (sis veya açık deniz akıntısı geri iter).
- Rüzgâr: tüm haritada tek yön, her 2-3 oyun dakikasında yavaşça döner. Rüzgârı arkadan almak hız x1.0, yandan x0.75, karşıdan x0.35.
- Oyun zamanı: 1 oyun günü = 3 gerçek dakika. Gece-gündüz yok (Faz 3'te eklenebilir).

**Öneri:** Rüzgâr çarpanı üç değer arasında açıya göre yumuşak geçişle (enterpolasyon) hesaplansın; ani hız sıçraması olmaz.
**Öneri:** Sınırda ikisi birlikte kullanılsın: kenara yaklaşınca sis yoğunlaşır, akıntı gemiyi merkeze doğru iter.

### Adalar (8 ada, isimler özgün)

1. **Kızıl Liman** (başlangıç, merkez): Tersane, Pazar, Meyhane. Güvenli liman.
2. **Martı Adası**: Pazar (şeker ucuz, baharat pahalı).
3. **Yeşil Atol**: Ucuz onarım, tatlı su; pazar yok.
4. **Fırtına Burnu**: Tersane (gelişmiş seviyeler burada), Pazar.
5. **Altın Kumsal** (uzak): Zengin pazar, ipek ve baharat çok pahalı satılır.
6. **Kraliyet Kalesi**: Donanma üssü. Ün 3 yıldız ve üstündeyken limana girilemez, kale topları ateş eder. Ünün düşükse gemi satın alınabilir.
7. **Kaçakçı Koyu**: Kara pazar (yüksek ünle de girilir), rüşvetle ün düşürme.
8. **Kemik Resifi**: Haritada gizli, 3 hazine haritası parçasıyla açılır; büyük hazine.

Adalar arası mesafe: en yakın iki ada arası ~40 saniye, en uzak ~2,5 dakika yelken.

## 4. Ekonomi

- Para: altın. Mallar: Rom, Şeker, Baharat, İpek, Barut.
- Her adanın her mal için taban fiyatı ve ±%20 günlük dalgalanması var. Bir adada çok satarsan fiyat geçici düşer (oyuncu tek rotayı sömürmesin).
- Ganimet: yağmalanan gemi mal + altın düşürür. Ambar kapasitesi sınırlı; dolunca fazlası alınamaz.
- Ölüm cezası: Gemi batarsa yükün tamamı ve altının %30'u kaybolur; son ziyaret edilen limanda, gemi %50 canla yeniden doğarsın.

**Öneri:** Aynı adada al-sat ile para basılmasın diye satış fiyatı alış fiyatının bir miktar altında olsun (alış-satış makası, örn. satış = alışın %85'i).
**Öneri:** Satış baskısı birim başına küçük bir yüzdeyle birikip bir alt sınıra kadar insin ve oyun günü geçtikçe toparlansın. Dalgalanma, (ada, mal, gün) üçlüsünden deterministik üretilsin; kayıt yüklenince fiyatlar aynı kalır.

## 5. Oyuncu Gemileri

| Gemi | Can | Top (bordası başına) | Hız | Dönüş | Ambar | Mürettebat | Fiyat | Nerede |
|---|---|---|---|---|---|---|---|---|
| Şalupa | 100 | 3 | çok hızlı | çok iyi | 20 | 12 | başlangıç | - |
| Brigantin | 220 | 6 | hızlı | iyi | 45 | 30 | 2.500 | Kızıl Liman |
| Fırkateyn | 450 | 11 | orta | orta | 80 | 60 | 9.000 | Fırtına Burnu |
| Kalyon | 800 | 16 | yavaş | kötü | 150 | 100 | 25.000 | Kraliyet Kalesi (düşük ünle) |

Yeni gemi alınca eski gemi değerinin %50'si iade edilir; geliştirmeler yeni gemiye taşınmaz.

**Öneri:** "çok hızlı / hızlı / orta / yavaş" ve dönüş nitelikleri `src/data/` içinde sayısal değerlere çevrilsin (birim/sn ve derece/sn); denge ayarı tek yerden yapılır.

## 6. Tersane Geliştirmeleri

Her gemi için 6 geliştirme, her biri 5 seviye. Fiyat = taban x 1.6^seviye.

| Geliştirme | Etki (seviye başına) | Taban fiyat |
|---|---|---|
| Gövde | +%15 can | 300 |
| Toplar | +%12 hasar | 350 |
| Yelken | +%6 hız | 300 |
| Dümen | +%8 dönüş | 200 |
| Ambar | +%15 kapasite | 250 |
| Top Ekibi | -%8 yeniden dolma süresi | 300 |

- Kızıl Liman en fazla seviye 3'e kadar yapar; 4-5 sadece Fırtına Burnu'nda.
- Onarım: eksik can başına 2 altın (Yeşil Atol'da 1 altın).

**Öneri:** Fiyat formülündeki "seviye", mevcut seviye olarak yorumlansın (0→1 geçişi taban fiyat, 4→5 geçişi taban x 1.6^4).

## 7. Savaş

- Toplar sadece bordadan, geminin yanlarından ~70 derecelik yay içinde atılır.
- Menzil ~250 birim, mermi yerçekimiyle hafif yay çizer, hedef hareketliyse önden nişan almak gerekir (otomatik nişan yok).
- Yeniden dolma: 4 saniye (Top Ekibi ile azalır). Arayüzde iki borda için ayrı dolma göstergesi.
- Mermi tipleri **[Faz 2]**:
  - Gülle: gövdeye tam hasar.
  - Zincir gülle: gövdeye az hasar, hedefin hızını 10 saniyeliğine %40 düşürür, menzil kısa.
  - Saçma: gövdeye çok az hasar, mürettebat öldürür, menzil çok kısa.
- Teslim: Düşman canı %20'nin altına inerse veya mürettebatı %25'in altına düşerse beyaz bayrak çeker ve durur. Yanına gelip F'ye basınca ganimetin tamamı alınır.
- Batırırsan ganimetin yarısı denizde yüzen sandıklara dönüşür; 30 saniye içinde üstünden geçip toplayabilirsin.
- Efektler: isabette tahta parçacıkları ve duman, ıskada su sıçraması, batışta gemi yavaşça yan yatıp batar.

**Öneri:** Borda ateşinde gülleler 70 derecelik yay içinde hafif yelpaze şeklinde ve küçük rastgele sapmayla çıksın; top sayısı arttıkça salvo daha geniş alanı kaplar.
**Öneri:** Borda menzilindeyken teslim olan geminin üstünde "F" ipucu görünsün.

## 8. Düşmanlar

Davranışlar basit durum makinesiyle: Dolaş → Fark Et → Kaç / Saldır → Teslim / Bat.

| Düşman | Özellik | Faz |
|---|---|---|
| Ticaret Şalupası | Zayıf, hızlı, kaçar; az ama değerli ganimet | 1 |
| Ticaret Kalyonu | Yavaş, büyük ambar, zengin; tek başına veya konvoyda | 2 (konvoy Faz 2) |
| Donanma Devriyesi | Brigantin sınıfı, ün 1+ iken saldırır | 1 |
| Donanma Fırkateyni | Ün 3+ iken seni aktif olarak avlar | 2 |
| Rakip Korsan | Herkese saldırır, ganimeti iyi, ün verir | 3 |
| Hayalet Kalyon | Son boss, Kemik Resifi yakınında, özel saldırıları var | 3 |

Doğma: haritada aynı anda 6-10 düşman, ticaret rotalarında (adalar arası) daha sık. Oyuncu ilerledikçe zorluk yavaşça artar.

Faz 1 notu: Ün sistemi olmadığı için Donanma Devriyesi yalnızca oyuncu ona saldırırsa karşılık verir.

**Öneri:** Düşmanlar oyuncunun görüş alanı dışında doğsun ve çok uzaklaşanlar sessizce kaldırılıp yenisi doğsun; dünya hep dolu hisseder.

## 9. Ün (Aranma) Sistemi [Faz 2]

- 0-5 yıldız. Ticaret gemisi yağmalamak +0,5, donanma gemisi batırmak +1.
- Kimseye saldırmazsan oyun günü başına -0,5 düşer.
- Kaçakçı Koyu'nda rüşvetle düşürülür (yıldız başına 500 altın x yıldız sayısı).
- Etkileri: 1+ devriyeler saldırır, 3+ Kraliyet Kalesi kapanır ve fırkateynler avlanır, 5 iki fırkateyn birlikte gelir.

## 10. Mürettebat [Faz 2]

- Meyhanede kiralanır (kişi başı 20 altın). Günlük maaş: kişi başı 2 altın, limana girince ödenir.
- Mürettebat sayısı yeniden dolma hızını etkiler (kapasitenin %50'si altında dolma yavaşlar).
- Moral 0-100: yağma ve maaş artırır, maaş ödenemezse düşer.
- Moral 20 altında hız ve dolma %20 kötüleşir, 0 olursa isyan: altının yarısını alıp gemiden inerler.

## 11. Görevler ve Keşif [Faz 3]

- Meyhane söylentileri: haritada süreli işaret ("Martı Adası açıklarında altın yüklü kalyon, 2 gün").
- Hazine haritası parçaları: zengin gemilerden nadiren düşer; 3 parça Kemik Resifi'ni açar.
- Fırtınalar: haritada gezen fırtına bölgeleri, içinde hız düşer ve gövde yavaş hasar alır, ama ticaret gemileri de oraya sığınır.

## 12. Arayüz

- **HUD:** altın, can çubuğu, ambar doluluğu, rüzgâr yönü pusulası, iki borda dolma göstergesi, ün yıldızları [Faz 2], mini harita (sağ üst, adalar ve yakın düşmanlar).
- **Büyük harita (M):** keşfedilen adalar ve isimleri.
- **Liman menüsü:** adaya yanaşıp hızı düşükken otomatik açılır; sekmeler: Tersane, Pazar, Meyhane (adaya göre), Onarım. Oyun liman menüsündeyken durur.
- **Bildirimler:** ekranın üstünde kısa yazılar ("Ticaret şalupası teslim oldu!", "+120 altın").
- **Ana menü:** Yeni Oyun, Devam Et, Ayarlar (ses seviyesi yeri, kamera hassasiyeti).

**Öneri:** Liman menüsü kapatıldıktan sonra, gemi liman bölgesinden çıkana kadar yeniden otomatik açılmasın (menü döngüsüne takılmayı önler).
**Öneri:** HUD'da yelken kademesi ve gün sayacı da gösterilsin.

## 13. Görsel

- Low-poly, renkli, hafif çizgi film havası.
- Gemiler ve adalar kodla basit geometrilerden: gövde, direkler, yelkenler (rüzgâra göre hafif şişer), bayrak.
- Oyuncu kara bayraklı, ticaret beyaz-sarı, donanma mavi.
- Okyanus: dalga shader'ı, derinliğe göre renk, adaların etrafında açık turkuaz sığlık. Gemiler dalgayla yalpalar.
- Yönlü güneş ışığı ve gölgeler, hafif sis ile uzak ufuk.
- Hedef: orta seviye bir bilgisayarda 60 FPS.
- Ses yok [Faz 3'te ses ve müzik].

## 14. Mimari

- `src/logic/`: Three.js'ten tamamen bağımsız saf oyun mantığı (hasar, ganimet, ekonomi, fiyatlar, rüzgâr, geliştirme fiyatları, teslim kuralı, ölüm cezası, ün). Hepsi Vitest ile test edilir.
- `src/data/`: Gemiler, adalar, mallar, geliştirmeler, düşman tipleri tek yerde, düzenlenebilir sabit dosyalarda. Denge ayarı sadece buradan yapılabilmeli.
- `src/world/`, `src/entities/`, `src/ai/`, `src/ui/`, `src/render/`: görsel ve sahne katmanları.
- Sabit zaman adımlı oyun döngüsü (fizik 60 Hz), render ayrı.
- Kayıt: localStorage, sürüm numaralı (ileride kayıt formatı değişirse eski kayıt bozulmasın).
- Hata ayıklama modu: F1 ile aç; FPS, oyuncu konumu, +1000 altın, ölümsüzlük, düşman doğur.

**Öneri:** Kayıt, limana girişte ve liman menüsünden çıkışta otomatik alınsın; eski sürüm kayıtlar için sürüm→sürüm göç (migration) zinciri bulunsun.
**Öneri:** Rastgelelik (ganimet, fiyat, doğma) tohumlanabilir bir RNG üzerinden geçsin; mantık testleri deterministik olur.

---

## Fazlar

### Faz 1
- Proje kurulumu, GAME_DESIGN.md, mimari klasörler.
- Gemi hareketi, rüzgâr sistemi, takip kamerası, okyanus shader'ı, ışık ve gölge.
- Haritada 4 ada: Kızıl Liman, Martı Adası, Yeşil Atol, Fırtına Burnu (diğer 4'ünün verisi data dosyasında durur, sahnede olmaz).
- Sadece Gülle; borda ateşi, menzil, dolma, isabet ve ıska efektleri, batma animasyonu.
- 2 düşman: Ticaret Şalupası ve Donanma Devriyesi (devriye şimdilik oyuncu saldırırsa karşılık verir, ün sistemi yok).
- Teslim ve F ile borda, batırınca yüzen sandıklar.
- Pazar (5 mal, fiyat dalgalanması dahil), Tersane (6 geliştirme, Fırtına Burnu'nda seviye 4-5), Onarım. Meyhane ve gemi satın alma Faz 2.
- Ölüm cezası ve yeniden doğma.
- HUD, mini harita, büyük harita, liman menüsü, bildirimler, ana menü, duraklat menüsü.
- Kayıt/yükleme, F1 hata ayıklama modu.
- `src/logic` için kapsamlı testler.

### Faz 2
Mermi tipleri, ün sistemi, mürettebat ve meyhane, konvoylar, donanma fırkateyni, 8 adanın tamamı, gemi satın alma, Kraliyet Kalesi ve Kaçakçı Koyu.

### Faz 3
Söylentiler, hazine haritası ve Kemik Resifi, fırtınalar, rakip korsanlar, Hayalet Kalyon, ses ve müzik, gece-gündüz, daha detaylı modeller.

---

## Tasarım Değişiklikleri (Faz 1 sonrası, oyuncu geri bildirimiyle)

Yukarıdaki tasarım metni değiştirilmedi; aşağıdakiler onun yerine geçer.

- **Kamera (bölüm 2):** Kamera artık gemiyi *kıç tarafından, dümenci gibi* izler ve geminin yönüyle birlikte döner (A/D ile döndükçe ekran da döner). Q = ekranın solu (iskele), E = ekranın sağı (sancak). Fare tekerleği yakınlaştırma sürer; savaşta yakındaki düşman ekranın yanında kalacaksa kamera otomatik geri çekilir (savaş kadrajı).
- **Harita (bölüm 3):** **8000x8000**, Faz 1 sahnesinde **17 ada** vardır. Merkezdeki 13 ada yerini korur; dış sularda Kuzey Feneri, İnci Lagünü, Rom İskelesi ve Kızıl Kayalıklar bulunur. Kraliyet Kalesi, Kaçakçı Koyu ve Kemik Resifi ünle ilgili mekanikler gelene kadar sahnede yoktur. Altın Kumsal Faz 1'e alındı (yalnızca pazar).
- **Hız (bölüm 5):** Gemiler ~%40 hızlandı (şalupa 30 → 42, brigantin 36, fırkateyn 31, kalyon 24 birim/sn). Düşman hızları, menzil ve güllelerin hızı (130 → 150) buna göre ayarlandı. Adalar arası yelken süreleri bu yüzden yaklaşık aynı kaldı.
- **Düşmanlar (bölüm 8):** Haritada aynı anda **32-44** gemi; oyuncunun 1800 birim çevresinde 8 hareketli gemi hedeflenir. Başlangıçta yakın rotalar da doldurulur. Seyir sırasında yeni trafik 1500-1800 birim uzakta doğar; toplam sınır doluysa yalnızca 2800 birimden uzakta kalan, hasarsız ve savaşa girmemiş dolaşan gemiler yeniden dağıtılır. Ticaret Kalyonu (tek başına, konvoysuz) Faz 1'e alındı; kaçarken bordası denk gelirse karşılık verir.
- **Arayüz (bölüm 12):** Hasar almış veya teslim olmuş düşmanların üstünde can çubuğu ve hasar sayıları gösterilir. Mini harita oyuncunun çevresini, ekranla aynı yönde gösterir; pusula ekranla birlikte döner.
- **Görsel (bölüm 13):** Adalar yükseklik haritalı düzensiz arazi ile (plaj, çim, kaya), yerleşim yerleri, iskeleler ve tekneler içerir. Gemiler kavisli gövde, kıç kasarası, direk/halat takımı, flok ve kıç yelkeni ile yeniden modellendi; yelkenler dokulu (oyuncuda kuru kafa).

**Öneri:** Adalara akın (yağma) bu kapsamda *yok*; büyük bir özellik olarak ayrıca tasarlanacak.

## Öneri: Eklenebilecek Fikirler (araştırma notları)

Bunlar tasarımın parçası değildir; öncelik sırasına göre öneridir.

**Savaş ve toplar**
1. **Top yükseltme açısı:** Shift ile uzak/yakın menzil ayarı (şimdi menzil sabit); düşen mermi noktası önizlemesi. Nişan ustalığı oyuna derinlik katar.
2. **Hasar görselleştirme:** Gövdede delikler, yırtılan yelken, yangın ve duman; batan geminin enkazı. Can çubuğuna ek olarak gemi "ne durumda" olduğunu gösterir.
3. **Mermi çeşitleri (zaten Faz 2):** Zincir gülle direk/yelken kırsın (yelken kademesi düşsün), kızgın gülle yangın çıkarsın.
4. **Borda çatışması hissi:** İsabette kısa kamera sarsıntısı ve ağır çekim; salvo sırasında top başına bireysel namlu alevi.

**Dünya ve keşif**
5. **Hava:** Fırtına bölgeleri (Faz 3), yağmur, dalga yüksekliğinin rüzgâra bağlanması, gece-gündüz.
6. **Savaş sisi:** Haritanın keşfedilmemiş bölgeleri karanlık; adalara ilk yaklaşınca açılır.
7. **Olaylar:** Deniz canavarı, hayalet gemi görüntüsü, şamandıra/enkaz üstünde hazine, sürüklenen sandıklar.
8. **Görevler:** Kargo teslimi, ödül avcılığı (belli bir gemiyi bul ve batır), meyhane söylentileri (Faz 3).

**Ekonomi ve ilerleme**
9. **Ticaret rotası göstergesi:** Pazarda "buradan şuraya taşırsan kâr" ipucu; liman fiyat geçmişi.
10. **Gemi özelleştirme (kozmetik):** Yelken deseni, bayrak, gövde boyası; Tersane'de ücretli.
11. **İstatistik ve kaptan günlüğü:** Yağma, batırma, kazanılan altın; başarımlar.

**Teknik**
12. **Ses ve müzik (Faz 3):** Dalga, top, martı, liman müziği.
13. **Performans:** Ağaç/palmiyelerin örneklemeyle (instancing) çizilmesi, uzak adalar için düşük detay.
