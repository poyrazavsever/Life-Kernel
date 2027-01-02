# Faz 7 · Hız ve bağlam maliyeti

## Kabul senaryosu

100, 1.000 ve 10.000 sentetik notta aynı sorguları ve Bugün özetini çalıştır. İndekssiz ve indeksli sonuçlar eşit kalmalı. En az 30 ölçümde sıcak 10.000 not aramasının p95 süresi 100 ms, Bugün özetinin 150 ms altında olmalı. Kaynak değişikliği, silme, erişim daraltma ve bozuk indeks eski veriyi göstermemeli. Hedef bağlamı yalnızca ilgili bilgiyi kaynağı ve tarihiyle taşımalı.

## Sonuç

10.000 notta sıcak arama p95 süresi 957,02 ms’den 56,08 ms’ye, Bugün p95 süresi 891,61 ms’den 52,80 ms’ye düştü. Her iki hedef de sağlandı. Neredeyse tüm notlarla eşleşen ek sorgunun p95 süresi 67,73 ms oldu. [Ham ölçümler](07-olcumler.json)

### Aynı makinede sıcak okuma karşılaştırması

Süreler milisaniye cinsindendir. Her satırda önceki sürüm ve yeni sürüm için ayrı ayrı 30 ölçüm vardır. Son sütun yeni sürümün standart sapmasıdır.

| Not | İşlem | Önceki p95 | Yeni p50 | Yeni p95 | En yüksek | Sapma |
| ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 100 | Arama | 11,45 | 0,65 | 0,86 | 0,87 | 0,08 |
| 100 | Bugün | 8,71 | 0,83 | 0,96 | 1,20 | 0,09 |
| 1.000 | Arama | 96,12 | 4,48 | 5,20 | 5,25 | 0,23 |
| 1.000 | Bugün | 85,03 | 5,46 | 6,62 | 8,11 | 0,77 |
| 10.000 | Arama | 957,02 | 51,78 | 56,08 | 56,63 | 2,03 |
| 10.000 | Bugün | 891,61 | 48,24 | 52,80 | 54,42 | 1,59 |

### Soğuk okuma

Her denemede yeni bir çekirdek ve boş indeks kullanıldı. İşletim sisteminin dosya önbelleği temizlenmedi. Süreler Node sürecinin açılışını içermez. Yeni sürümde her satır 30 ölçümdür. Önceki sürümde soğuk okuma yalnızca bir defa ölçüldüğünden dağılım karşılaştırmasına dahil edilmedi.

| Not | İşlem | p50 (ms) | p95 (ms) | En yüksek (ms) | Sapma (ms) |
| ---: | --- | ---: | ---: | ---: | ---: |
| 100 | Arama | 6,82 | 13,25 | 15,72 | 2,02 |
| 100 | Bugün | 6,85 | 8,72 | 11,56 | 0,99 |
| 1.000 | Arama | 57,39 | 71,07 | 84,11 | 6,19 |
| 1.000 | Bugün | 55,64 | 58,06 | 71,86 | 2,99 |
| 10.000 | Arama | 556,29 | 627,77 | 667,19 | 29,18 |
| 10.000 | Bugün | 549,71 | 565,63 | 575,58 | 7,10 |

### Bellek ve bağlam

Bellek değerleri her boyutun hız ölçümü sonunda çöp toplama sonrasında alındı. RSS, Node sürecinin yerleşik belleğidir. Aynı süreçte küçükten büyüğe ilerlenmesi ve V8’in ayırdığı alanlar RSS’yi etkiler. Bu değerler tepe bellek veya yalnızca indeksin boyutu olarak yorumlanmamalıdır.

| Not | Önceki RSS (MiB) | Yeni RSS (MiB) | Önceki JS heap (MiB) | Yeni JS heap (MiB) | Genel JSON (bayt) | Hedef JSON (bayt) |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 100 | 113,56 | 147,94 | 12,41 | 12,76 | 6.157 | 636 |
| 1.000 | 201,95 | 219,70 | 11,52 | 13,75 | 6.157 | 636 |
| 10.000 | 245,72 | 280,72 | 11,65 | 30,59 | 6.157 | 636 |

