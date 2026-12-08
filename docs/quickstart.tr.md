[English](quickstart.md) | **Türkçe**

# Hızlı başlangıç

Life Kernel, hâlihazırda konuştuğunuz yapay zekâya okuyabileceği ve güncelleyebileceği bir bellek kazandırır: kontrolü sizde olan Markdown notlarından oluşan bir klasör. Bir kez kurun, ardından her akşam yaklaşık on beş dakikanızı ayırıp yapay zekânıza günün nasıl geçtiğini anlatın; o da günü kaydeder, yarını planlar ve verdiğiniz kararların izini tutar.

Yapay zekâyı kullanım şeklinize uygun yolu seçin:

| Kullandığınız araç | Yol | Süre |
| --- | --- | --- |
| Claude Desktop, Claude Code, Codex, Cursor, VS Code, Windsurf veya Gemini CLI | [A. Bilgisayarınızda](#a-bilgisayarınızda) | yaklaşık 5 dakika |
| Tarayıcıda veya telefon uygulamasında Claude.ai ya da ChatGPT | [B. İnternetten erişilebilir](#b-internetten-erişilebilir) | tek seferlik yaklaşık 30 dakika |

Her iki yol da aynı vault'u, aynı becerileri (skills) ve aynı ilk konuşmayı kullanır.

## A. Bilgisayarınızda

[Node.js](https://nodejs.org) 22 veya daha yeni bir sürümüne ve Git'e ihtiyacınız var.

```bash
git clone https://github.com/poyrazavsever/Life-Kernel.git
cd Life-Kernel
npm install
npm run build
npm run cli -- init ./vaults/personal
npm run cli -- doctor
```

`init`, `vaults/personal` içine bir başlangıç vault'u kopyalar ve yanına bilgisayarınızın saat dilimiyle `lifekernel.config.json` dosyasını yazar. `doctor` komutu `"ok": true` bildirmelidir.

Kullanıyorsanız `vaults/personal` klasörünü [Obsidian](https://obsidian.md) içinde bir vault olarak açın. Herhangi bir Markdown editörü de çalışır.

Yapay zekâ istemcinizi bağlayın. Bu komut, makineniz için doğru yollarla birlikte yapıştırmanız gereken tam ayarı yazdırır:

```bash
npm run cli -- connect claude-desktop    # or claude-code, codex, cursor, vscode, windsurf, gemini-cli
```

Yazdırılan talimatı izleyin (Claude Desktop: bloğu yapılandırma dosyasına birleştirin ve uygulamayı yeniden başlatın; Claude Code: yazdırılan `claude mcp add` komutunu çalıştırın). Ardından [ilk konuşmanız](#ilk-konuşmanız) bölümüne geçin.

## B. İnternetten erişilebilir

Claude.ai ve ChatGPT buluttan HTTPS üzerinden bağlanır; bu nedenle Life Kernel'ın herkese açık bir adresten erişilebilir olması ve OAuth ile oturum açtırması gerekir. Bir alan adına (domain) ihtiyacınız vardır. Kendi bilgisayarınızdan bir servisi yayınlamanın en kolay yolu [Cloudflare Tunnel](remote.md#run-it-from-your-own-computer-with-a-cloudflare-tunnel) kullanmaktır; küçük bir sunucu da işe yarar. Her iki durumda da yapay zekânız kullanırken bilgisayarın veya sunucunun açık olması gerekir.

Docker, Node.js 22 veya daha yeni bir sürüm ve Git'e ihtiyacınız var.

1. **Kodu ve bir vault'u edinin.**

   ```bash
   git clone https://github.com/poyrazavsever/Life-Kernel.git
   cd Life-Kernel
   npm install && npm run build
   npm run cli -- init ./vaults/personal
   cp lifekernel.config.docker.example.json lifekernel.config.json
   ```

   Docker yapılandırması vault'u konteyner içinde `/vaults/personal` yoluna bağlar ve durum verilerini bir volume içinde tutar.

2. **Bir sahip gizli anahtarı (owner secret) belirleyin.** Bu, bir yapay zekâ uygulamasını bağlarken bir kez gireceğiniz paroladır; böylece yalnızca siz yetki verebilirsiniz. Uzun ve rastgele bir değer oluşturun:

   ```bash
   node -e "console.log(require('crypto').randomBytes(24).toString('base64url'))"
   ```

3. **`compose.yaml` yanına `.env` dosyasını oluşturun** ve adresiniz ile bu gizli anahtarı ekleyin. Bu dosyayı Git dışında tutun; zaten yoksayılanlar arasındadır.

   ```bash
   LIFEKERNEL_PUBLIC_URL=https://lifekernel.example.com
   LIFEKERNEL_OWNER_SECRET=<the secret from step 2>
   ```

4. **Sunucuyu** yayınlanmış imajdan başlatın:

   ```bash
   docker compose pull
   docker compose up -d
   ```

   Bunun yerine yerel koddan derlemek için `docker compose up -d --build` kullanın. Linux'ta, yazılan notların sizin tarafınızdan düzenlenebilir kalması için `.env` dosyasına kullanıcı ve grup kimliklerinizi de (`id -u` ve `id -g` çıktılarından `LIFEKERNEL_UID`, `LIFEKERNEL_GID`) ekleyin.

5. **Servisi yayınlayın:** 3. adımdaki adreste, HTTPS sonlandırması yapıp `127.0.0.1:8787` adresine yönlendiren bir [Cloudflare Tunnel](remote.md#run-it-from-your-own-computer-with-a-cloudflare-tunnel) veya ters vekil sunucu (reverse proxy) kullanın. Önüne Cloudflare Access koymayın; erişim kapısı Life Kernel'ın kendi oturum açma ekranıdır.

6. **Herhangi bir şey bağlamadan önce kontrol edin:**

   ```bash
   npm run cli -- check-remote https://lifekernel.example.com
   ```

   Her satır `PASS` yazmalıdır. Başarısız olan satır neyi düzeltmeniz gerektiğini söyler.

7. **Yapay zekâ uygulamanızı bağlayın.**
   - **Claude.ai:** Settings, Connectors bölümüne gidin, özel bir bağlayıcı (custom connector) ekleyin ve `https://lifekernel.example.com/mcp` adresini girin.
   - **ChatGPT:** Settings içinde Apps (Connectors) bölümünü bulun ve developer mode'u açın, ardından aynı URL ve OAuth oturum açma ile bir bağlayıcı oluşturun. ChatGPT henüz uçtan uca doğrulanmamıştır; bağlanamazsa gösterdiği hatayla birlikte [bir issue açın](https://github.com/poyrazavsever/Life-Kernel/issues).

   Her iki üründeki menü adları zaman zaman değişebilir; "custom connector" veya "developer mode" ifadelerini arayın.

   Ardından tarayıcınız Life Kernel'ın onay sayfasını açar. Uygulamanın adını kontrol edin, neler yapabileceğini seçin (vault'unuzu güncel tutabilmesi için "Allow writing notes" seçeneğini açık bırakın ve hangi vault'ları görebileceğini seçin), **owner secret** değerinizi yazın ve onaylayın.

Artık [ilk konuşmanız](#ilk-konuşmanız) için hazırsınız.

## İlk konuşmanız

Şunu söyleyin:

> Set up my Life Kernel vault.

Asistan ilk kurulum (onboarding) becerisini yükler ve sizinle bir görüşme yapar. On beş ila otuz dakika sürmesini bekleyin:

- Bir seferde birbiriyle ilişkili iki veya üç soru sorar ve kendi dilinizde, herhangi bir sırayla verilmiş dağınık, sesli not tarzı yanıtları kabul eder.
- Rollerinizi ve sorumluluklarınızı; kısa, orta ve uzun vadeli hedeflerinizi; mevcut projelerinizi; ne zaman müsait olduğunuzu; iyi ve kötü bir günün nasıl göründüğünü ve nelerin gizli kalmasını istediğinizi kapsar.
- Planlama yöntemleri (temalı günler, zaman blokları, günlük ilk üç veya minimal ritim) sunar ve seçmenize ya da karıştırmanıza olanak tanır. Hiçbir şey dayatılmaz.
- Bilmediğiniz veya söylemek istemediğiniz her şey boş kalır. Tarih veya sayı uydurmaz.
- Sonunda tüm haritayı bir kez size gösterir, tek bir onay ister ve ardından her şeyi yazar.

## Ondan sonraki her gün

- **Akşam:** "Günlük çemberi yapalım." (veya İngilizce: "Let's do the circle.") deyin. Yaklaşık on beş dakikada günün nasıl geçtiğini kaydeder, bitirdiklerinizi işaretler ve yarının odağını belirler.
- **Sabah (isteğe bağlı):** "Günümü planla." (veya "Plan my day.") deyin.
- **Haftada bir kez:** "Haftalık değerlendirmeyi yapalım." (veya "Let's do the weekly review.") deyin. Haftayı fiilen ortaya koyduğunuz kapasiteyle karşılaştırır ve gelecek haftanın taahhütlerini belirler.
- **Herhangi bir zamanda:** "X kararını ne zaman ve neden verdim?" veya "Pebble projesi ne durumda?" diye sorun. Yanıtlar geldikleri nota atıf yapar.

Life Kernel hiçbir zaman kendi kendine bir konuşma başlatmaz. Seçtiğiniz saatte bir hatırlatma almak isterseniz [hatırlatıcıları](notifications.md) açın.

## Bir şey çalışmazsa

- **Bağlayıcı (connector) bağlanamıyor.** `check-remote` komutunu çalıştırın ve ilk başarısız satırı düzeltin. En yaygın nedenler HTTPS olmayan bir adres, çalışmayan bir tünel ve girdiğiniz adresten farklı bir `LIFEKERNEL_PUBLIC_URL` değeridir.
- **Onay sayfası gizli anahtarı reddediyor.** Tek bir adresten beş yanlış deneme 15 dakika boyunca erişimi kilitler. Gizli anahtarı `.env` dosyasından fazladan boşluk olmadan kopyalayın.
- **Asistan kurulum akışını izlemiyor.** Talimatlarına (bir Claude projesinin talimatları, `CLAUDE.md` veya `AGENTS.md`) tek bir satır ekleyin: "For planning, daily circles, and reviews, use the lifekernel server and call `skill_get` first."
- **Hiçbir şey yazılmıyor.** Bir rota onayınızı gerektiriyor olabilir; asistan bir önizleme gösterir ve sorar. Evet deyin veya önceden sormadan neler yapabileceğini söyleyin (bunu Method notunuza kaydeder).
- **Nelerin yazıldığını görün.** Her yazma işlemi durum klasöründeki (`.lifekernel-data/` veya Docker altında state volume) `audit.jsonl` dosyasına kaydedilir. Vault bir Git deposuysa ve yapılandırmasında `"history": "git"` ayarlıysa her yazma işlemi aynı zamanda bir commit olur ve `npm run cli -- undo <requestId>` komutu işlemi geri alır.

## Sırada ne var

[İstemcileri bağlama](clients.md) · [Uzak mod](remote.md) · [Hatırlatıcılar ve yakalama](notifications.md) · [Kendi sunucunuzda barındırma](self-hosting.md) · [Güvenlik modeli](security-model.md) · [Tek merkezde kişisel, startup ve iş vault'ları](hub.md)
