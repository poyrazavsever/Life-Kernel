# Faz 9 · Konuşarak devam et

## Kabul senaryosu

Örnek SQL odasında son denemenin 4/5 olduğunu gör. Eksik kontrolü ve tekrar gününü sohbetten açıp aynı konuşmaya dön. Mikrofon iznini reddet, klavyeye geç ve yazdığın cümleyi koru. İzinli durumda dikteyi düzelt, kendin gönder. Gönderim onayı veya yanıt akışı kesildiğinde aynı mesajı çoğaltmadan devam et. Taslağı ikinci istemcide sürdür. İki istemci aynı taslağı değiştirirse eski sürüm yenisini ezmesin. Genel sohbet, başka oda ve yeni konuşma arasında taslak taşınmasın. Gerçek cihazı ve simülasyonu ayrı kaydet.

## Uygulama

- Bugün ekranındaki sohbet ve mikrofon, önerilen konu odasını açıyor. Odasız seçim genel sohbete gidiyor. Konu başlığının altındaki bağlantılar sıradaki dersi, son kanıtı ve varsa en yakın tekrarı gösteriyor. Kanıtın içinden aynı sohbet kimliğine dönülebiliyor.
- Açık sekme taslağı vault, oda, görüşme türü ve konuşmaya göre ayrılıyor. Tarayıcı depolamasına izin yoksa bellek kullanılıyor. Bu durumda yenileme öncesinde eşitleme gerekli. Çıkışta sekmenin taslakları temizleniyor.
- **Taslağı eşitle** yalnızca metni oturum denetimli `POST /web/talk/draft` üzerinden sunucuya gönderiyor. Ham ses, dosya ve not ekleri aktarılmıyor. Sunucuda özel agent dizininde tek bir taslak dosyası var. 30 günü aşan kayıtlar okunmuyor ve sonraki değişiklikte dosyadan çıkarılıyor. Denetim günlüğüne taslak gövdesi yazılmıyor.
- Aynı sunucu sürecinde sürüm denetimi ve kayıt sırayla yapılıyor. Eski sürüm çakışmasında yerel metin kalıyor. Sunucu kopyasını almak açık bir kullanıcı seçimi. Gönderilen sürüm tüketiliyor. Onay kaybında aynı istek kimliği korunuyor. Yanıt akışı tekrar bağlanırken yeni bir soru üretilmiyor.
- Dikte sırasında onay işareti metni düzenlemeye açıyor. Yazmaya başlandığında geç gelen ses parçaları elle yapılan değişikliği geri alamıyor. Mikrofon izni reddedildiğinde yazıya geçiş var. Yanıtlar yazılı geliyor.

## Ölçülen sonuçlar

Derleme, tip kontrolü, lint ve demo geçti. 494 test başarılı, bir test atlandı. CLI örneğinde 38 not doğrulandı. Başlık kuralları için üç ek test geçti.

| Deneme | Sonuç |
| --- | --- |
| 390 × 844 ve 1440 × 900 tarayıcı | SQL sohbeti, 4/5 kanıtı, alıştırma, geri dönüş ve sayfa yenilemede taslak doğrulandı. Yeni konuşma boş açıldı. |
| İki ayrı yerel port | İlk sekmede eşitlenen metin ikinci sekmeye geldi. Gönderimden sonra eski kopyayı kaydetme reddedildi. İki bağımsız oturum çerezi ayrıca API testinde sınandı. |
| Bağlantı kaybı | Geçici test sunucusu gönderim onayını ve ilk yanıt akışını kesti. Örnek agent ile son ekranda bir soru ve bir tam yanıt vardı. Aynı kimlikle eşzamanlı istekler API testinde tek model turu kullandı. |
| Mikrofon simülasyonu | İzin reddi, dinlemeyi durdurma, geç gelen metin, gizlenen sayfa ve kayıt kanalını kapatma test edildi. |
| Yerel konuşma tanıma | 5,07 saniyelik sentetik Türkçe örnek uygulamanın Ear katmanından geçti. Önbellekteki faster-whisper small ile 1,80 sn, large-v3-turbo ile 1,58 sn sürdü. Her iki model de “dakikam” yerine “dakikan” yazdı. Bu tek örnek hız veya doğruluk garantisi vermez. |

## Açık kabul

Bağlı fiziksel telefon bulunamadı. Gerçek masaüstü mikrofonu ve telefon mikrofonu ile uçtan uca kabul henüz yapılmadı. Yukarıdaki tarayıcı boyutları ve sentetik ses bu testlerin yerine geçmiyor. [Yol haritasında](../yol-haritasi.md) faz bu nedenle açık.

1. HTTPS üzerinden aynı sunucuya telefon ve masaüstünden giriş yap. Her ikisinde mikrofonu reddet ve yazılı girişle devam et.
2. Mikrofon iznini açıp “Bugün sadece on beş dakikam var” de. Metni düzelt ve eşitle. Diğer cihazda aynı konuşmayı açıp düzeltmeyi doğrula.
3. Gönderirken ağı kes, tekrar bağlan. Yanıt ortasında da dene. Konuşmada tek soru ve tek yanıt, planı değiştiren örnekte tek kayıt olduğunu doğrula.
4. Telefonu arka plana alınca mikrofonun kapandığını ve başka odaya geçince önceki taslağın görünmediğini kontrol et.
