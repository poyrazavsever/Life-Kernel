# v2 planı: piksel yoldaş ve yaşayan kütüphane

Bu, [yol haritasının](roadmap.md) Türkçe ve ayrıntılı sürümüdür. Durum: Faz 0-6 tamamlandı. Faz 7'nin yapılabilen kısmı bitti; gerçek bir kullanıcının denemesi ve yayın adımları bekliyor (2026-12-28). Sıradaki sürümün planı: [Mentor Agent](mentor-agent.tr.md).

## Ürün

Kendi sunucunda veya bilgisayarında yaşayan bir AI yoldaş. Onu sen tasarlarsın. Hayatını, hedeflerini ve projelerini konuşarak bir kütüphaneye dönüştürür; günlük ve haftalık toplantıları seninle yapar; diğer AI oturumlarında yaptığın işleri de bilir. Bütün hafıza, sana ait düz Markdown dosyalarıdır.

## Verilen kararlar

| Konu | Karar |
| --- | --- |
| Kurulum yeri | Sunucuya kurulursa tüm cihazlar aynı hafızayı paylaşır; bilgisayara kurulursa yalnızca o bilgisayar kullanır. İkisinde de makine açılınca kendiliğinden başlar. |
| Sunucudaki agent | Kurulumda Claude Code veya Codex seçilir. Notları düzenler, toplantıları yürütür ve hatırlatır. |
| Sohbet | Web odasının içinde, seçilen agent ile. Claude, ChatGPT ve Codex uygulamaları da MCP ile aynı hafızaya bağlanır. |
| Agent yetkisi | Gelen kutusunu, bağlantıları, planı ve toplantı hazırlığını kendisi düzenler. v2'de hedef, profil ve kararlar için onay istiyordu; [v3'te](mentor-agent.tr.md) sormadan yazar ve her değişiklik geri alınabilir. |
| Kişilik | Yalnızca ayar çubukları, hazır tip yok. |
| Karakterin yeri | Plan, daily ve değerlendirme konuşmalarında. Kod oturumlarında AI normal davranır. |
| Amaçlar | Hayat organizasyonu, hedef mentoru, proje ve kariyer, öğrenme ve okul. Birden fazla seçilebilir. |
| Kütüphane | Raf = alan, kitap = not. Günlükler aylık ciltlerde toplanır. Kitap açılıp okunur; web'den düzenlenmez. |
| Oda | Yaşayan oda: karakter gezer, okur, yeni notu rafa koyar; ışık saate göre değişir. |
| Proje kayıtları | Seçilen projelerde oturum sonunda otomatik kısa özet. |
| Hatırlatma | Kullanıcının seçtiği saatlerde. |
| Yedek | Her değişiklik commit'lenir. İsteğe bağlı özel GitHub reposu bağlanırsa push da edilir. |
| Dil | Türkçe ve İngilizce. |
| Marka | İsim dahil sıfırdan: Life Mentor Agent. Kurallar [marka rehberinde](brand.md). |
| Çizimler | Higgsfield ile üretilip temizlenir. Referans görseller yalnızca hava için kullanılır, kopyalanmaz. |

## Kullanıcı akışı

1. **Kur.** Tek komut. Sunucu mu bilgisayar mı ve hangi agent (Claude Code, Codex veya yalnızca MCP) sorulur.
2. **Giydir.** Agent "Şimdi karakterini giydirelim" der ve oda adresini verir. Temel beden üzerine saç, başlık, yüz, üst, alt ve aksesuar seçilir; isim verilir.
3. **Kişiliğini ayarla.** Samimiyet, doğrudanlık, mizah, konuşkanlık, hesap sorma ve bakış açısı (pratik ↔ düşünsel). Çubuk oynadıkça karakterin örnek cümlesi değişir.
4. **Amacını seç.** Seçim; soruları, ilk rafları ve toplantı gündemini belirler.
5. **Yedeği bağla (isteğe bağlı).** "GitHub'a giriş yapıp notlarını yedeklemek ister misin?"
6. **Tanış.** Karakter soruları kendi üslubuyla sorar, cevaba göre derinleşir. Cevap geldikçe kitaplar rafa dizilir. Yarıda bırakılıp devam edilebilir.
   - Agent kuruluysa bu adım odada geçer.
   - Yalnızca MCP varsa kullanıcı sohbete dönüp "tamam" der, sorular orada sürer.
