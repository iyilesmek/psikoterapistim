# Marife Kütüphanesi

Marife uygulamasının **Arapça** ve **Osmanlıca** sözlük veritabanlarındaki maddeleri; özgün sıraları, harekeli/Latin yazımları, güçlü ve yardımcı anlamları, çoğul/mastar notları ve örnek cümleleriyle tarayıcıda okunabilen, aranabilen statik bir kütüphaneye dönüştüren site.

Canlı site (GitHub Pages etkinleştirildiğinde): <https://iyilesmek.github.io/psikoterapistim/>

## İçerik

| Kitap | Madde | Harf başlığı | Örnek cümle | Ayrıntı |
| --- | ---: | ---: | ---: | --- |
| **Arapça Sözlük** (Arapça – Türkçe) | 173.592 | 29 | 5.583 | 42.928 güçlü anlam, 154.999 yardımcı anlam, 16.656 çoğul/mastar notu; harekeli ve sade yazım |
| **Osmanlıca Risale-i Nur Sözlüğü** (Osmanlıca – Türkçe) | 99.905 | 30 | — | 12.473 güçlü anlam, 96.443 yardımcı anlam, 13.767 Arapça yazılış; 18 iç içe yardımcı anlam listesi |
| **Toplam** | **273.497** | 57 | **5.583** | |

Veriler, Marife uygulamasının özgün sözlük veritabanlarından bir kez dönüştürülerek statik JSON dosyalarına aktarılmıştır. Maddelerin sırası, başlıkları, anlam düzeni, alt listeleri, notları ve örnek cümleleri korunur; yalnızca sunum katmanı bu kütüphane için yeniden tasarlanmıştır.

## Özellikler

