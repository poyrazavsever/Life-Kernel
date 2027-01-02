# Faz 8 · Ortak ana ekran ve kimlik

## Kabul senaryosu

Örnek mülakat hedefinde haftanın kalan süresi ve 4/5 alınan SQL denemesi görünür. Kullanıcı gerekçeyi okuyup doğrudan ilgili alıştırmaya gider. Aynı veriyi harita ve liste prototiplerinde açar. Kaynak kayda klavyeyle ulaşır. Boş vault ilk görüşmeye yönlendirir. Grafik yüklenmezse liste ve plan, azaltılmış hareket ayarında sabit görünüm kullanılabilir. İlk eylem 390 ve 1440 pikselde kaydırma gerektirmez. Marka kararı verilene kadar komutlar, kurulum ve kayıt yolları korunur.

## İki prototip ve tercih

[Referanstaki](../tasarim/arayuz.md) lacivert zemin ve aydınlık merkezi koruduk. Aynı örnekte iki seçeneği denedik.

- **Harita** ilk açılışta hedefi, öneriyi ve sonucu birlikte gösteriyor. Özgün, sabit çizimdeki numaralar gerçek aşamalara bağlanıyor. Turuncu işaret sıradaki çalışma. Harita en fazla altı aşama gösteriyor ve önerilen aşamaya yer ayırıyor. Çizimin şekli ve parlaklığı ölçüm ifade etmiyor.
- **Liste** hedefi, odayı ve tüm bağlı aşamaları adları, durumları ve varsa puanlarıyla gösteriyor. Numaraların anlamını aramadan seçim yapmak ve klavyeyle ilerlemek daha kolay. Grafik modülü yüklenemezse bu görünüm otomatik açılıyor.

Harita referansın görsel yönüne uyduğu için varsayılan. İki görünüm de aynı öneriyi kullanıyor. Bu tercih ekip içi tasarım kararı. Henüz bağımsız kullanıcı çalışması yapılmadı.

## Verinin yorumu

Bugün önce zamanı gelen tekrarı, sonra eksik kalan puanlı denemeyi, ardından haftalık çalışmayı ve bağlı dersleri değerlendiriyor. Hedef seçimi bu kapsamı daraltıyor. Alt satır haftanın ve görünür odaların genel durumunu gösteriyor. Bir dersi tamamlamak veya ilerleme beyan etmek kalıcılık sayacını artırmıyor.

Öneri için model çağrısı gerekmiyor. Mevcut kütüphane yanıtı gün ya da sürüm değiştiğinde özeti taşıyor. Erişimi kısıtlı notlar envanterden eleniyor. Özet ham SQL sorgusu ve cevap anahtarı taşımıyor. Kaynak not ve plan var olan ekranlarda açılıyor. Piksel kütüphanesine üst çubuktan erişiliyor.

## İsim seçenekleri

| Ad | Türkçe ve İngilizce kullanım | Komut ve geçiş |
| --- | --- | --- |
| Mentor Agent | İngilizcede anlaşılır. Türkçede ikinci sözcüğün telaffuzu değişebiliyor. | Mevcut `mentor-agent` korunur. Kurulum değişmez. |
| Mentor Atlas | Atlas iki dilde de okunabiliyor. Hedef haritasıyla bağlantısı güçlü. | `mentor-atlas` ayrı bir takma ad olabilir. Başlangıçta yalnızca arayüz adı olarak denenebilir. |
| Mentora | Kısa, Türkçede rahat okunuyor. İngilizcede vurgu belirsiz. | `mentora` yeni bir çalıştırılabilir dosya ve istemci belgelerinin güncellenmesini gerektirir. |
| İzlek | Türkçede ilerleme fikrini taşıyor. İngilizcede anlamı ve noktalı İ açıklama gerektiriyor. | `izlek` ASCII yazımıyla kullanılabilir. Görünen adla komut ayrışır. |

Yerel PATH üzerinde dört ad için çalıştırılabilir dosya bulunmadı. Bu kontrol paket adlarının veya ticari markaların müsaitliğini garanti etmez. İlk aday Mentor Atlas. İsim kararı verilene kadar paket, CLI, MCP ayarları, servis adları ve veri dizinleri aynı kalıyor.

## Doğrulama

- 1440 × 900 tarayıcı görünümünde hedef, eylem ve üç gösterge aynı ekrana sığdı. 390 × 844 görünümünde eylem, sohbet ve son sonuç kaydırmadan okunabildi.
- Örnek haftada 90 dakika ayrıldı, 45 dakika planlandı, 30 dakika çalışıldı. Genel süre 60 dakika, SQL çalışmasının kalanı 15 dakika. 4/5 sonucunda “Siparişsiz müşteri” kontrolü gösterildi. Yeniden deneme doğru aşamayı ve yeni sorgu alanını açtı.
- Enter ile liste ve kaynak kaydı açıldı. Grafik modülüne 404 döndürüldüğünde hedef, liste ve eylem kullanılabildi. Canvas bağlamı yokluğu birim testinde denendi. Ana çizim tüm hareket tercihlerinde sabit. İşletim sisteminin hareket ayarı ayrıca değiştirilmedi.
- Boş vault ve bağlı olmayan agent ile ilk görüşme formu açıldı. Örnek agent ile yazılı sohbet, hedef seçimi ve klasik kütüphaneden dönüş denendi. Gerçek telefon ve mikrofon senaryoları [Faz 9](../yol-haritasi.md) kapsamında.
- Derleme, tip kontrolü, lint, demo ve 38 notluk CLI doğrulaması geçti. 485 test geçti, 1 test atlandı. Başlık kuralları için 3 ek test geçti.