7. **Onayla.** Tüm harita bir kez gösterilir, onaydan sonra kalıcı olur.
8. **Yaşa.** Günlük daily, haftalık toplantı, aylık ve üç aylık değerlendirme.

## Mimari

```mermaid
flowchart LR
    W[Web odası] --> S[Sunucu]
    A[Claude, ChatGPT, Codex<br/>diğer cihazlar ve projeler] -->|MCP| S
    S --> R[Agent çalıştırıcı<br/>Claude Code veya Codex]
    R -->|yalnızca MCP araçları| S
    S --> V[(Markdown vault)]
    V --> G[Git commit]
    G -.isteğe bağlı.-> H[(Özel GitHub reposu)]
```

- **Çalıştırıcı sunucuya özel değildir.** Claude Code veya Codex kurulu bir bilgisayarda da aynı oda sohbeti çalışır.
- **Agent'ın kabuk ve dosya erişimi yoktur.** Yalnızca Life Mentor Agent MCP araçlarını kullanır; not içindeki kötü niyetli bir metin komut çalıştıramaz.
- **Commit ve push'u agent değil sunucu yapar.** Sonuç aynıdır, ama agent'a Git ve GitHub yetkisi vermek gerekmez.
- **GitHub erişimi dar tutulur.** `gh` ile bir kez giriş yapılır, özel repo oluşturulur ve sunucuya yalnızca o repoya yazabilen bir anahtar bırakılır.
- **Karakter vault'ta bir nottur.** Her cihaz ve her AI aynı yoldaşı görür.
- **Bütün yazmalar mevcut korumalardan geçer:** rota, önizleme, hash kontrolü, denetim kaydı, geri alma.

## Fazlar

Her faz sonunda denenebilir bir sürüm çıkar. Uçtan uca test Faz 7'dedir.

### Faz 0: Sağlam zemin ve yeni kimlik
- Bağımlılık açıklarını kapat, bekleyen PR'ları sonuçlandır.
- İsim adaylarını npm, GitHub ve alan adıyla karşılaştır; birini seç.
- Yeni marka: isim, logo, renk paleti, piksel arayüz kuralları. **Yapıldı:** ad Life Mentor Agent, teknik kısa ad `life-mentor`; ayrıntılar `docs/brand.md` ve `docs/upgrading.md` içinde.
- Repo, paket, komut ve ortam değişkeni adlarını geçir; eski adlar bir sürüm boyunca çalışsın.
- **Bitti sayılır:** yüksek veya kritik açık yok, CI yeşil, eski kurulum yeni adla açılıyor.

### Faz 1: Hafızanın yeni yapısı
- Gerçek kullanımda işe yarayan genel kalıpları şablona taşı: hayat alanları × üç ufuk hedef yapısı, haftalık gün temaları, tamponlu kapasite planı, açık sorular listesi; kurs, kitap, fikir ve finans not türleri. Kişisel içerik taşınmaz.
- Amaçlara göre başlangıç rafları ve soru setleri; Türkçe ve İngilizce şablon.
- Karakter notu, alaka sıralı arama, mevcut vault'lar için geçiş komutu.
- **Bitti sayılır:** dört amacın her biri geçerli bir vault üretiyor, eski vault kayıpsız geçiyor.

### Faz 2: Karakter stüdyosu
- Çizim hattı: üret, piksel ızgarasına oturt, ortak palete indir, katman hizasını otomatik denetle.
- Temel beden, 6 kategoride toplam yaklaşık 40 parça; duruş, yürüme, okuma ve konuşma animasyonları.
- Web temeli: sahip girişi, giydirme, kişilik çubukları, amaç seçimi, telefon düzeni.
- **Bitti sayılır:** her parça kombinasyonu hizalı, seçimler vault'a yazılıyor ve agent'ın üslubu ayarla değişiyor.
- **Yapıldı:** stüdyo `/studio` adresinde. Parça ekleme adımları `assets/companion/README.md` içinde, web kodu `apps/web` ve `apps/mcp/src/web.ts` içinde.
- **Henüz denenmedi:** Docker imajında stüdyo ve gerçek bir telefon. Figtree yazı tipi Faz 7'de pakete eklendi.