- **İki kitapta tek arama:** Ana sayfada 273.497 maddenin tamamı birden taranır; sonuçlar Arapça / Osmanlıca / Tümü olarak süzülebilir.
- **Hoşgörülü eşleştirme:** Türkçe aksan ve inceltme işaretleri (`â, î, û, ç, ş, ğ, ı, ö, ü`), Arapça harekeler, tatweel, elif/ye/te-marbuta yazım farkları ve Farsça harfler sadeleştirilir. Çok kelimeli aramalar VE mantığıyla çalışır; kelime başı ve önek eşleşmeleri desteklenir, sonuçlar tam/önek eşleşmesi ve alan ağırlığına göre sıralanır.
- **Özgün madde düzeni:** Arapça maddelerde harekeli başlık, sade yazım, çoğul/mastar bilgisi; Osmanlıca maddelerde Latin okunuş ve Arapça yazılış birlikte gösterilir. Okuyucuda sıralı güçlü anlamlar, numaralı yardımcı anlamlar, iç içe alt listeler ve örnek cümleler (Arapçası ve çevirisiyle) özgün yapıyı izler.
- **Kitap içi gezinme:** Alfabe panelinden harf seçimi, 30'arlı sayfalama ve “Daha fazla göster”, rastgele madde, harf ya da arama sonuçları içinde önceki/sonraki maddeye geçiş.
- **Derin bağlantılar:** Her harf, arama ve madde kendi URL'sine sahiptir; tarayıcının geri/ileri düğmeleriyle uyumludur.
- **İstemci tarafı arama:** Dizinler ilk aramada bir kez indirilir (gzip'li); arama tamamen tarayıcıda yapılır, sorgular hiçbir sunucuya gönderilmez. `DecompressionStream` olmayan tarayıcılar için `fflate` yedeği vardır; sıkıştırılmamış JSON da desteklenir.
- **Arayüz:** Açık/koyu tema (tercih `localStorage` ile hatırlanır), mobil ve masaüstüne uyarlanmış düzen, klavye desteği (`Ctrl+K` ana sayfada, `/` kitap sayfasında aramaya odaklanır; okuyucuda `Esc` kapatır, `Tab` odak tuzağı), panoya kopyalama.
- **Kendi kendine yeterli:** Çalışma anında harici CDN, analitik ya da sunucu gerekmez; yazı tipleri ve betikler depoda yerel olarak bulunur. Göreli yollar sayesinde GitHub Pages alt yolunda da (`/psikoterapistim/`) çalışır.

## Yapı

```text
.
├── index.html                  # Kitaplık / iki kitapta arama
├── arapca/index.html           # Arapça Sözlük okuyucusu
├── osmanlica/index.html        # Osmanlıca Risale-i Nur Sözlüğü okuyucusu
├── assets/
│   ├── css/style.css           # Tema, bileşenler, duyarlı düzen
│   ├── js/common.js            # Normalizasyon, arama motoru, veri yükleme, tema
│   ├── js/home.js              # Ana sayfa araması, kapsam, rastgele madde
│   ├── js/book.js              # Harf listeleri, kitap içi arama, madde okuyucu, URL
│   ├── fonts/                  # Yerel woff2 yazı tipleri + LICENSES.md
│   ├── vendor/fflate.min.js    # Gzip yedeği (MIT) + lisansı
│   └── favicon.svg
├── data/
│   ├── manifest.json           # Kitaplar, harfler, madde sayıları
│   ├── arapca/
│   │   ├── search.json.gz      # Sıkıştırılmış arama dizini
│   │   └── letters/<harf>.json # Harf başlığına göre özgün sıralı maddeler
│   └── osmanlica/
│       ├── search.json.gz
│       └── letters/<harf>.json
├── .nojekyll                   # GitHub Pages: Jekyll işlemesini kapatır
└── README.md
```

## Yerelde çalıştırma

Depo kökünde basit bir statik sunucu yeterlidir:

```bash
python -m http.server 8000
# http://localhost:8000/
```

Tarayıcıların `file://` bağlamında `fetch` isteklerini kısıtlaması nedeniyle dosyaları doğrudan çift tıklayarak açmak yerine bir HTTP sunucusu kullanın.

### URL parametreleri

| Sayfa | Parametreler | Örnek |
| --- | --- | --- |
| `index.html` | `q` (arama), `kitap` (`arapca` / `osmanlica`) | `?q=yüz`, `?q=kalp&kitap=arapca` |
| `arapca/index.html` | `harf`, `q`, `id` | `?harf=nun`, `?q=nur`, `?q=kalp&harf=sad&id=8` |
| `osmanlica/index.html` | `harf`, `q`, `id` | `?harf=a&id=0`, `?q=marifet`, `?harf=h&id=1015` |

`id` ile birlikte geçerli bir `harf` verildiğinde madde okuyucu doğrudan açılır. Arama sonuçlarındaki bağlantılar da `kitap/index.html?q=…&harf=…&id=…` biçimindedir.

## Notlar

- **Kaynak ve gizlilik:** Bu depoda yalnızca yayınlanabilir statik site çıktısı bulunur. Orijinal şifreli veritabanları, uygulama dosyaları ya da herhangi bir parola/anahtar depoda yer almaz. Kaynak sözlük içeriği Marife uygulamasına aittir; bu depo bağımsız bir arşiv görüntüleyicisidir.
- **Arama dizini biçimi:** `search.json.gz` içinde `rows` dizisi bulunur; her satır `[id, harf, sade_yazım, kelime, açıklama, ilk_anlam, güçlü_sayısı, yardımcı_sayısı, örnek_var, arama_metni]` alanlarından oluşur. Harf dosyaları `{ letter, entries }` yapısındadır.
- **Sıkıştırılmamış JSON desteği:** `search.json.gz` dosyaları sıkıştırılmamış JSON olarak da sunulabilir; yükleyici dosya başlığından gzip olup olmadığını anlar.
- **GitHub Pages:** Depo kökü doğrudan yayınlanabilir. GitHub'da **Settings → Pages → Build and deployment → Source: Deploy from a branch → `main` / `(root)`** seçildiğinde site <https://iyilesmek.github.io/psikoterapistim/> adresinde yayına girer; `.nojekyll` hazır durumdadır.

## Lisanslar

- **Playfair Display**, **Manrope**, **Amiri**: SIL Open Font License 1.1 (Google Fonts, woff2 olarak yerelleştirilmiş alt kümeler).
- **noorehira**: NooreHidayat, telif © 2009 abu saad, <https://www.noorehidayat.org/>. Marife uygulamasının Arapça yazı tipi; lisans metni yeniden dağıtıma izin verir, ayrıntılar `assets/fonts/LICENSES.md` dosyasındadır.
- **fflate** 0.8.2: MIT lisansı (`assets/vendor/fflate.LICENSE`).
- Sözlük verileri: © Marife uygulaması ve ilgili hak sahipleri.
