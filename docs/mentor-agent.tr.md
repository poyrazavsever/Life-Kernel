# v3 planı: Mentor Agent

Life Mentor Agent, istediğin konuda mentorluk yapan **Mentor Agent**'a dönüşüyor. Önceki sürümün planı [yol haritasında](roadmap.tr.md).

> [Sonraki sürümün ürün kararları](../.omd-brain/index.md) hayat ve öğrenmeyi tek mentör deneyiminde birleştirir. Aşağıdaki plan v3 kapsamını anlatır.

## Ürün

Tek bir yoldaşın ve birden fazla odan var. Hayat odası merkezdedir; C#, SQL, sınav ya da ekonomi gibi mentorluklar orada konuştuklarından doğar ve kendi odasını alır. Aynı yoldaş her odada seni tanır, kıyafeti ve öğretme tarzı da her yerde aynıdır. Bütün hafıza yine sana ait düz Markdown dosyalarıdır.

## Verilen kararlar

| Konu | Karar |
| --- | --- |
| Karakter | Bütün odalarda aynı yoldaş. Nasıl anlattığı, sol üstteki karakter sayfasında bir kez seçtiğin kişilikten gelir; kıyafeti de orada. |
| Odaların ilişkisi | Hayat odası merkez. Diğer mentorluklar oradaki konuşmalardan doğar; notlar ve plan birbirine bağlıdır. |
| Yeni mentorluk | Hazır bir tür seçilir, ardından kısa bir görüşme yol haritasını çıkarır. |
| İlerleme | Mentor önerir, kullanıcı karar verir. Hiçbir adım kilitli değildir; zayıf konular yeniden sorulur. |
| Ödev | Kod kullanıcının kendi bilgisayarında yazılır. Mentor yalnızca seçilen ders klasörünü okur ve izin verilen komutları çalıştırır; dosyalara dokunmaz. |
| Bağlantılar | Bir bilgisayar bir kez bağlanır. Dışlananlar hariç bütün projelerdeki Claude Code ve Codex oturumlarından kısa not gelir. |
| Onay | Yoldaş odada sormadan yazar. Her değişiklik görünür ve geri alınabilir. |
| Agent | İlk sürümde Claude, Codex ve Antigravity. |
| İsim | Uygulama, repo, komut ve belgelerde Mentor Agent. Eski adlar bir sürüm boyunca çalışır. |

## Bir ders

1. **Anlatım:** kısa, okunan parçalar.
2. **Birlikte yazma:** örnek adım adım kurulur.
3. **Sorular:** çoktan seçmeli, boşluk doldurma, "bu kod ne yazar?" ve kısa sınav; sohbetten ayrı ekranlarla.
4. **"Şimdi sen yaz":** ödev bilgisayarda yapılır, mentor okur, derler, test eder ve yorumlar.
5. **Öneri:** sıradaki adım ya da tekrar. Not, yanlışlar ve ilerleme odanın raflarına kitap olur.

## Fazlar

### Faz 1: Düzeltmeler (bitti)
- Onay adımı kalkar; yeni kitaplar dahil her değişiklik geri alınabilir.
- Karakter ekranı her seçimi kendisi kaydeder.
- Baloncuk karakterle birlikte ekrandan çıkar; toplantı tabelası büyür; gömlek ve kravat yeniden çizilir.
- **Bitti sayılır:** hiçbir yerde kaydet veya onayla düğmesi yok, geri alma çalışıyor.

### Faz 2: Sohbet ekranı (bitti)
- Daralan, ikonlu ve sohbetlerin içinde arama yapan kenar çubuğu.
- Yeni yazma kutusu: agent'ın sembolü, model seçimi; **+** altında dosya, klasör ve nota değinme; `/` komutları.
- Geçiş animasyonları; hareketi azalt ayarına uyar.
- **Bitti sayılır:** bilgisayarda ve telefon genişliğinde baştan sona klavyeyle kullanılabiliyor.

### Faz 3: Daha derin hayat mentoru (bitti)
- Konuşma talimatları her konuda ayrıntıya iner: iş günü, saatler, engeller, nedenler.
- Plan saat, süre ve ilk adım içerir; konuşulan her kalıcı bilgi not olur.
- Kişilik ayarları ve amaçlar genişler.
- **Bitti sayılır:** aynı uydurma kişiyle yapılan tanışma eskisinden belirgin biçimde daha çok not ve ayrıntı bırakıyor.

### Faz 4: Not haritası (bitti)
- Birbirine bağlı kitapların gezilebilir haritası; bir kitaptan başlayan zincir.
- **Bitti sayılır:** 1.000 notta akıcı, klavye ve ekran okuyucu için liste karşılığı var.

### Faz 5: Mentor Agent (bitti)
- Yeni isim ve geçiş.
- Mentorluk odaları, hazır türler, görüşme, duvardaki yol haritası.
- Ders akışı, soru kartları, kısa sınav ve aralıklı tekrar.
- **Bitti sayılır:** bir C# odası açılıp ilk ders ve sınav yalnızca web'den tamamlanıyor.

### Faz 6: Bilgisayar bağlantısı (bitti)
- Bilgisayar düzeyinde bağlantı ve dışlama listesi.
- Ders klasörünü okuma ve izinli komutları çalıştırma; komut listesi kullanıcının bilgisayarında durur, sunucu değiştiremez.
- Tehdit modeli bu fazla birlikte güncellenir.
- **Bitti sayılır:** bilgisayarda yazılan bir ödev, mentorun derleme ve test sonucuna dayanan yorumunu alıyor.

### Faz 7: Baştan sona deneme (bitti)
- Uydurma bir kişiyle hayat görüşmesi, C# odası, ders, sınav ve ödev; bulunanların düzeltilmesi, iki dilde belgeler.