### Faz 3: Yaşayan kütüphane
- Oda, raflar, kitap açma, arama; kitapta kaynak, tarih ve yazan agent bilgisi.
- "Neyi değiştirdi?" görünümü ve geri alma.
- Yeni not yazılınca karakterin kitabı rafa koyması; gün ışığı, toplantı zamanı işareti.
- **Bitti sayılır:** 1.000 notluk vault telefonda akıcı, agent'a kapalı notlar yalnızca sahibine kilitli görünüyor.
- **Yapıldı:** oda `/room` adresinde ve sunucunun ana sayfası. Sayfa kodu `apps/web/public/room.js` ve `library.js`, sahibin okuma yolu `packages/core/src/library.ts` içinde. `init` yeni vault'un geçmişini Git ile tutar.
- **Henüz denenmedi:** gerçek bir telefon ve Docker imajı. 1.000 not, telefon boyutundaki tarayıcı penceresinde denendi.

### Faz 4: Odadaki agent
- Claude Code ve Codex çalıştırıcısı, odada akan sohbet, kaldığı yerden devam.
- Tanışma görüşmesi ve canlı dolan raflar.
- Daily, haftalık, aylık ve üç aylık toplantılar; seçilen saatte odaya bağlantı veren telefon bildirimi.
- Arka planda düzenleme ve onay bekleyenler listesi; günlük kullanım sınırı.
- **Bitti sayılır:** sıfırdan kurulan sistemde tanışma ve ilk daily yalnızca web'den tamamlanıyor; kötü niyetli not testi geçiyor.
- **Yapıldı:** çalıştırıcı, özel MCP kapısı ve sohbet `apps/mcp/src/agent` içinde, sohbet ekranı `apps/web/public/talk.js` içinde. Yeni Türkçe bir vault'ta tanışma, ilk daily, kötü niyetli not ve arka plan düzenlemesi Codex ile gerçekten denendi.
- **Henüz denenmedi:** Claude Code ile gerçek bir konuşma (yalnızca başlangıcı ve araç listesi denendi, cevaplar taklit programla test edildi), haftalık ve daha uzun toplantılar, gerçek telefon ve gerçek bildirim. Docker imajına agent programı Faz 6'dan beri kurulabiliyor.

### Faz 5: Diğer oturumlardan hafıza
- Cihaz ve proje başına bağlantı anahtarı, tek komutla bağlama.
- Seçilen projelerde otomatik kısa özet: ne yapıldı, ne karar verildi, sıradaki adım. Kod ve gizli anahtar taşınmaz.
- Yoldaşın bu kayıtları daily ve haftalıkta kullanması.
- **Bitti sayılır:** iki bilgisayarda iki projeden gelen özetler bir kez kaydediliyor ve haftalık toplantıda kaynağıyla anılıyor.
- **Yapıldı:** bağlanan bilgisayardaki program `packages/core/src/link-client.ts`, sunucu tarafı `packages/core/src/links.ts` ve `apps/mcp/src/link.ts`, sayfa `apps/web/public/links.js` içinde; kullanım `docs/connections.md` içinde. Tek bilgisayarda, ayrı klasör ve anahtarlarla iki bilgisayar gibi kurulan iki projede gerçek Codex oturumlarıyla denendi; odadaki haftalık toplantı ikisini de proje ve bilgisayar adıyla andı.
- **Henüz denenmedi:** gerçekten ayrı iki bilgisayar, Claude Code ile gerçek bir oturum (taklit programla test edildi), masaüstü uygulamalarında oturum sonu kancası, Codex'in `/hooks` onay ekranı ve Windows.

