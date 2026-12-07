# İncili Gastronomi Rehberi 2027 Haritası

İncili Gastronomi Rehberi 2027'deki 553 restoranı tek bir haritada gösteren statik bir site.

**Site:** https://ahmetkorkmaz3.github.io/incili-gastronomi-rehberi-harita/

Bu proje, [michelin-turkiye-harita](https://github.com/ahmetkorkmaz3/michelin-turkiye-harita) projesinin kopyasıdır. Kod aynı yapıyı kullanır. Veri, rehberin PDF dosyasından gelir.

## Özellikler

- **Bordo çerçeveli harita.** Çerçevenin rengi kitabın kapağından gelir.
- **İnci pinleri.** Her pin, restoranın inci sayısını gösterir. 5 incili pinler hiç gruplanmaz. Diğer pinler uzak zoomda gruplanır.
- **İnci filtresi.** "Tümü" ile 5, 4, 3, 2 ve 1 inci düğmeleri var. Adres çubuğunda `?kategori=p5,p4` olarak görünür.
- **Gittiklerim listesi.** Başlıktaki "Gittiklerim" düğmesi haritanın yerine bir kontrol listesi açar. Restoranlar bölgeye göre, büyük bölgelerde semte göre gruplanır. Her grup "3 / 56" gibi kaç restorana gittiğini gösterir. Satıra tek dokunuş restoranı işaretler. Arama, eşleşen her grubu açar. Kod `src/checklist.ts` dosyasındadır.
- **Liste ve arama.** Arama kutusu ad, bölge, semt, mutfak ve inci içinde arar. Türkçe harfler olmadan da bulur.
- **Detay penceresi.** Adres, rezervasyon telefonu, saatler, fiyat aralığı ve Google Haritalar bağlantısı. Konum yalnızca semt düzeyindeyse pencere bunu söyler.
- **Restoran görselleri.** Detay penceresi açılınca site Google Maps'ten restoranın görsellerini ister. Ayrıntılar aşağıda.
- **Konuma göre açılış.** Site konum izni ister. İzin verilirse harita en yakın restoranları gösterir.
- **Gittim işareti.** İşaretler tarayıcıda (`localStorage`) saklanır ve sunucuya gitmez. Haritada yeşil bir tik olarak görünür. Liste panelindeki "İşaretliler" sekmesi yalnızca işaretli restoranları gösterir.
- **Paylaşım görseli.** "Haritanı paylaş" düğmesi X (1200×675) ve Instagram hikâyesi (1080×1920) için bir görsel çizer. Görselde gittiğin restoranların haritası ve inci sayıları vardır.
- **Haritanın bağlantısı.** Paylaşım penceresinde kişisel bir bağlantı var: `?harita=…`. Bağlantıyı açan kişi o haritayı görür ve işaretleri kendi haritasına ekleyebilir. Bağlantı aynı zamanda bir yedektir.
- **Adres çubuğu.** Seçili inciler (`?kategori=p5,p4`) ve açık restoran (`?restoran=12`) adreste görünür. Geri tuşu açık restoranı kapatır.

Bu site ticari değildir ve rehberin resmî sitesi değildir. Veri İncili Gastronomi Rehberi'ne aittir. Site ve repo, rehberdeki açıklama metinlerini içermez. Ayrıştırıcı bu metinleri yalnızca restoran adlarının yazımı için okur ve kaydetmez.

## Yerel çalıştırma

```bash
npm install
npm run dev
```

Site `http://localhost:5174/incili-gastronomi-rehberi-harita/` adresinde açılır.

| Komut | Ne yapar |
|-------|----------|
| `npm test` | Birim testlerini çalıştırır (Vitest). |
| `npm run build` | Tipleri kontrol eder ve `dist/` klasörünü üretir. |
| `npm run parse -- <pdf>` | PDF dosyasını okur ve `data/parsed.json` dosyasını yazar. |
| `npm run geocode` | Adresleri koordinata çevirir ve `data/geocode.json` dosyasını yazar. |
| `npm run data` | Verileri `public/data/restaurants.json` dosyasına birleştirir. |

## Veriyi güncelleme

1. Poppler kurun: `brew install poppler`. Betik `pdftotext` komutunu kullanır.
2. PDF dosyasını okuyun: `npm run parse -- ~/Downloads/igr.pdf`
3. Adresleri koordinata çevirin. İki yol var:
   - **Google (önerilen):** `.env` dosyasına `GOOGLE_MAPS_KEY` yazın, sonra `npm run geocode:google` çalıştırın. Yaklaşık 2 dakika sürer.
   - **Nominatim (anahtarsız):** `npm run geocode`. Yaklaşık 2–3 saat sürer ve daha az kesindir.
4. Verileri birleştirin: `npm run data`
5. Yanlış veya yaklaşık konumları `data/overrides.json` dosyasında düzeltin. Sonra 4. adımı yeniden yapın.

### PDF nasıl okunur

Kitabın sonundaki **Dizin** her restoranın adını, türünü, inci sayısını ve sayfasını verir. Betik önce Dizin'i okur. Sonra her adı kendi sayfasında bulur ve altındaki bloğu okur: mutfak, telefon, saatler, fiyat ve adres. Kod `scripts/lib/pdf.mjs` dosyasındadır.

Kitabın "İlkeler" sayfası 556 restoran der. Dizin'de 553 restoran var. Kitaptaki her restoran bloğu Dizin ile eşleşir.

### Konumlar

API yalnızca veriyi üretirken çalışır. Sonuçlar `data/geocode.json` dosyasına kaydedilir. Site yalnızca `public/data/restaurants.json` dosyasını okur ve Google'a istek göndermez. Google anahtarı sitenin koduna girmez.

`scripts/geocode-google.mjs`, Google Places Text Search ile restoranın adını ve adresini arar. Google'ın yer kimliğini (`placeId`) de kaydeder. Detay penceresindeki Google Haritalar bağlantısı bu kimlikle restoranın kendi sayfasını açar. Google bir restoranı doğru ilde bulamazsa, o restoran Nominatim sonucunu korur.

`scripts/geocode.mjs`, Nominatim (OpenStreetMap) ile her restoran için şu sırayla arar. Google sonuçları da aynı `precision` değerlerini kullanır:

| `precision` | Anlamı |
|-------------|--------|
| `poi` | Restoran OpenStreetMap'te kayıtlı. |
| `address` | Sokak ve kapı numarası bulundu. |
| `street` | Yalnızca sokak bulundu. |
| `district` | Yalnızca mahalle veya semt bulundu. Bu konumları elle düzeltin. |
| `manual` | `data/overrides.json` içinde elle girildi. |

Nominatim saniyede bir isteğe izin verir. Betik sonucu her restorandan sonra kaydeder. Durdurup yeniden başlatabilirsiniz.

- `npm run geocode -- --retry` bulunamayanları yeniden dener.
- `npm run geocode -- --redo district` semt düzeyindekileri yeniden dener.

Elle düzeltme örneği (`data/overrides.json`):

```json
{
  "aheste-istanbul": { "lat": 41.0313, "lng": 28.9752 },
  "atilla-heilbronn-fine-dining-izmir": { "name": "Atilla Heilbronn: Fine Dining" }
}
```

Anahtar, restoranın adından ve bölgesinden yapılan kısa addır. `data/geocode.json` dosyasında bulun.

### Restoran numaraları

`data/ids.json` her restorana bir numara verir. Numaralar bağlantılara (`?restoran=12`) ve "Gittim" işaretlerine girer. Yeni bir yılda bu dosyayı silmeyin: eski restoranlar numarasını korur, yenileri sonraki numarayı alır.

## Restoran görselleri

Görseller Google Maps'ten gelir. Google'ın kuralları görselleri ve görsel adlarını saklamaya izin vermez. Bu yüzden site görselleri canlı ister:

- Yalnızca detay penceresi istek gönderir. Pinler ve liste istek göndermez.
- Bir ziyarette aynı restoran ikinci kez açılınca site yeni istek göndermez.
- Site en fazla 5 görsel gösterir. Çerçeve yatay olduğu için önce yatay görseller gelir. Her grupta önce restoranın kendi yüklediği görseller gelir. 800 pikselden dar görseller elenir. Kod `src/photos.ts` dosyasındadır.
- Her görselin altında fotoğrafçının adı ve "Google Maps" yazar. Google bu atfı ister.

Anahtar ayarı:

1. Google Cloud konsolunda yeni bir API anahtarı oluşturun.
2. **Application restrictions** alanını **Websites** yapın. `https://ahmetkorkmaz3.github.io/*` ve `http://localhost:5174/*` adreslerini ekleyin.
3. **API restrictions** alanında yalnızca **Places API (New)** seçin.
4. Yerel çalışma için anahtarı `.env` dosyasında `VITE_GOOGLE_MAPS_BROWSER_KEY` satırına yazın.
5. Yayın için anahtarı `GOOGLE_BROWSER_KEY` adıyla bir repository secret olarak ekleyin: `gh secret set GOOGLE_BROWSER_KEY`.

Bu anahtar sitenin JavaScript dosyasına girer ve herkes görebilir. Bu yüzden adres kısıtlaması şarttır. Koordinatlar için kullanılan `GOOGLE_MAPS_KEY` anahtarını buraya yazmayın.

## GitHub Pages ile yayınlama

1. Repoyu GitHub'a gönderin. Repo adı `incili-gastronomi-rehberi-harita` olmalı. Başka bir ad kullanırsanız `vite.config.ts` içindeki `base` değerini değiştirin.
2. GitHub'da **Settings → Pages → Source** alanını **GitHub Actions** yapın.
3. İsterseniz CARTO anahtarını `CARTO_KEY` adıyla bir repository secret olarak ekleyin. Anahtar yoksa harita Esri açık gri zeminini kullanır.
4. `main` dalına her gönderimde `.github/workflows/deploy.yml` testleri çalıştırır, siteyi derler ve yayınlar.

## Bağlantı önizleme görseli

1. Geliştirme sunucusunu başlatın: `npm run dev`
2. Başka bir terminalde görseli çizin: `npm run og`

## Yapı

- Vite + TypeScript, çatı yok. Testler: Vitest ve jsdom.
- Harita: Leaflet ve leaflet.markercluster.

| Dosya | Ne yapar |
|-------|----------|
| `scripts/parse-pdf.mjs` | PDF dosyasını okur. |
| `scripts/geocode-google.mjs` | Adresleri Google Places ile koordinata çevirir. |
| `scripts/geocode.mjs` | Adresleri Nominatim ile koordinata çevirir. |
| `scripts/merge.mjs` | Site verisini üretir. |
| `src/categories.ts` | İnci kategorileri, renkleri ve anlamları. |
| `src/pins.ts` | İnci pinleri ve inci sırası. |
| `src/modal.ts` | Detay penceresi. |
| `src/checklist.ts` | Gittiklerim kontrol listesi. |
| `src/share.ts` | Paylaşım görseli ve paylaşım penceresi. |

## Ölçüm (Cloudflare Web Analytics)

Yayındaki site Cloudflare Web Analytics betiğini yükler. Yerel geliştirmede (`npm run dev`) betik yüklenmez. Kod `src/analytics.ts` dosyasındadır ve Michelin haritasındaki kodla aynıdır.

- İki site de aynı alan adında yayınlanır: `ahmetkorkmaz3.github.io`. Cloudflare siteleri alan adına göre ayırır. Bu yüzden iki site aynı anahtarı kullanır.
- Panel: dash.cloudflare.com → **Analytics & Logs → Web Analytics** → `ahmetkorkmaz3.github.io`. Bu sitenin ziyaretlerini görmek için yolu `/incili-gastronomi-rehberi-harita/` ile filtreleyin.
- Betik çerez kullanmaz. Bu yüzden site çerez onayı istemez.
- Betik, adresin sayfa yenilenmeden değişmesini (`?restoran=…`, `?kategori=…`) de sayfa görüntülemesi olarak sayar.

## Türkiye haritası

Harita Türkiye şeklini `public/data/turkey.json` dosyasından çizer. Kaynak: [geoBoundaries](https://www.geoboundaries.org/) `gbOpen/TUR/ADM1`. Veri: OpenStreetMap, lisans CC BY-SA 2.0.
