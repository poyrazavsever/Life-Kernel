# Faz 4 · Kişiselleştirilmiş öğrenme yolu

[Yol haritası](../yol-haritasi.md) · [Ortak takvim](03-ortak-takvim.md)

## Kabul senaryosu

Aynı mülakat hedefi için iki kişi kısa bir SQL görevini bağımsız çözer. Temel sorguda zorlanan kişi filtrelemeyle, temel sorguyu ve birleştirmeyi geçen kişi bağımsız raporla başlar. İngilizce iş görüşmesi için de iki farklı performans denenir. Yanıt yoksa seviye bilinmiyor olarak kalır. Bir konuyu atlamak öğrenildiğini göstermez. Bir zaman bloğu iptal edilince geçmişin kaydı korunur ve yalnızca ileriye dönük çalışma süresi değişir.

## Kullanım

Konu odasında **Yol haritası** sekmesini aç. Boş bir yol için kariyer veya hayat hedefini seç. SQL ve İngilizce iş görüşmesi görevleri iki dilde hazır gelir. Diğer konularda mentör önce hedefe özel kısa soruları, kabul edilebilir cevapları ve sıralı aşamaları tasarlar. [CLI, MCP ve REST sözleşmesi](../../docs/agent-integration.md#learning-paths)

1. Soruları yardım almadan yanıtla. Bilmediğin soruyu boş bırak.
2. **Başlangıç adımını gör** ile öneriyi incele. İlk yanlış veya boş yanıt ilgili aşamayı açar. Önkoşulların tümünü geçen kişi son uygulamadan başlar. Hiç yanıt yoksa düzey bilinmiyor olarak kalır.
3. **Yolu kaydet** ile oda notundaki boş Yol haritası bölümünü doldur. Mevcut elle yazılmış yollar korunur. Her aşama ortak hedefin yolunu, önkoşulu, somut çıktıyı, dakika tahminini, başarı ölçütünü ve tekrar planını taşır.
4. **Bu haftaya ekle** ile önerilen çalışmayı ortak takvimde aynı kimlikle ayır. Müsaitlik bilinmiyorsa tahmini süre gösterilir, kendiliğinden zaman ayrılmaz.
5. **İşlendi olarak kaydet** veya **Konuyu atla** ile ilerle. Atlama ikinci bir onay ister. Başlangıç görevinde geçilen veya atlanan aşamalar toplamda kalır ve işlenen ders sayısını artırmaz. Yeterlilik doğrulaması Faz 5’in konusudur.

## Kabul sonuçları

| Deneme | Gözlenen sonuç |
| --- | --- |
| SQL | İlk soruda zorlanınca filtreleme, ilk doğru ve ikinci boşken eksik eşleşmeler, iki doğruyla mülakat raporu açıldı. |
| İngilizce | Aynı hedefte sırasıyla görev tanımı, geçmiş deneyim ve bağımsız mülakat yanıtı seçildi. |
| Özel konu | Örnek aritmetik görevinde bir önkoşulu geçen kişi ikinci aşamadan başladı. Cevap anahtarı oda notunda tutulmadı. |
| Süre değişimi | İşlenen ilk aşama korundu. 90 dakika 45’e düşünce sonraki 35 dakikalık çalışma sığdı. Son aşamanın haftalık payı 55 dakikadan 10 dakikaya indi. Oda dosyasının sürümü değişmedi. |
| Tarayıcı | Türkçe SQL görevinde 1/2 ile ikinci aşama önerildi. Önizleme, kaydetme, takvime ekleme, ders kaydı ve onaylı atlama çalıştı. İlerleme sayacının atlama sonrası toplamı koruması ayrıca otomatik testle doğrulandı. |
| İstemciler | CLI ve ayrı salt okunur MCP süreci aynı yolu okudu. Web ve REST üzerinden önizleme, kayıt ve ilerleme sınandı. |
| Yetki ve geçmiş | Eski sürüm, yetkisiz istemci, kısıtlı hedef ve onaysız atlama reddedildi. Aynı istek ikinci değişiklik yapmadı. Git ile önceki sürüm geri getirildi. |

Derleme, tip kontrolü, lint, demo ve üç başlık testi geçti. 471 otomatik test geçti. Windows’a özgü bir test macOS’ta atlandı. CLI doğrulaması 38 notu kontrol etti.

## Sınırlar

Yerleştirme soruları kısa yanıtları karşılaştırır. Serbest konuşmayı veya çalışan kodu puanlamaz. Öneriler haftalık boş süreyi kullanır. Odalar arasındaki süre ancak takvime kaydedilince ayrılır. Önceden ayrılmış zaman kullanıcı kararıyla değiştirilir. Testlerde örnek veri kullanıldı. Canlı modelin özel ders tasarlama kalitesi ve fiziksel mobil cihazlar sınanmadı.
