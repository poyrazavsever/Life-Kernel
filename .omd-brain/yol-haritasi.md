# Tek mentör · Geliştirme yol haritası

[Proje hafızası](index.md) · [Ürün kararı ve örnek hafta](urun/tek-mentor.md) · [Arayüz referansı](tasarim/arayuz.md)

## Başarı ölçütü

Kullanıcı bir sohbette kariyer hedefini belirtir, başka bir sohbette zamanını değiştirir ve uygulamaya döndüğünde yapabileceği ilk işi görür. Bir ders tamamlandığında hangi becerinin hangi sonuçla kanıtlandığını ve neyin tekrar beklediğini bilir. Haftalık görüşme bu kayıtlarla bir sonraki haftayı planlar. Bu akış için ayrı bir hafıza düzenleme oturumu gerekmez.

## Sıra ve bağımlılıklar

| Faz | Teslim | Önkoşul | Durum |
| --- | --- | --- | --- |
| 1 | CLI ve MCP için ortak Bugün özeti | Mevcut Markdown | [Tamamlandı](fazlar/01-bugun.md) |
| 2 | Sohbetler arasında kaynaklı hedef ve plan güncellemesi | 1 | [Tamamlandı](fazlar/02-ortak-hafiza.md) |
| 3 | İlk görüşme ve tek haftalık zaman bütçesi | 2 | [Tamamlandı](fazlar/03-ortak-takvim.md) |
| 4 | Seviye tespiti ve ölçülebilir öğrenme planı | 3 | [Tamamlandı](fazlar/04-ogrenme-yolu.md) |
| 5 | Bağımsız uygulama, doğrulama ve tekrar | 4 | [Tamamlandı](fazlar/05-yeterlilik.md) |
| 6 | Günlük ve haftalık görüşmelerde plan düzeltme | 3, 5 | [Tamamlandı](fazlar/06-gorusmeler.md) |
| 7 | Büyük vault performansı ve kısa bağlam | 1–6 ölçümleri | [Tamamlandı](fazlar/07-performans.md) |
| 8 | Yeni kimlik ve teknik ana ekran | 1, 3, 5, 7 | [Tamamlandı](fazlar/08-ana-ekran.md) |
| 9 | Oda, sohbet, ses ve mobil kullanım | 8 | [Gerçek cihaz kabulü bekliyor](fazlar/09-konusma.md) |
| 10 | Geçiş, gerçek kullanıcı denemesi ve yayın | 1–9 | Planlandı |

Her faz ayrı bir kullanılabilir çıktı verir. Tasarım denemeleri erken yapılabilir. Yeni ad, logo ve komutlar kullanıcı kararından sonra değişir. Geriye dönük uyumluluk doğrulanana kadar mevcut arayüz ve CLI korunur.

## Faz 1 · Bugün neye odaklanmalıyım?

- Mevcut `mentor-agent today` ve `today --json` çıktısına tampon sonrası günlük planlanabilir dakika, aktif mentorlukların sıradaki adımı ve zamanı gelen tekrarları ekle. Süre bilinmiyorsa boş bırak. Günlük kapasiteyi kalan süre olarak sunma.
- Aynı veriyi salt okunur `mentor_today` MCP aracıyla sun. Günlük plan, yakın dönem planı ve dünün odağı önceliğini koru. Kaynakları göster. Tekrarları görev olarak ikinci kez sayma.
- İki tam toplantı gündemi oluşturma. Okuma için model, sunucu kurulumu veya vault göçü gerekmesin.
- **Kabul** · İngilizce ve Türkçe, boş ve eski vault, sıfır kapasite, tarih sınırı, gizli ve duraklatılmış odalar, salt okunur istemci, CLI ve MCP eşliği. 1.000 örnek notla önceki ve yeni CLI sürelerini aynı koşullarda karşılaştır.

## Faz 2 · Konuşmadan ortak hafızaya

- Hedef, karar, kullanıcı beyanı ve mentör yorumunu ayır. Kaynak istemci, tarih, ilgili hedef ve istek kimliğini sakla. Mevcut yazma rotaları ve izinleri üzerinden önizleme, uygulama ve geri alma sun.
- Otomatik kayıt desteklenmediğinde açık bir “plana kaydet” işlemi göster. Eski bir hedefle çelişen niyet için tek bir netleştirme sorusu sor.
- **Kabul** · A istemcisinde kaydedilen hedefi yetkili B okur. Aynı isteğin tekrarı ikinci kayıt üretmez. Eski sürümle yazım çakışma verir. Yetkisiz C kaydı göremez. Geri alma ve denetim kaydı test edilir.

## Faz 3 · Bir hedef, bir takvim

- İlk görüşmede istenen sonucu, başlangıç düzeyini, süreyi ve tercih edilen görüşme sıklığını topla. İlk oturum sonunda yapılabilir bir eylem sun. Kullanıcı görüşmeye daha sonra devam edebilsin.
- Haftalık müsaitliği, tamponu, planlanan süreyi ve gerçekleşen süreyi ayrı tut. Bir öğrenme eylemi kariyer hedefinde ve odada aynı kimlikle görünsün.
- **Kabul** · İki adet 45 dakikalık bloktan biri iptal edilince tüm görünümler 45 dakika gösterir. Fazla yük için erteleme veya küçültme önerilir. Kullanıcının seçimi olmadan hedef silinmez. Hafta ve saat dilimi geçişleri sınanır.

## Faz 4 · Öğrenme yolunu kişiselleştir

