# Faz 5 · Ders ile yeterliliği ayır

## Kabul senaryosu

SQL odasında bağımsız sorgu beş kontrolden dördünü geçer. Ders işlenmiş olarak kapatılır, beceri açık kalır. Siparişi olmayan müşterileri içeren yeni bir veri kümesinde ikinci deneme 5/5 olur. Erken tekrar reddedilir. Vadesinde farklı bir görevle yapılan tekrar ayrı kaydedilir. Başlatılamayan test doğrulanamadı olarak görünür. İzin verilmeyen klasör veya komut puan üretemez.

## Ürün kararı

Dersin işlendiği tarih ayrı tutulur. Kullanıcı önceki aşamalara dönüp yeniden deneyebilir. Başlangıç görevi ve konu atlama beceri kazandırmaz. Her deneme kendi görevi, tarihi, kaynağı ve sonucuyla oda notuna eklenir. Aynı isteğin yeniden gönderilmesi ikinci deneme oluşturmaz.

| Kaynak | Değerlendirme |
| --- | --- |
| SQL testi | Sunucu tek bir sınırlı SELECT sorgusunu bellekteki beş örnek üzerinde çalıştırır. Başarısız kontrollerin adlarını gösterir. |
| Ödev testi | Açık klasörde izinli komutun beş kontrolü ve çıkış kodu değerlendirilir. Çalıştırma kimliği aynı sohbet turu, vault, oda ve aşamaya bağlıdır. |
| Rubrik | Mentör teslim edilen çalışmayı beş ayrı ölçütle değerlendirir. Her ölçütün geri bildirimi saklanır. Ölçütler sonraki denemelerde korunur. |
| Beyan | Kullanıcının anlattığı ilerleme saklanır. Puan ve tekrar tarihi değişmez. |

İlk 5/5 sonrasında tekrar ertesi güne planlanır. Vadesi gelen çalışma Bugün ve oda listesine yansır. Aynı yöntemle başarılan ilk gecikmeli tekrar kalıcılığı doğrular. Sonraki aralıklar 3, 7, 16 ve 35 gündür. Başarısız bir tekrar beceriyi yeniden açar. Çalışmayan test puan üretmez ve tekrar hakkını tüketmez.

## Doğrulama

- İkinci SQL aşamasında INNER JOIN siparişi olmayan müşteriyi kaybetti. 4/5 sonucundan sonra ders kapandı. Farklı tablodaki ikinci deneme 5/5 aldı. Erken tekrar ve ileri tarih reddedildi. Ertesi gün başarılı tekrar ayrı kaydedildi. Üç gün sonra hatalı tekrar beceriyi yeniden açtı.
- Son SQL aşamasında toplamı sıfır olan müşterileri koruyan rapor geçti. Önceki deneme dosyadan çıkarıldığında tek başına kalan tekrar yeterlilik sağlamadı. Kopyalanan ve değiştirilen puanlar kabul edilmedi. Git ile geri alma sınandı.
- İngilizce mülakat örneğinde rubrik geri bildirimi korundu. Yinelenen veya değiştirilen ölçütler reddedildi.
- Geçici bağlı bilgisayarda izinsiz komut reddedildi. Özet vermeden duran komut doğrulanamadı, izinli ve geçerli beş kontrol 5/5 aldı.
- Türkçe tarayıcı akışında 40 sınırını dışlayan sorgu 4/5 aldı. Yeni görevde 47 sınırı dahil edildi ve 5/5 alındı. Ders kapatılınca tekrar tarihi korundu. CLI üzerinden önizleme ve beyan kaydı sınandı.

475 otomatik test geçti. Windows’a özgü bir test macOS’ta atlandı. CLI doğrulaması 38 notu kontrol etti. Derleme, tip kontrolü, lint, demo ve üç başlık testi geçti.

## Sınırlar

SQL alıştırması Node'un yerleşik SQLite desteğini ve [belgelenen sorgu biçimini](../../docs/agent-integration.md#independent-work-and-retention) gerektirir. Ödev komutunun güvenilirliğini kullanıcı belirler. Rubrik, değerlendiren kişinin veya modelin yargısıdır. Canlı modelin değerlendirme kalitesi ve fiziksel mobil cihazlar sınanmadı. Deneme geçmişi Markdown içinde okunabilir. Doğrulamanın taşınabilmesi için sunucudaki işlem kayıtları da yedeklenmelidir.

[Sıradaki faz · Günlük ve haftalık takip](../yol-haritasi.md#faz-6--günlük-ve-haftalık-takip)