### Faz 6: Kur ve unut
- Bilgisayar ve sunucu için tek komutluk kurulum, açılışta otomatik başlama, güncelleme, sağlık kontrolü.
- GitHub yedeği: bağlama, düzenli push, geri yükleme. Uzak repoda çakışma olursa üzerine yazmaz, kullanıcıya sorar.
- **Bitti sayılır:** yeniden başlatmadan sonra her şey ayakta; boş bir makine yalnızca yedekten geri kurulabiliyor.
- **Yapıldı:** kurulum `install.sh` ve `install.ps1`, `setup`, `service`, `status` ve `update` komutları `apps/cli/src` içinde; yedek `packages/core/src/backup.ts` ve `apps/web/public/backup.js` içinde; kullanım `docs/backup.md` içinde. Docker imajına agent programını sahibi kuruyor. Kapsayıcı içinde systemd çalıştıran boş Linux makinelerinde denendi: tek komutla kurulum, çökme ve yeniden başlatma sonrası açılış, SSH ile yedek, ikinci boş makinenin yalnızca yedekten kurulması, iki tarafta değişen notun sorulması, güncelleme ve bozuk sürümden geri dönüş.
- **Henüz denenmedi:** gerçek bir GitHub reposu (yalnızca GitHub'ın SSH kapısına kadar gidildi), macOS ve Windows'ta açılışta başlama, `install.ps1`, fiziksel bir sunucu, Docker'da agent ile gerçek bir konuşma.

### Faz 7: Uçtan uca test ve lansman
- Sıfırdan tam akış: gerçek kullanıcı testi, bulunan sorunların düzeltilmesi.
- İki dilde dokümantasyon, canlı demo, tanıtım videosu, katkı rehberi (yeni kıyafet ve raf ekleme).
- **Bitti sayılır:** yardım almadan kuran biri ilk daily'sini tamamlıyor. **Henüz sağlanmadı:** bunu gerçek bir kişi denemeli.
- **Yapıldı:** sıfırdan akış uydurma bir kişiyle, yalnızca web'den ve gerçek Codex cevaplarıyla denendi: tek komutla kurulum, giydirme, tanışma, 11 değişikliğin onayı, ilk daily. Kurulum sayfası ilk kez gören gözüyle okunup düzeltildi. Demo `scripts/build-demo.mjs` ve `demo/`, film `demo/film`, Türkçe belgeler `README.tr.md` ve `docs/*.tr.md`, katkı rehberi `CONTRIBUTING.md` içinde.
- **Henüz denenmedi:** gerçek bir kullanıcı, `main` üzerindeki kurulum adresi ve GitHub Pages'te demo. Önceki fazların "Henüz denenmedi" satırları da geçerli.

**Lansman listesi (sırayla):**
1. Bu dalı `main` ile birleştir; kurulum komutu kodu oradan alıyor.
2. GitHub'da Settings, Pages, Source: GitHub Actions seç; sonra Actions altında Demo'yu çalıştır. README'deki demo bağlantısı o zaman açılır.
3. Kurulum komutunu temiz bir macOS, Windows ve Linux makinesinde çalıştır, makineyi yeniden başlat, `life-mentor status` ile bak.
4. `life-mentor backup connect` ile gerçek bir özel GitHub reposu bağla ve ikinci bir klasöre geri yükle.
5. Projeyi bilmeyen birine yalnızca README'yi ver; ilk daily'sine kadar izle, takıldığı yerleri düzelt.
6. Sürümü yayınla; Docker imajı da o zaman oluşur.
7. Filmi paylaş.

### Sonrası
Yeni odalar ve kıyafet paketleri, sesli konuşma, Telegram sohbeti, ChatGPT ve Claude geçmişini içe aktarma, topluluk eklentileri.

## Riskler

| Risk | Yaklaşım |
| --- | --- |
| Claude Code abonelik kuralları | Anthropic, kullanıcının değiştirilmemiş Claude Code'a kendi hesabıyla girmesine izin veriyor; geliştiricinin bu kimlik bilgisini toplamasına veya saklamasına vermiyor. Ürüne gömmek ticari şartlara bağlı. Bu yüzden imajın içine koymuyoruz: sahibi resmî yoldan kurup giriş yapar, biz anahtarı görmeyiz. |
| Zamanlanmış çalıştırmanın abonelikte "olağan bireysel kullanım" sayılıp sayılmadığı | 2026-12-28'de yeniden bakıldı: belgeler kullanıcının değiştirilmemiş Claude Code'a kendi aboneliğiyle girmesini engellemiyor, plan sınırlarını olağan bireysel kullanıma göre tanımlıyor; sunucuda zamanlanmış çalıştırma için açık bir hüküm yok. Bu yüzden günlük sınır ve API anahtarı seçeneği kalıyor, düzenleme kapatılabiliyor. |
| Codex otomasyonu | OpenAI belgeleri otomasyon için API anahtarı öneriyor, hesapla girişi ileri düzey yol sayıyor. Kurulumda açıkça söylenir. |
| Otomatik özetin garantisi | Claude Code gibi kanca destekleyen araçlarda güvenilir; Claude.ai ve ChatGPT'de modelin talimata uymasına bağlı. |
| Web odasının internete açılması | Sahip girişi, deneme sınırı, kısa oturumlar ve tehdit modeli güncellemesi Faz 2'de, özelliklerle birlikte gelir. |
| Çizimlerin tutarlılığı | Ortak palet, sabit ızgara ve otomatik hiza denetimi; uymayan parça repoya girmez. |
