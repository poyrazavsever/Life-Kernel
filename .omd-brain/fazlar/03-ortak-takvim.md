# Faz 3 · Bir hedef, bir takvim

[Yol haritası](../yol-haritasi.md) · [Ürün senaryosu](../urun/tek-mentor.md)

## Kabul senaryosu

Kullanıcı ilk görüşmede mülakat hedefini paylaşır, görüşmeyi kapatır ve başka bir istemcide kaldığı yerden devam eder. SQL odasıyla kariyer hedefi aynı çalışma kimliğini gösterir. İki akşam 45’er dakika ayırır. Bir akşam iptal olunca 90 dakikalık plan korunur, müsaitlik 45 dakikaya iner. Mentör erteleme veya küçültme önerir. Kullanıcı seçmeden hiçbir eylem veya hedef silinmez. Gerçekleşen çalışma, tampon ve kapasite ayrı izlenir. Yerel pazartesi yeni haftayı açar.

## Kullanım

- Ana ekranda, hedef notunda veya konu odasında **Bu hafta** düğmesini aç. İlk görüşmede istenen sonucu, beyan edilen düzeyi, hedef süresini ve görüşme sıklığını kaydet. Eksik yanıtlar sonraki görüşmede tamamlanabilir. Seviye beyanı yeterlilik kanıtı sayılmaz.
- Tarih, yerel başlangıç saati ve dakika ile müsaitlik ekle. Her çalışma için tek kimlik kullan. Aynı çalışma hem hedef hem oda yolunu taşıyabilir. Hedef ve oda aynı haftanın çalışmalarını gösterir, ilgili olanları öne çıkarır.
- Haftalık tamponu dakika cinsinden ayır. Gerçekleşen süreyi toplam olarak güncelle. Tekrar gönderilen kayıt süreyi iki kere artırmaz. İlk adım mevcut bir çalışmayı bir bloğa sığdırır. Henüz çalışma yoksa hedef için bir başarı ölçütü yazmayı önerir.
- Plan sığmıyorsa **Kısalt** veya **Ertele** seç. Ertelenen çalışma görünür kalır. Gelecek haftaya kendiliğinden yeni süre eklenmez.

## Hesap ve kayıt

Her ISO haftası için mevcut `plan` rotasında pazartesi tarihli tek bir Markdown günlüğü tutulur. Değişiklikler istek kimliği ve yerel tarihle eklenir. Dosya sürümü, rota politikası, denetim kaydı ve Git geçmişine dayalı geri alma mevcut altyapıdan gelir. [CLI, MCP ve REST örnekleri](../../docs/agent-integration.md#shared-week)

| Ölçü | Hesap |
| --- | --- |
| Müsait | İptal edilmemiş blokların toplamı. Hiç blok belirtilmediyse bilinmiyor, son blok iptal edildiyse sıfır. |
| Planlanabilir | Müsait süreden haftalık tampon çıkarılır. |
| Plan | Ertelenmemiş çalışmaların seçilen süreleri. Aynı kimlik iki kez sayılamaz. |
| Gerçekleşen | Tamamlanmış veya ertelenmiş çalışmalar dahil bildirilen toplam. |
| Kalan | Planlanabilir süreden gerçekleşen dakika çıkarılır. Negatif değer sıfıra çekilir. |
| Fazla yük | Açık çalışmalarda halen gereken sürenin kalan bütçeyi aşan kısmı. |

Bu hesap haftalık beyana dayanır. Saati geçmiş bloklar otomatik iptal edilmez. Günlük kapasite notundaki genel tahmin ayrı gösterilir. Saat dilimi vault yapılandırmasından gelir. Hafta değiştiğinde önceki görüşmenin okunabilir yanıtları korunur, süreler yeni hafta için yeniden belirlenir.

## Kabul sonuçları

- İki istemci görüşmeyi farklı oturumlarda tamamladı. Aynı anda İstanbul’da yeni hafta, New York’ta önceki ISO haftası okundu. Yaz saatine geçişte olmayan başlangıç saati reddedildi.
- Türkçe tarayıcı denemesinde iki yanıtı kayıtlı görüşme tamamlandı. Bir blok iptal edildiğinde ana ekran, kariyer hedefi ve SQL odası 45 dakika gösterdi. İki görünüm aynı çalışma kimliğini taşıdı. Kullanıcı kısaltana kadar plan 90 dakika kaldı.
- Bugün özeti, sabah planı, günlük görüşme ve haftalık değerlendirme aynı bütçeyi döndürdü. Tampon, gerçekleşen dakika, erteleme, iptal ve sıfır kapasite ayrı sınandı.
- Çakışan blok, hafta dışı tarih, eski sürüm, yetkisiz okuma, kısıtlı hedef ve salt okunur yazma reddedildi. Aynı istek ikinci kayıt oluşturmadı. Git üzerinden geri alma önceki süreyi geri getirdi.
- Tarayıcı ve REST kimlik doğrulaması ayrı sınandı. Örnek veri ve sabit model yanıtı kullanıldı. Canlı modelin görüşme kalitesi ve fiziksel mobil cihazlar sınanmadı.
- Derleme, tip kontrolü, lint ve demo geçti. 464 test geçti. Windows’a özgü bir test macOS’ta atlandı. CLI doğrulaması 38 notu ve ayrı MCP süreciyle haftalık özet eşliğini kontrol etti. Üç başlık testi geçti.
