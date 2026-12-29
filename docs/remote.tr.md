# ChatGPT ve Claude.ai için uzak mod
*[English](remote.md)*

ChatGPT ve Claude.ai bir MCP sunucusuna HTTPS üzerinden bağlanır ve OAuth ile giriş yapar. Claude Desktop, Claude Code ve Codex için buna gerek yok; [yerel stdio](clients.md) kullan.

Life Mentor Agent küçük, tek kullanıcılı bir OAuth 2.1 yetkilendirme sunucusu içerir. Dinamik istemci kaydını, PKCE'yi (S256), kısa ömürlü erişim token'larını, dönen yenileme token'larını ve sahip parolası (owner secret) isteyen bir onay sayfasını destekler. Çok kullanıcılı bir sistem değildir.

> [!NOTE]
> OAuth akışı, istemci rolünü oynayan otomatik testlerle sınanır; bunların arasında HTTP üzerinden bağlanan gerçek bir MCP istemcisi de vardır. Claude.ai ile canlı kullanıldı; ChatGPT henüz doğrulanmadı. Bu ürünler bağlayıcı ekranlarını ve koşullarını değiştiriyor. Bağlantı başarısız olursa önce denetim günlüğüne ve sunucu çıktısına bak, sonra istemcinin verdiği hatayla bir issue aç.

## Neler gerekir

- Küçük bir sunucu (1 GB yeter) ve ona yönlenen bir alan adı.
- TLS. Sunucu düz HTTP dinler ve HTTPS'i bir ters vekilin sonlandırmasını bekler.
- Docker (yayımlanmış imaj ya da bu kaynak kopyasının derlemesi) veya Node.js 22.

## Ayarla

1. `life-mentor.config.docker.example.json` dosyasını `life-mentor.config.json` adıyla kopyala. Bu dosya vault'u `/vaults/personal` yoluna eşler ve durumu `/state` içinde tutar.
2. `compose.yaml` dosyasının yanında `.env` oluştur:

   ```bash
   LIFE_MENTOR_PUBLIC_URL=https://memory.example.com
   LIFE_MENTOR_OWNER_SECRET=<a long random passphrase, at least 20 characters>
   # Optional static token for trusted clients such as Claude Code:
   LIFE_MENTOR_API_TOKEN=<a long random token, at least 24 characters>
   ```

   `LIFE_MENTOR_PUBLIC_URL` yalnızca origin'dir (yol olmadan). Parolayı ve token'ı Git'e koyma.
3. Sunucuyu başlat, sonra önüne ters vekili koy:

   ```bash
   docker compose up -d --build
   ```

   Bu komut elindeki kaynak kopyasını derler. `0.2.0-beta.0` sürümünden yenisi çıktıktan sonra `docker compose pull` ve ardından `docker compose up -d` derlemeyi atlar.

   Caddy için [deploy/Caddyfile.example](../deploy/Caddyfile.example) dosyasını kullan ya da `127.0.0.1:8787` adresine yönlendiren, `Host` ve `X-Forwarded-*` başlıklarını ileten herhangi bir vekil kullan.
4. Dışarıdan kontrol et:

   ```bash
   curl https://memory.example.com/health
   curl https://memory.example.com/.well-known/oauth-protected-resource/mcp
   ```

## Cloudflare Tunnel ile kendi bilgisayarından çalıştır

Uzak modu denemek için sunucuya ihtiyacın yok. [Cloudflare Tunnel](https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/), bilgisayarındaki bir portu Cloudflare'de yönettiğin bir alan adının altında HTTPS ile yayınlar; yönlendiricinde bir şey açman gerekmez. ChatGPT veya Claude.ai kullanırken bilgisayarın açık olmalıdır.

1. `cloudflared` kur ve giriş yap: `cloudflared tunnel login`.
2. Tüneli ve DNS kaydını oluştur: `cloudflared tunnel create life-mentor`, ardından `cloudflared tunnel route dns life-mentor life-mentor.example.com`.
3. `~/.cloudflared/config.yml` içinde tüneli sunucuya yönlendir:

   ```yaml
   tunnel: <the tunnel ID that create printed>
   credentials-file: <the path create printed>
   ingress:
     - hostname: life-mentor.example.com
       service: http://127.0.0.1:8787
     - service: http_status:404
   ```
4. Sunucuyu `LIFE_MENTOR_PUBLIC_URL=https://life-mentor.example.com` ve `LIFE_MENTOR_OWNER_SECRET` ayarlı olarak başlat (`npm run dev:http`), sonra tüneli `cloudflared tunnel run life-mentor` ile çalıştır.

Bu alan adının önüne Cloudflare Access koyma: ChatGPT ve Claude.ai orada giriş yapamaz; kapıyı zaten Life Mentor Agent'ın kendi OAuth girişi tutar. Önce önemsediğin notlarda değil, bir test vault'unda dene.

## Bağlanmadan önce kontrol et

```bash
npm run cli -- check-remote https://life-mentor.example.com
```

Bu komut, kullanıcı giriş yapmadan önce ChatGPT ve Claude.ai'ın yaptığı istekleri yapar: HTTPS, `/health`, kaynak meta verisini gösteren 401, OAuth meta verisi (PKCE S256 ile code, yenileme token'ları, dinamik kayıt), her ürünün geri dönüş (callback) URL'siyle birer kayıt ve onay sayfası. Kimlik bilgisi istemez. Her çalıştırma, süresi kendiliğinden dolan iki geçici istemci kaydeder. Başarısız olan satır neyi düzeltmen gerektiğini söyler.

