# Faz 6 · Günlük ve haftalık takip

## Kabul senaryosu

Pazartesi mülakat hedefiyle iki 45 dakikalık çalışma planlanır. Salı bir blok iptal edilir. Çarşamba 4/5 alınan sorgu akşam görüşmesinde görünür. Kullanıcı çalışmasını yeniden anlatmadan eksik kontrolü ele alır. Yarım kalan görüşme başka istemciden sürdürülür. Ertesi sabah sonraki adım hazırdır. İkinci deneme ve kalıcılık kontrolü pazar günü ayrı görünür. Kalan iş, gerçek süre ve tekrar tarihi gelecek haftanın önerisini belirler. Aynı istek bir kez kapanır. Bildirimler yinelenmez. Ayrı Rüya işlemi gerekmez.

## Kullanım

**Bu hafta** paneli sabah planına, günlük değerlendirmeye ve haftalık görüşmeye açılır. Aynı gündeme CLI, MCP ve REST üzerinden de erişilir. [İstemci örnekleri](../../docs/agent-integration.md#resuming-a-meeting)

- **Sabah** önceki akşam seçilen ilk işi ve açık çalışmaları getirir. Sabah görüşmesi tamamlanınca seçilen adım Bugün odağı olur.
- **Akşam** çalışılan süreyi, işlenen dersi ve bağımsız denemeyi ayrı gösterir. Eksik kontrol varsa soruyu onun üzerinden kurar. Kaçırılan bir akşamın ardından iki dakikalık kısa devam seçeneği sunar.
- **Hafta sonunda** açık taahhütler, planlanan ve bildirilen süre, başarılı denemeler, kalıcılık ve tekrarlar birlikte okunur. Önce eksik kontrol, sonra vadesi gelen tekrar, ardından yarım kalan çalışma önerilir. Kullanıcı öneriyi seçince hedef ve oda bağlantısı korunarak gelecek haftaya eklenir. Eklemek ve görüşmeyi kapatmak ayrı işlemlerdir.

Taslak aynı günlük veya haftalık notta saklanır. Tamamlama alanı son yanıtla tek yazımda güncellenir. Yeni bir işlem kimliğiyle kapanmış görüşmeye yeniden yazılamaz. Takvim ve öğrenme kayıtları kendi rotalarında kalır. Ayrı bir Rüya işlemi yoktur.

## Doğrulama sonuçları

| Senaryo | Gözlem |
| --- | --- |
| İki istemcili örnek hafta | 90 dakikalık planın kapasitesi 45 dakikaya düştü. Bildirilen süre 35 dakika, rapor çalışması açıktı. |
| Öğrenme ve görüşme | Ders bağımsız denemeden önce işlendi. 4/5 sonucunda siparişsiz müşteri kontrolü soruldu. 5/5 ve başarılı gecikmeli tekrar ayrı göründü. |
| Aktarım | Çarşamba taslağı diğer istemciden tamamlandı. Perşembe Bugün odağı akşam yanıtını içerdi. Pazar günü önerilen tekrar gelecek haftadaki 25 boş dakikaya sığdı. |
| Bildirim ve kapanış | Aynı zaman diliminde ikinci kontrol yeni bildirim üretmedi. Kapanıştan sonra takip bildirimi çıkmadı. Yeniden gönderilen kapanış bir denetim kaydı oluşturdu. |
| Erişim | Salt okunur istemci, eski sürüm ve ikinci kapanış reddedildi. Kısıtlı odanın denemeleri gündeme girmedi. |
| Tarayıcı ve API | Türkçe arayüzde sayfa yenilendiğinde taslak geri geldi. Öneri kabulünde form yanıtı korundu. Aynı öneri tekrar sunulmadı. Web taslağı REST üzerinden önizlenip tamamlandı. |

Derleme, tip kontrolü, lint, demo ve üç başlık testi geçti. 477 otomatik test geçti. Windows’a özgü bir test macOS’ta atlandı. CLI doğrulaması 38 notu kontrol etti.

## Sınırlar

Gerçekleşen dakika kullanıcının plana kaydettiği toplamdır. Takvimde gelecek haftanın müsaitliği bilinmiyorsa arayüz bunu belirtir. Görüşme gündemi en fazla 200 konu odasını tarar. Testlerde örnek vault, denetimli saat ve sahte bildirim kanalı kullanıldı. Canlı model yanıtları, gerçek bildirim teslimatı ve fiziksel mobil cihazlar sınanmadı.

[Sıradaki faz · Hız ve bağlam maliyeti](../yol-haritasi.md#faz-7--hız-ve-bağlam-maliyeti)
