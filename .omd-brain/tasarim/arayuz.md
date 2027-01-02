# Arayüz yönü · Tek mentör

[Proje hafızası](../index.md) / [Ürün akışı](../urun/tek-mentor.md)

![Koyu lacivert zeminde saydam bir baş ve aydınlık beyin, ince bağlantı çizgileri ve alt bölümde grafikler](brain-monitoring.png)

Kullanıcının paylaştığı 259 × 194 px görsel tasarım referansıdır. Kaynak ve lisans bilgisi belirtilmedi. Görseli uygulamanın içine yerleştirmek yerine özgün bir merkez görseli tasarlandı.

## Güncel masaüstü referansı

İlk prototipin nokta bulutu ve büyük metin sütunu kaldırıldı. Kullanıcının paylaştığı 1440 × 1080 referansta 1206 × 858 boyutunda koyu bir panel, tepede dar araç çubuğu ve merkezde omuzlara uzanan saydam bir baş bulunuyor. Uygulamada aynı ölçekte [özgün anatomik çizim](../../apps/web/public/mentor-scan.webp) kullanılıyor. Noktalar gerçek dersleri açıyor. Beyin bölgelerine tıbbi anlam atanmıyor.

[İkon referansı](https://cdn.collectui.com/tweet_video/HYANSEPW8AAKZ-R-optimized.mp4) ışık alan kenarlara sahip yuvarlatılmış kare uygulama simgeleri gösteriyor. Sol üstteki [pusula](../../apps/web/public/mentor-mark.svg) gümüş çerçeve, lacivert kadran ve turuncu ibre kullanıyor. Ürün adı ve CLI değişmedi.

## Görsel karar

Referansta göz önce aydınlık merkeze, sonra ince çizgilerle bağlanan açıklamalara, son olarak alt sıradaki ölçümlere gidiyor. Aynı sırayı mentör deneyimine taşıyalım. Kullanıcı önce neye odaklanacağını, ardından nedenini ve ilerlemesini görsün.

| Referanstaki öğe | Mentör deneyiminde önerilen karşılık |
| --- | --- |
| Gece mavisi zemin, ince kenarlıklar | Geniş tek çalışma alanı. Hafif saydam yüzeyler yalnızca metnin okunmasını kolaylaştırdığı yerde kullanılır. |
| Ortada aydınlık, yarı saydam form | Ortak hedef haritası. Seçilen hedefin bağlı olduğu beceriler ve en yakın adım vurgulanır. Beyin görseli bir stil ipucudur. Sağlık ölçümü veya yapay bir zihin puanı gösterilmez. |
| İnce hatlarla bağlı bilgi kutuları | Bir yanda hedef ve kalan süre, diğer yanda son denemenin sonucu. Kaynak kayda tek hareketle ulaşılır. |
| Üstte dar gezinme şeridi | Bugün, Hedefler, Odalar, Geçmiş ve arama. Hayat ile öğrenme arasında hesap veya mentör değiştirme yok. |
| Altta küçük grafikler | Planlanan ve gerçekleşen süre, doğrulanan beceriler, yaklaşan tekrarlar. Veri yoksa ilk adım önerilir. |

## İlk ekran önerisi

> **Backend mülakatına hazırlık**<br>
> Bu hafta 45 dakikan kaldı. Son sorgunda siparişi olmayan müşteriler sonuçtan kayboldu.<br>
> **Sorguyu yeniden dene · 15 dk**<br>
> Son deneme · 4/5 kontrol geçti · Sonucu incele

Sohbet ve mikrofon her görünümden erişilebilir. “Bugün yalnızca 10 dakikam var” denince mentör kısa bir tekrar önerebilir. Kullanıcı kabul ederse oda ve haftalık plan aynı kaydı gösterir. Odaya girişte yürümek veya animasyon beklemek gerekmez.

## İlk prototipte denenecekler

- **Renkler.** Başlangıç paleti olarak zemin `#0B111C`, panel `#142135`, metin `#EDF4FC`, vurgu `#95D9FF` ve dikkat gerektiren noktalar için `#FFB88A`. Durumları sözcüklerle de belirt.
- **Tipografi.** Türkçe karakterleri destekleyen sade bir sans serif kullan. Süre ve test sonuçlarında eşit genişlikte rakamlar seç. Referanstaki küçük puntoları büyüt.
- **Hız.** Başlık, sıradaki eylem ve sohbet girişi yerel veriden açılsın. Görselleştirme veya model yanıtı gecikse de bunlar kullanılabilsin.
- **Mobil ve erişilebilirlik.** Dar ekranda önce eylem ve sohbet, sonra sonuç ve harita gelsin. Haritanın klavyeyle gezilen liste karşılığını sun. Azaltılmış hareket ayarında statik görünüm kullan.
- **İlk kullanım.** Veri yokken tek bir soruyla başla. “Önümüzdeki üç ay içinde neyi değiştirmek ya da öğrenmek istiyorsun?” İlk yanıt ve mevcut zamanla başlanabilir bir adım çıkar.

## Uygulama sonucu

[Faz 8](../fazlar/08-ana-ekran.md) iki görünümü aynı örnek üzerinde karşılaştırdı. Harita varsayılan olarak açılıyor. Liste tüm aşamaları metinle sunuyor.

## Onay bekleyenler

Yeni isim, logo, nihai renkler ve merkez görselinin biçimi henüz seçilmedi. İlk prototipte aynı hedefi geniş ekran ve telefonda göster. Kullanıcının yardım almadan sıradaki işi bulmasını, konuşarak süreyi değiştirmesini ve sonucun dayanağını açmasını gözlemle.
