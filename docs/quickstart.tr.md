# Hızlı başlangıç

*[English](quickstart.md)*

Mentor Agent, konuştuğun AI'a okuyup güncelleyebildiği bir hafıza verir: sana ait, Markdown notlardan oluşan bir klasör. Bir kez kurarsın. Sonra her akşam yaklaşık on beş dakika günün nasıl geçtiğini anlatırsın; o günü kaydeder, yarını planlar ve verdiğin kararların izini tutar.

AI'ı nasıl kullandığına göre yolunu seç:

| Kullandığın | Yol | Süre |
| --- | --- | --- |
| Claude Desktop, Claude Code, Codex, Cursor, VS Code, Windsurf Gemini CLI ya da Antigravity | [A. Bilgisayarında](#a-bilgisayarında) | yaklaşık 5 dakika |
| Tarayıcıda ya da telefonda Claude.ai veya ChatGPT | [B. Uzaktan erişim](#b-uzaktan-erişim) | bir kez, yaklaşık 30 dakika |

İkisi de aynı vault'u, aynı yöntemleri ve aynı ilk konuşmayı kullanır.

## A. Bilgisayarında

[Node.js](https://nodejs.org) 22 ya da üstü ve Git gerekir. Google için aşağıdaki [Google kurulumuna](#google) bak. Abonelikle sohbet için terminalde [Claude Code](https://code.claude.com/docs) ya da [Codex](https://developers.openai.com/codex/cli) de kurulu olmalı ve kendi aboneliğinle giriş yapmış olmalısın (`claude auth login` ya da `codex login`); masaüstü uygulamaları yetmez. İstersen aşağıda bağlayacağın AI uygulamasında da konuşabilirsin.

macOS ya da Linux'ta:

```bash
curl -fsSL https://raw.githubusercontent.com/poyrazavsever/mentor-agent/main/install.sh | sh -s -- --lang tr
```

Windows'ta, PowerShell içinde:

```powershell
irm https://raw.githubusercontent.com/poyrazavsever/mentor-agent/main/install.ps1 | iex
```

Birkaç soru sorar; emin olmadığında Enter'a bas. Ev klasöründeki `life-mentor` klasörüne kurar ve sunucuyu başlatır. Sunucu, sen oturum açınca (Linux'ta makine açılınca) ve çökerse kendiliğinden yeniden başlar. Sonunda bir adres ve bir parola gösterir. Adresi aç, yoldaşını giydir (seçimlerin kendiliğinden kaydedilir), sonra **Kütüphaneye geç**'e bas. Kurulumu yeniden çalıştırmanın zararı olmaz.

Sonrası için üç komut. Windows'ta `mentor-agent` yerine, `life-mentor` klasöründe `npm run cli --` yaz.

```bash
mentor-agent status     # her şey yolunda mı?
mentor-agent update     # en yeni sürümü al; burada çalışmazsa eskisi geri gelir
mentor-agent backup connect
```

`mentor-agent` bulunamazsa kurulumun sonunda yazan satırı çalıştır ve yeni bir terminal aç.

Son komut, notlarının bir kopyasını özel bir GitHub reposunda tutar; bkz. [yedek](backup.tr.md). Node.js'in ya da klasörün yerini değiştirdiysen `mentor-agent service install` komutunu yeniden çalıştır. `mentor-agent service uninstall` sunucuyu tamamen durdurur.

<details>
<summary>Elle kurulum, kendiliğinden başlayan sunucu olmadan</summary>

```bash
git clone https://github.com/poyrazavsever/mentor-agent.git
cd mentor-agent
npm install
npm run build
npm run cli -- init ./vaults/personal --lang tr
npm run cli -- doctor
```

`init`, başlangıç vault'unu `vaults/personal` içine kopyalar ve yanına bilgisayarının saat dilimiyle `life-mentor.config.json` yazar. `doctor` komutu `"ok": true` demeli. `npm run cli -- setup` bunu daha sonra tam kuruluma çevirir.

</details>

Notların `~/life-mentor/vaults/personal` içinde. [Obsidian](https://obsidian.md) kullanıyorsan bu klasörü vault olarak aç. Herhangi bir Markdown düzenleyicisi de olur.

Yoldaşınla kütüphanede hemen konuşabilirsin: [ilk konuşman](#ilk-konuşman) bölümüne geç. Aynı hafızayı başka bir AI uygulamasında da kullanmak için onu bağla. Bu komut, yapıştıracağın ayarı senin bilgisayarının yollarıyla yazar:

```bash
mentor-agent connect claude-desktop    # ya da claude-code, codex, cursor, vscode, windsurf, gemini-cli
```

Yazan yönergeyi uygula (Claude Desktop: bloğu ayar dosyasına ekle ve uygulamayı yeniden başlat; Claude Code: yazan `claude mcp add` komutunu çalıştır). Sonra [ilk konuşmana](#ilk-konuşman) geç.

## B. Uzaktan erişim

Claude.ai ve ChatGPT buluttan, HTTPS ile bağlanır. Bu yüzden Mentor Agent'a herkese açık bir adresten ulaşılabilmeli ve OAuth ile giriş yapabilmelisin. Bir alan adı gerekir. Kendi bilgisayarından yayınlamanın en kolay yolu [Cloudflare Tunnel](remote.tr.md); küçük bir sunucu da olur. İkisinde de AI'ın kullandığı sürece o makine açık olmalı.

Docker, Node.js 22 ya da üstü ve Git gerekir.

1. **Kodu ve bir vault al.**

   ```bash
   git clone https://github.com/poyrazavsever/mentor-agent.git
   cd mentor-agent
   npm install && npm run build
   npm run cli -- init ./vaults/personal --lang tr
   cp life-mentor.config.docker.example.json life-mentor.config.json
   ```

   Docker ayarı, vault'u kapsayıcının içinde `/vaults/personal` olarak gösterir ve durumu bir birimde (volume) tutar.

2. **Bir sahip parolası (owner secret) seç.** Bir AI uygulaması bağlarken bir kez yazdığın paroladır; böylece yalnızca sen izin verebilirsin. Uzun ve rastgele olsun:

   ```bash
   node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
   ```

3. **`compose.yaml` yanında `.env` dosyası oluştur** ve adresinle bu parolayı yaz. Dosya Git'e girmesin; zaten yok sayılıyor.

   ```bash
   LIFE_MENTOR_PUBLIC_URL=https://life-mentor.example.com
   LIFE_MENTOR_OWNER_SECRET=<2. adımdaki parola>
   ```

4. **Sunucuyu başlat.** İmaj bu koddan derlenir:

   ```bash
   docker compose up -d --build
   ```

   `0.2.0-beta.0` sonrasında yeni bir sürüm çıkınca `docker compose pull` ve ardından `docker compose up -d` derlemeyi atlar. Linux'ta, yazdığı notları düzenleyebilmek için `.env` dosyasına kullanıcı ve grup numaranı da ekle (`LIFE_MENTOR_UID`, `LIFE_MENTOR_GID`; `id -u` ve `id -g` gösterir).

5. **3. adımdaki adreste yayınla.** [Cloudflare Tunnel](remote.tr.md) ya da HTTPS'i karşılayıp `127.0.0.1:8787` adresine ileten bir ters vekil kullan. Önüne Cloudflare Access koyma; kapı, Mentor Agent'ın kendi girişidir.

6. **Bir şey bağlamadan önce denetle:**

   ```bash
   npm run cli -- check-remote https://life-mentor.example.com
   ```

   Her satır `PASS` demeli. Geçemeyen satır neyin düzeltileceğini söyler.

7. **AI uygulamanı bağla.**
   - **Claude.ai:** Settings, Connectors, özel bağlayıcı ekle ve `https://life-mentor.example.com/mcp` yaz.
   - **ChatGPT:** ayarlarda Apps (Connectors) bölümünü bul, geliştirici modunu aç, aynı adresle ve OAuth girişiyle bir bağlayıcı oluştur. ChatGPT henüz uçtan uca denenmedi; bağlanamazsa gösterdiği hatayla [bir issue aç](https://github.com/poyrazavsever/mentor-agent/issues).

   İki üründe de menü adları zaman zaman değişir; "custom connector" ya da "developer mode" ara.

   Tarayıcında Mentor Agent'ın izin sayfası açılır. Uygulamanın adına bak, neler yapabileceğini seç (vault'unu güncel tutabilsin diye not yazma izni açık kalsın, hangi vault'ları göreceğini de seç), **sahip parolanı** yaz ve onayla.

Artık [ilk konuşmana](#ilk-konuşman) hazırsın.

## Yoldaşını giydir

Sunucunun bir stüdyosu var: orada yoldaşını giydirir, adını koyar, nasıl konuşacağını ve ne için olduğunu seçersin. Sunucunun adresinde `/studio` sayfasını aç (`https://…/studio`) ve `.env` içindeki sahip parolasıyla giriş yap.

Kendi bilgisayarında `http://localhost:8787/studio` adresini aç ve kurulumun gösterdiği parolayı kullan; bu, `~/life-mentor/.env` içindeki `LIFE_MENTOR_API_TOKEN` değeridir. Elle kurduysan oraya uzun ve rastgele bir değer yaz ve sunucuyu `npm run dev:http` ile başlat.

Bunu atlayıp sonra dönebilirsin. Yoldaşın onsuz da çalışır.

## Kütüphaneyi gez

`/room` adresi **Bugün** ekranını açar. Yeni başladıysan **İlk görüşmeyi başlat** ile hedefini ve ayırabileceğin süreyi belirle. **Hedefler** ile odak değiştir. **Liste** görünümünde Tab ve Enter ile bir aşamaya geçebilir, **Kaydı aç** ile son denemenin kaynağını okuyabilirsin. **Haftalık planı aç** ile sürelerini güncelle.

Üstteki **Kütüphane** düğmesiyle klasik görünüme geç (`/room/#/library`). Soldan sağa gezdiğin bir odadır: ok tuşlarıyla, fare tekerleğiyle, sürükleyerek ya da alttaki haritayla ilerlersin. Hayatının her alanının bir kitaplığı var, her not bir kitap ve içi doldukça kalınlaşıyor; günlükler ay ay ciltlenir. Kitap, kitap gibi açılır: sayfaları oklarla, ok tuşlarıyla ya da kaydırarak çevirirsin. Her kitabı açıp arayabilir, kimin hangi kaynaktan yazdığını görebilir, kitaplar arasındaki bağlantıları izleyebilirsin. Bir agent bir şey yazınca yoldaşın kitabı gözünün önünde rafa taşır. Bir tabela sıradaki toplantıyı gösterir; başlatmak için tıkla.

**Değişiklikler**, agent'ların yazdıklarını satır satır gösterir ve bir kitaptaki son değişikliği geri alabilir. Dil, sayfa sesi ve çıkış **Ayarlar** içindedir. Notlar burada yalnızca okunur; Obsidian'da ya da başka bir düzenleyicide değiştirirsin. Kilitli kitaplar, agent'ların hiç açamadığı ya da yalnızca senin izninle açabildiği notlardır.

**Harita**, kitaplarını ve aralarındaki bağlantıları gösterir. Bir kitaba tıklayınca nelere bağlı olduğunu görür, zinciri takip edersin; haritanın yanındaki liste aynısını klavyeyle yapar. Açık bir kitaptaki **Haritada göster** o kitaptan başlar.

## Yoldaşın kütüphanede cevap versin

Yoldaşın seninle kütüphanede konuşabilir: tanışma, günlük ve haftalık toplantılar ve aradaki her şey. Kendi aboneliğinle Claude Code veya Codex’i, Google API anahtarıyla [Gemini veya Antigravity SDK’yı](quickstart.tr.md#google) seçebilirsin.

1. Sunucunun çalıştığı makineye [Claude Code](https://code.claude.com/docs) ya da [Codex](https://developers.openai.com/codex/cli) kur ve aynı kullanıcıyla giriş yap (`claude auth login` ya da `codex login`). Sonra kütüphanede **Tanışalım**'a basıp oradan seçebilir ya da sonraki adımla devam edebilirsin.
2. Kurulumda zaten seçtiysen yalnızca son satır gerekir. O satır, programı bulabilsin diye sunucuyu da yeniden başlatır:

   ```bash
   mentor-agent agent set claude    # ya da codex; "off" kaldırır
   mentor-agent agent status
   mentor-agent service install
   ```

   Yeni bir vault için tek adımda: `npm run cli -- init ./vaults/personal --lang tr --agent claude`.
3. `/room` sayfasını aç ve **Tanışalım**'a bas. İstediğin yerde durup başka bir gün, başka bir cihazda devam edebilirsin.

Yoldaşın konuştuklarınızı sormadan yazar. Yazdığı her şey **Değişiklikler** altında görünür ve yeni kitaplar dahil geri alınabilir. Kabuğa ya da bilgisayardaki dosyalara erişemez, kısıtlı notları açamaz.

Ayarlar config içinde `agent` altındadır: `dailyTurns` (günlük cevap sayısı, varsayılan 80), `tidyTime` (gelen kutusunu ayırıp bağlantıları onardığı saat, varsayılan `05:00`; kapatmak için satırı sil), `model`, `command` (bulunamazsa programın yolu; Windows'ta npm'in kurduğu `.cmd` değil, `.exe` olmalı), `web` ve `vaults`. Abonelik yerine API anahtarıyla ödemek için `LIFE_MENTOR_AGENT_API_KEY` tanımla. Docker imajında iki program da yoktur; istediğini kendin kurarsın, bkz. [kendi sunucunda çalıştırma](self-hosting.tr.md#kapsayıcıda-agent).

### Google

**Antigravity veya Gemini CLI içinden bağlanmak** için `npm run cli -- connect antigravity --vaults personal:read` ya da `npm run cli -- connect gemini --vaults personal:read` çalıştır. Çıktıdaki JSON kaydını gösterilen dosyanın `mcpServers` bölümüne ekle. Yazma yetkisi vermek istersen `personal:write` kullan.

**Kütüphanede sesli veya yazılı sohbet** için sunucuda `LIFE_MENTOR_GEMINI_API_KEY` tanımla. Gemini için `npm run cli -- agent set gemini` çalıştır. Antigravity için önce [Python ortamını kur](clients.md#google-agents), ardından `npm run cli -- agent set antigravity` çalıştır. Sunucuyu yeniden başlat. Anahtarı Git’e ekleme. İki seçenek de Google API kullanır. Sohbet, araçların getirdiği notlar ve zamanlanmış düzenleme içeriği Google’a gider, ücret doğabilir. Otomatik oturum özeti bağlantıları Claude Code ve Codex ile sınırlıdır.

### Sohbet sayfası, dosyalar ve internet araması

Sohbet tüm sayfayı kaplar. Toplantılar ve önceki konuşmalar yanda durur, **Yeni konuşma** baştan başlatır; konuşmalar 30 gün saklanır. Claude Code, Codex, Gemini ve Antigravity ile aynı şekilde çalışır.

- **Dosyalar:** **+** düğmesine bas, yapıştır ya da sayfaya bırak; bir seferde en fazla 5 dosya: görsel ve PDF (her biri 10 MB), Markdown, CSV veya kod gibi metin dosyaları (her biri 400 KB), toplam 14 MB. Codex PDF'in görsellerini değil, metnini alır. Dosya konuşmasıyla birlikte durur, vault'una eklenmez; saklamak istediğini yoldaşına yazdır.
- **Klasörler:** **+** altındaki **Klasör**, klasörün metin dosyalarını tek parça olarak gönderir (en fazla 200 dosya, yaklaşık 380 KB). Derlenmiş, kurulmuş ve gizli dosyalar ile genellikle anahtar ya da parola tutan dosyalar dışarıda kalır.
- **Notlar ve komutlar:** `@` ile bir nota değinirsin, yoldaşın cevap vermeden önce onu okur. Mesajın başına yazılan `/` yapabileceklerini listeler.
- **Model:** Programın adının yazdığı düğme, sunduğu modelleri gösterir. Seçim konuşmalar için geçerlidir; arka plandaki düzenleme config'teki modeli kullanır.
- **İnternet:** Dünya düğmesi internet aramasını açıp kapatır. Yoldaşın kaynaklarını söyler. Aramalar AI sağlayıcına gider ve planından ya da API ücretinden düşer. Aramayı tümden kapatmak için config içinde `agent` altına `"web": false` yaz.

### Konuşarak yaz

Yazı alanının yanındaki mikrofona bas ve konuş. Söylediklerin, arada duraklasan da, konuştukça alana yazılır. Dinlerken onay işaretine veya mikrofona basıp dikteyi bitir. Yazıyı kontrol et ve **Gönder** ile gönder. Fiziksel klavyede Enter da aynı işi yapar. İzin reddedilirse **Yazarak devam et** ile metni düzenleyebilirsin. Yoldaşın yazarak cevap verir. Yazmaya başlayınca, sayfadan ayrılınca ya da bir süre konuşmayınca dinleme kendiliğinden de durur.

- **Senin sesin:** Konuşmayı yazıya tarayıcı çevirir. Chrome ve Edge bunun için sesi kendi şirketlerinin sunucularına gönderir. Mentor Agent'a yalnızca yazı gelir, elle yazdığın bir mesaj gibi. Firefox dinleyemediği için orada mikrofon görünmez.
- **Daha iyisi, kendi sunucunda:** Bir kez `mentor-agent speech install` çalıştır. Söylediklerini artık kendi sunucun yazar, Türkçe cümledeki İngilizce sözcükleri tanır ve odalarındaki adları bilir. Ses başka bir yere gitmez ve saklanmaz; Firefox'ta da çalışır. Bkz. [sunucunda ses tanıma](self-hosting.tr.md#ses-tanıma).
- **Telefonda ya da başka bir bilgisayarda:** Tarayıcılar mikrofona yalnızca https üzerinden izin verir; [uzak adresini](remote.tr.md) kullan. Sunucunun çalıştığı bilgisayarda `http://localhost:8787` yeterlidir.

### Sohbete başka bir cihazdan devam et

**Bugün** ekranında bir konu odası önerildiyse sohbet ve mikrofon o odada açılır. Sohbetin üstünden ilgili aşamaya, son kanıta ve varsa tekrara geç. **Oda sohbetine dön** aynı konuşmayı açar.

Gönderilmemiş metin, tarayıcı izin verirse sekmenin oturum depolamasında tutulur. Yenileyince aynı konuşmayı aç. Oturumdan çıkınca bu sekmedeki taslaklar temizlenir. Diğer cihazda sürdürmek için **Taslağı eşitle** seçeneğine bas ve aynı sunucuda aynı konuşmayı aç. Henüz mesaj göndermediysen **Yeni konuşma** seçeneğini kullan. Yalnızca metin eşitlenir. Ekleri diğer cihazda tekrar seç.

İki cihazdaki değişiklikler çakışırsa kendi metnin korunur. **Sunucudakini aç** yerel metni değiştirir. Paylaşılan taslağı kaldırmak için alanı boşaltıp yeniden eşitle. Mesaj onayı kaybolursa aynı metni değiştirmeden tekrar gönder. Gönderimin kimliği korunur.

## Diğer işlerini getir

Kütüphanede **Bağlantılar** altında **Bilgisayar bağla**'ya bas ve gösterdiği komutu o bilgisayarda çalıştır. Bundan sonra oradaki her Claude Code ya da Codex oturumu kütüphaneye kısa bir not bırakır. Ayrıntılar: [diğer oturumlardan hafıza](connections.tr.md).

## İlk konuşman

Kütüphanede **Tanışalım**'a bas. Başka bir AI uygulamasında şunu söyle:

> Mentor Agent vault'umu kur.

AI, tanışma yöntemini açar ve seninle görüşür. On beş ila otuz dakika sürer:

- Bir seferde birbiriyle ilgili iki üç soru sorar; dağınık, sesli not gibi cevapları istediğin sırayla ve kendi dilinde kabul eder.
- Rollerini ve sorumluluklarını, kısa, orta ve uzun vadeli hedeflerini, süren projelerini, ne zaman uygun olduğunu, iyi ve kötü bir günün nasıl geçtiğini ve neyin gizli kalacağını konuşur.
- Planlama yöntemleri önerir (temalı günler, zaman blokları, günün üç işi ya da en az düzen); seçer ya da karıştırırsın. Hiçbiri dayatılmaz.
- Bilmediğin ya da söylemek istemediğin şey boş kalır. Tarih ya da sayı uydurmaz.
- Sonunda bütün haritayı bir kez gösterir, bir onay ister ve sonra hepsini yazar.

Kütüphanede ise onay beklemez: konuştukça kitaplar raflara gelir. Yanlış yazılan bir şeyi **Değişiklikler** altından geri al.

## Sonraki her gün

Toplantı başlatmadan planına bakmak için `mentor-agent today` çalıştır. Günün odağını, tampon sonrası planlanabilir dakikayı, görevleri, aktif mentorlukların sonraki adımını ve zamanı gelen tekrarları görürsün. Süre günlük üst sınırdır, harcadığın zamanı düşmez. Bağlı bir sohbette “Bugünkü planımı ve tekrarlarımı mentor_today ile göster” diyebilirsin.

Bir konu odasında **Yol haritası** sayfasını aç. Boş bir yolda ortak hedefi ve SQL veya İngilizce görevini seç. Yardım almadan yanıtla, emin olmadığın alanı boş bırak. Önerilen adımı incele ve yolu kaydet. **Bu haftaya ekle** ile süreyi ayırabilirsin. Diğer konular için mentörden hedefe özel görev iste. [İstemci örnekleri](agent-integration.md#learning-paths)

Tek hedefe odaklanmak için `mentor-agent context --vault personal --goal goals/interview.md` komutundaki yolu kendi hedef notunun yoluyla değiştir. Aynı kapsamı MCP ve REST üzerinden `goalPath` ile seçebilirsin. [Bağlam ayrıntıları](agent-integration.md#session-context)

**Bu hafta** üzerinden sabah planını, günlük veya haftalık değerlendirmeyi aç. **Taslağı kaydet** ile daha sonra başka bir istemciden devam edebilirsin. Akşam seçtiğin sonraki adım sabah **Bugün** bölümüne gelir. Haftalık değerlendirmede açık işleri, gerçekleşen süreyi ve tekrarları incele. **Gelecek haftaya ekle** önerilen çalışmayı takvime kaydeder. **Görüşmeyi tamamla** görüşmeyi ayrıca kapatır. [Görüşme komutları](agent-integration.md#resuming-a-meeting)

**Beceri** bölümünde bağımsız görevi aç. SQL için sorgunu yazıp **Sorguyu sına** düğmesine bas. 4/5 alırsan hatalı kontrolü görüp yeni bir örnek çözebilirsin. Dersi **İşlendi** olarak kapatsan da beceri açık kalır. 5/5 alınca ilk tekrar ertesi gün **Bugün** bölümüne gelir. Diğer konularda çalışmanı sohbette paylaş ve mentörle beş ölçüt belirle. **Beyan** yalnızca not tutar. [Test biçimi ve tekrarlar](agent-integration.md#independent-work-and-retention)

**Bu hafta** düğmesinden ilk görüşmeye başla. Sonucu, başlangıç düzeyini, süreyi ve görüşme sıklığını ayrı ayrı kaydedebilirsin. Müsait olduğun saatleri ekle, tamponu dakika olarak belirle ve çalışmayı hem hedefe hem odaya bağla. Bir zamanı iptal edersen plan korunur. Kısaltma veya erteleme kararını sen verirsin. [Komutlar ve örnek kayıt](agent-integration.md#shared-week)

Sohbette bir mesajın altındaki **Plana kaydet** ile hedef, karar, kullanıcı beyanı veya mentör yorumu seç. Metni kısaltıp ilgili hedefi bağla. Önizlemeden sonra kaydet. Hedefin sonucunu değiştirirken eski ve yeni metni karşılaştır. Git geçmişi açıkken değişikliği geri alabilirsin. [CLI ve MCP örneği](agent-integration.md#shared-plan)

- **Akşam:** kütüphanede **Günlük değerlendirme** tabelasına tıkla ve **Başla**'ya bas. Başka bir AI uygulamasında "Günlük değerlendirmeyi yapalım" de. Yaklaşık on beş dakikada günün nasıl geçtiğini kaydeder, bitirdiklerini işaretler ve yarının odağını belirler.
- **Sabah (istersen):** "Günümü planla" de.
- **Haftada bir:** "Haftalık değerlendirmeyi yapalım" de. Haftayı gerçekte gösterdiğin kapasiteyle karşılaştırır ve gelecek haftanın sözlerini belirler.
- **Her zaman:** "X'e ne zaman ve neden karar verdim?" ya da "Pebble projesi ne durumda?" diye sor. Cevaplar geldikleri notu gösterir.

Mentor Agent, kütüphanede de kendiliğinden konuşma başlatmaz: toplantı sen Başla'ya basınca başlar. Seçtiğin saatte dürtülmek istersen [hatırlatmaları](notifications.tr.md) aç.

## Bir şey çalışmazsa

- **Bağlayıcı bağlanamıyor.** `check-remote` çalıştır ve geçemeyen ilk satırı düzelt. En sık nedenler: HTTPS olmayan adres, çalışmayan tünel ve yazdığın adresten farklı bir `LIFE_MENTOR_PUBLIC_URL`.
- **İzin sayfası parolayı kabul etmiyor.** Bir adresten beş yanlış deneme, 15 dakika kilitler. Parolayı `.env` dosyasından fazladan boşluk olmadan kopyala.
- **AI kurulum akışını izlemiyor.** Talimatlarına (Claude projesinin talimatları, `CLAUDE.md` ya da `AGENTS.md`) bir satır ekle: "For planning, daily circles, and reviews, use the life-mentor server and call `skill_get` first."
- **Hiçbir şey yazılmıyor.** Bir rota onayını isteyebilir; AI bir önizleme gösterip sorar. Evet de ya da sormadan neler yapabileceğini önceden söyle (bunu Yöntem notuna kaydeder).
- **Yazılanları gör.** Her yazma, durum klasöründeki `audit.jsonl` dosyasına kaydedilir (`.life-mentor-data/` ya da Docker'da durum birimi). `init` ile kurulan vault her yazmayı commit olarak da tutar (config içinde `"history": "git"`); değişiklikleri kütüphanede ya da `npm run cli -- undo <requestId>` ile karşılaştırıp geri alabilirsin.

## Sonra nereye?

[Uzaktan erişim](remote.tr.md) · [Hatırlatmalar](notifications.tr.md) · [Kendi sunucunda çalıştırma](self-hosting.tr.md) · İngilizce: [uygulama bağlama](clients.md), [güvenlik modeli](security-model.md), [birden fazla vault](hub.md)