- Hedefe uygun kısa bir bağımsız görevle başlangıç seviyesini belirle. Önkoşul, beklenen çıktı, süre tahmini, başarı ölçütü ve tekrar planı içeren aşamalar üret.
- Her aşamayı ortak hedefe bağla. Kullanıcı hazır olduğu konuyu atlayabilir. Bilinmeyen düzeyi doğrulanmış sayma.
- **Kabul** · Aynı hedefte iki farklı örnek performans farklı başlangıç adımları üretir. Süre değişince yalnızca ileriye dönük plan güncellenir. Örnek yazılım ve dil öğrenme senaryolarını çalıştır.

## Faz 5 · Ders ile yeterliliği ayır

- Ders durumu, bağımsız deneme, sonuç kaynağı ve kalıcılık kontrolünü ayrı kaydet. Nesnel test, rubrik ve kullanıcı beyanını ayırt et. Yalnızca izinli ödev klasörleri ve komutları kullanılabilir.
- Sonucu önceki denemeleri kaybetmeden güncelle. Yanlış cevapta farklı bir alıştırma öner. Doğru cevabı aralıklı tekrar takvimine bağla.
- **Kabul** · 4/5 geçen denemede ders kapanabilir, 5/5 isteyen beceri açık kalır. İkinci denemede 5/5 ve gecikmeli tekrar ayrı görünür. Çalışmayan test “doğrulanamadı” sonucu verir. İzin dışı komut reddedilir.

## Faz 6 · Günlük ve haftalık takip

- Sabah planı, akşam değerlendirmesi ve haftalık görüşmeyi aynı veri üzerinden hazırla. Bilinen çalışmayı tekrar sordurma. Atlanan günlerde kısa devam seçeneği sun.
- Hafta sonunda planlanan ve gerçekleşen süreyi, açık taahhütleri, doğrulanan becerileri ve bekleyen tekrarları karşılaştır. Bir sonraki hafta için gerekçeli değişiklik öner.
- **Kabul** · [Örnek hafta](urun/tek-mentor.md) baştan sona çalışır. Yarım kalan görüşme yeniden açılır. Bildirim ve tamamlanma kayıtları yinelenmez. Rüya adımı olmadan kapanış yapılır.

## Faz 7 · Hız ve bağlam maliyeti

- 100, 1.000 ve 10.000 sentetik notla soğuk ve sıcak okuma sürelerini, bellek kullanımını ve gönderilen bağlam boyutunu kaydet. Darboğaza göre önce tekrar okumaları kaldır, gerekirse yeniden kurulabilen yerel indeks ekle.
- Markdown asıl kayıt olarak kalır. Harici düzenleme, erişim daraltma ve indeks bozulmasında eski içerik sunma. Bağlamı ilgili hedefle sınırla, kaynak ve tarihleri koru.
- **Kabul** · İndeksli ve doğrudan sonuçlar eşleşir. Aynı donanımda sıcak 10.000 not araması için p95 100 ms, Bugün için p95 150 ms başlangıç hedefidir. En az 30 ölçümü ve sapmaları raporla.

## Faz 8 · Ortak ana ekran ve kimlik

- [Görsel yönü](tasarim/arayuz.md) iki prototiple dene. İlk görünümde odak, gerekçe ve tek ana eylem yer alsın. Harita ve grafikler veriye bağlı olsun. Boş durumda ilk görüşmeyi başlat.
- Marka alternatiflerini Türkçe ve İngilizce okunabilirlik, komut çakışması ve mevcut kurulumlara etkisiyle değerlendir. Karar öncesi kalıcı yeniden adlandırma yapma.
- **Kabul** · 390 ve 1440 pikselde ilk eylem görünür. Klavyeyle harita alternatifi ve kaynak kayıt açılır. Hareket azaltıldığında ve grafik yüklenmediğinde plan kullanılabilir.

## Faz 9 · Konuşarak devam et

- Konu odasında ders, son kanıt, tekrar ve sohbet arasında bağlamı koru. Yerel konuşma tanıma, izin reddi ve yazılı giriş arasında geçiş sağla.
- Dar ekranda tek elle devam, bağlantı kesilince taslak koruma ve başka cihazda kaldığı yerden sürdürme akışlarını tamamla.
- **Kabul** · Gerçek telefon ve masaüstünde mikrofon açık/kapalı, yarıda kesilen yanıt, yeniden bağlanma, metinle düzeltme ve tek kayıt senaryoları denenir. Simülasyon sonuçları ayrıca belirtilir.

## Faz 10 · Güvenli geçiş ve yayın

- Temiz kurulum ile önceki vault sürümünden geçişi ayrı dene. Göç önizlemesi, yedekten dönüş, eski komutlar, Docker ve uzak erişim belgelerini iki dilde güncelle.
- **Kabul** · Yeni bir kullanıcı yardım almadan hedef oluşturur, bir uygulama teslim eder ve günlük görüşmeyi kapatır. İki istemciyle haftalık senaryo ve yetki testleri geçer. Açık sorunlar ve geri dönüş adımları sürüm notunda yer alır.

## Her fazın kapanışı

1. Değişiklikten önce örnek senaryoyu ve beklenen sonucu yaz. Gerçek kişisel veriyi fixture olarak kullanma.
2. Davranış değiştiğinde `npm run build`, `npm test`, `npm run fixture`, `npm run typecheck` ve `npm run lint` çalıştır. Arayüzde demo ve tarayıcı, skill değişikliğinde ilgili model değerlendirmelerini ekle.
3. Sonucu, sınanmayan noktaları ve varsa ölçümü bu vault’a yaz. İlgili kabul koşulları sağlanmadan fazı kapatma.
4. Başlığı `node .github/scripts/title.mjs` ile doğrula. Odaklı commit oluştur, main’e gönder ve uzak commit kimliğini kontrol et. Sonraki faza kayıtlı sonuç üzerinden başla.