Sunucu bir token ile çalışır hâle geldikten sonra `scripts/remote-smoke.mjs`, giriş sonrasında olanları, önünde ne duruyorsa onun üzerinden kontrol eder:

```bash
LIFE_MENTOR_API_TOKEN=... node scripts/remote-smoke.mjs https://life-mentor.example.com
```

HTTPS üzerinden gerçek bir MCP istemcisi bağlar; talimatları, araçları, prompt'ları ve gecikmeyi kontrol eder, bir oturumu yaklaşık iki dakika boşta tutar (vekiller boştaki bağlantıları keser) ve yanlış token, yanlış origin ve takvim akışı yollarını dener. Telefondan yakalama yolunu da sınamak için `LIFE_MENTOR_CAPTURE_TOKEN` ve `--capture` ekle; etiketli tek bir gelen kutusu kaydı yazar, bu yüzden bir test vault'una yönelt. Token'lar ortam değişkenlerinden okunur ve hiçbir zaman yazdırılmaz.

## Bağlan

MCP URL'si `https://memory.example.com/mcp` olur.

- **Claude.ai:** bu URL ile özel bir bağlayıcı (custom connector) ekle. Claude kendini kaydeder ve Life Mentor Agent onay sayfasını açar.
- **ChatGPT:** geliştirici modunu aç, bu URL ile bir bağlayıcı oluştur ve OAuth'u seç. ChatGPT kendini kaydeder ve onay sayfasını açar.

Onay sayfasında kimin bağlandığını ve tarayıcının nereye döneceğini kontrol et, sahip parolanı yaz ve yazmaya izin verip vermeyeceğini seç. Salt okunur bir bağlantı için yazma kutusunu işaretleme. İstemci bundan sonra sunucuya kendi token'ları olan ayrı bir istemci olarak görünür.

Bağlandıktan sonra "Set up my Life Mentor Agent vault." de. Agent, tanışma yeteneğini (onboarding skill) `skill_get` ile yükler.

## İşletim

- **Tek bir istemciyi iptal et:** bağlayıcıyı istemcide kaldır. Birçok istemci o anda token'larını iptal eder. Etmezse erişim token'ı bir saat içinde biter, ama yenileme token'ı 30 gün kullanılmayana kadar geçerli kalır; emin olmak için hepsini iptal et.
- **Her şeyi iptal et:** durum klasöründen `oauth.json` dosyasını sil ve yeniden başlat; ardından `LIFE_MENTOR_OWNER_SECRET` değerini değiştir.
- **Denetim:** `audit.jsonl` istemci kaydını, onayları, retleri, başarısız girişleri ve uygulanan her yazmayı kaydeder (yol, hash'ler ve boyut; not metni asla). İçinde hiçbir zaman parola ya da token bulunmaz.
- **Bağımsız olay akışı yok.** `GET /mcp` 405 döner; protokol, istenmeden mesaj göndermeyen bir sunucu için buna izin verir. Life Mentor Agent bunu hiç yapmaz ve açık tutulan bir GET'i vekil 100 saniye sonra keserdi (Cloudflare'in 524'ü). `POST` isteklerine verilen cevaplar yine akış olarak gelir.
- **Başarısız girişler:** aynı adresten beş yanlış sahip parolası, onay sayfasını 15 dakika kilitler.
- **Yedekle:** vault'u [özel bir depoya](backup.tr.md), token'ları ve denetim günlüğünü saklamak istiyorsan durum klasörünü de yedekle.
- **Hatırlatmalar:** ritüel hatırlatmalarını sunucudan göndermek için `LIFE_MENTOR_SCHEDULER=on` ve bir ntfy konusu ya da webhook ayarla; takvim akışı için `LIFE_MENTOR_CALENDAR_TOKEN` ayarla. Bkz. [ritüel hatırlatmaları](notifications.tr.md).

## Güvenlik notları

- Yalnızca HTTPS üzerinden sun. Sunucu, localhost dışında HTTPS olmayan bir genel URL'yi reddeder.
- Yönlendirme URI'leri `https` olmalı, localhost'ta `http` de olabilir. Beklemediğin bir istemciyi fark edebilmen için onay sayfası yönlendirme adresinin alan adını gösterir.
- İstemciyi herkes kaydedebilir ama sahip parolası olmadan hiçbir istemci token alamaz. Kayıt 100 istemciyle sınırlıdır. Hiç giriş yapmamış bir istemci, yer açmak için bir saat sonra silinebilir; bağladığın bir istemci asla silinmez ve silinebilecek bir şey kalmadığında yeni kayıt reddedilip denetim günlüğüne yazılır. Bu yüzden bir çöp kayıt seli ChatGPT ya da Claude.ai bağlantını koparamaz.
- MCP oturumları 30 dakika boşta kalınca kapanır ve en fazla 100 tanesi açık kalır (en uzun süredir kullanılmayan önce kapanır). Oturumu biten istemci 404 alır ve sen bir şey yapmadan yenisini başlatır.
- Token'lar `https://<your host>/mcp` adresine bağlıdır. Yenileme token'ları yalnızca hash olarak saklanır; erişim token'ları bellekte yaşar, bu yüzden yeniden başlatma istemcileri yenilemeye zorlar.
- Bağlayıcı istemciler vault'unun `ai_access` kurallarına uyar. `none` işaretli notlar hiçbir zaman döndürülmez; `restricted` notlar açık bir istek gerektirir.
- ChatGPT veya Claude ile konuştuğun içerik o sağlayıcıya gider. Life Mentor Agent bunu engellemez; agent'ın hangi notları çekebileceğini denetler.