Örnek hedefe ait kayıtlar sabit bırakıldı. Eklenen notların hedefle bağlantısı yoktu. Genel bağlamda 4.200 karakterlik ilgisiz profil metni vardı. Hedefe özel bağlamda hedef ve bağlantılı oturumdan toplam 181 karakter kaldı. Serileştirilmiş UTF-8 yanıt bu örnekte %89,7 küçüldü. Model belirteçleri, ağ katmanı ve ücret ölçülmedi.

## Tasarım ve doğruluk

- Markdown kalıcı kaynaktır. Arama, not listesi, açık görevler ve Bugün aynı süreçte ayrıştırılmış notları kullanır. Görüşmenin farklı bölümleri tek istek içinde aynı dosya listesini paylaşır.
- Kalıcı bir indeks dosyası oluşturulmaz. Her yeni taramada dosyalar yeniden listelenir. Aygıt, dosya kimliği, boyut, değişiklik ve durum değişikliği zamanları kontrol edilir. Okuma sırasında değişen not hata verir. Geçersiz indeks girdisi kaynak dosyadan yeniden kurulur.
- Kısıtlı ve hariç tutulan içerik indekste tutulmaz. Vault başına en fazla 25.000 not ve 32 × 1.024 × 1.024 kaynak karakteri saklanır. Sınır dışındaki içerik bir sonraki taramada yeniden okunur.
- Üç boyutta altı sorgu, Bugün ve hedef bağlamı doğrudan okumayla birebir karşılaştırıldı. Ek testlerde harici düzenleme, eski değiştirme zamanının geri verilmesi, dosya değiştirme, silme, yeni dosya, kısıtlı erişim, sembolik bağlantı, bozuk girdi ve döndürülen verinin değiştirilmesi sınandı.
- [Hedefe özel bağlam](../../docs/agent-integration.md#session-context) tam hedef yolu ile çağrılır. Bağlantılı eylem, öğrenme durumu ve alıntılar tam dosya özetiyle döner. Kaynak ve tarih mevcutsa korunur.

## Tekrar ölçme

Apple M5 Pro, macOS arm64, Node.js v24.16.0. Önceki sürüm `82c0508`. Her boyutta geçici bir vault oluşturuldu. Sentetik çalışma notlarının yaklaşık onda birinde tarihli görev bulunuyor. Altı farklı arama beşer kez sırayla çalıştırıldı. Sıcak seri öncesinde bir ısınma çağrısı yapıldı. p95 sıralı 30 örneğin 29. değeridir. Standart sapma tüm seri üzerinden hesaplandı.

```sh
npm run build
npm run benchmark:vault
npm run benchmark:vault -- direct 10000
```

İlk ölçüm komutu otomatik eşitlik kontrollerini de yapar. İkincisi güncel çekirdekte yeniden kullanımı kapatır. Önceki sürümle karşılaştırmak için ölçüm betiğini o sürümün derlemesiyle `baseline` kipinde çalıştır. Ham JSON satırları standart çıktıya, ilerleme bilgileri standart hataya yazılır.

Sıcak sonuçlar aynı süreçte çalışan MCP ve HTTP sunucuları için anlamlıdır. Tek seferlik CLI çalıştırmaları soğuk başlar. Her istek dosya sayısıyla orantılı metadata kontrolü yapar. Uzaktaki dosya sistemleri, kaba zaman çözünürlüğü, büyük dosyalar, eşzamanlı yük ve gerçek kullanıcı vault’ları ölçülmedi.

## Kapanış

481 otomatik test geçti. Windows’a özgü bir test macOS’ta atlandı. Derleme, tip kontrolü, lint, demo ve üç başlık testi geçti. CLI doğrulaması 38 notu kontrol etti. Aynı hedef bağlamı CLI ve ayrı bir MCP sürecinde eşleşti. REST üzerinden öğrenme özeti ve dosya sürümü doğrulandı.

[Sıradaki faz · Ortak ana ekran ve kimlik](../yol-haritasi.md#faz-8--ortak-ana-ekran-ve-kimlik)
