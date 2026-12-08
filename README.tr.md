<p align="right"><a href="README.md">English</a> | <strong>Türkçe</strong></p>

<p align="center">
  <img src="assets/brand/life-kernel-symbol.svg" width="116" alt="Life Kernel Bağlam Rotası sembolü">
</p>

<h1 align="center">Life Kernel</h1>

<p align="center"><strong>Kontrolü sizde olan, herhangi bir yapay zekâ ajanı tarafından kullanılabilen yaşam ve proje bağlamınız.</strong></p>

<p align="center">
  <a href="LICENSE"><img alt="License: MIT" src="https://img.shields.io/badge/license-MIT-335CFF"></a>
  <img alt="Node.js 22 or newer" src="https://img.shields.io/badge/Node.js-22%2B-17191C">
  <img alt="Status: beta" src="https://img.shields.io/badge/status-beta-A7ADB8">
</p>

https://github.com/user-attachments/assets/7b79272d-fe93-4ea8-842d-a32584227662

Life Kernel, Markdown notlarından oluşan bir klasörü yapay zekâ ile yaptığınız planlamanın arkasındaki ortak belleğe dönüştürür. Her akşam yaklaşık on beş dakika Claude, ChatGPT veya Codex ile konuşursunuz; ajan günün nasıl geçtiğini kaydeder, yarının planını günceller ve neye ne zaman karar verdiğinizin izini tutar. Haftada bir kez o haftayı fiilen ortaya koyduğunuz kapasiteyle karşılaştırarak değerlendirir; aylık ve çeyreklik değerlendirmeler ise daha büyük hedeflerin gerçekçi kalmasını sağlar. İlk kurulum (onboarding) sırasında planlama yöntemini siz seçersiniz; hiçbir yöntem dayatılmaz.

Arka planda, sıradan Markdown klasörleri ve Obsidian uyumlu bir başlangıç vault'u üzerine kurulu, kendi sunucunuzda barındırabileceğiniz (self-hosted) bir bağlam katmanıdır. Ajanlar sınırsız dosya sistemi erişimi olmadan notları bulmak, kaynağa dayalı bağlam okumak ve tamamlanan işleri kısıtlı yazma rotaları üzerinden kaydetmek için küçük ve denetlenebilir bir arayüze sahip olur. MCP (yerel veya uzak), REST ve CLI aynı vault'a ulaşır; yeniden kullanılabilir beceriler (skills) ise aynı davranışı her istemciye taşır. Markdown dosyalarınız tek gerçek kaynak olarak kalır.

> [!IMPORTANT]
> Life Kernel erken aşamada, tek kullanıcılı bir beta sürümdür. Yerel stdio önerilen çalışma modudur. ChatGPT ve Claude.ai'nin ihtiyaç duyduğu uzak HTTP modu, TLS arkasında özel olarak dağıtılmalıdır; kimlik doğrulama için OAuth veya bearer token kullanır. OAuth akışı otomatik testlerle kapsanmış ve Claude.ai ile canlı ortamda kullanılmıştır; ChatGPT henüz doğrulanmamıştır.

## Nasıl çalışır

```mermaid
flowchart LR
    A[AI agent] -->|MCP or REST| K[Life Kernel]
    K --> P[Access policy]
    P --> S[Search and read]
    P --> W[Preview and routed write]
    S --> V[(Markdown vault)]
    W --> V
    W --> L[Audit log]
```

- **Markdown tabanlı:** Obsidian veya dilediğiniz herhangi bir editörle sıradan klasör ve dosyaları kullanın.
- **Ajanlara hazır:** stdio üzerinden veya kimlik doğrulamalı Streamable HTTP üzerinden MCP ile bağlanın.
- **Kaynağa dayalı:** arama sonuçları dosya, satır ve SHA-256 kaynak bilgisini içerir.
- **Kontrollü yazma işlemleri:** rotalar, önizlemeler, istek kimlikleri (request ID), beklenen hash değerleri ve denetim olayları değişiklikleri güvence altına alır.
- **Taşınabilir davranış:** beceriler (skills); ilk kurulumu (onboarding), sabah planını, günlük çemberi, haftalık, aylık ve çeyreklik değerlendirmeleri ve proje belleğini tanımlar.
- **Tek merkez, çoklu ajan:** kişisel, startup ve iş vault'ları yan yana çalışır; her istemci yalnızca kendisine yetki verilen vault'ları görür, yazma işlemleri ajan bazında adlandırılır ve Git destekli bir vault'ta bir yazma işlemi geri alınabilir.
- **Ritmini koruyan ritüeller:** sunucu her ritüelin zamanının ne zaman geldiğini ve neleri kapsaması gerektiğini bilir; böylece bağlı her ajan ritüeli doğru zamanda önerebilir. İsteğe bağlı hatırlatıcılar telefonunuza (erteleme ve atlama düğmeleriyle ntfy veya Telegram), masaüstünüze, e-postanıza, webhook'a veya takviminize ulaşır; Telegram, telefon kısayolu veya CLI üzerinden gelen kutusuna anında bir düşünce kaydedebilirsiniz.

## Hızlı başlangıç

[Hızlı başlangıç rehberi](docs/quickstart.tr.md) her iki yolu da adım adım anlatır: Claude Desktop, Claude Code, Codex ve diğer masaüstü istemcileri için bilgisayarınızda yaklaşık beş dakika ya da Claude.ai veya ChatGPT'ye bağlanmak için yaklaşık otuz dakika; ardından ilk konuşmanın ve günlük akışın nasıl göründüğü. Bilgisayarınızda kısa kurulum:

Gereksinimler: Node.js 22+ ve npm.
```bash
git clone https://github.com/poyrazavsever/Life-Kernel.git
cd Life-Kernel
npm install
npm run build
npm run cli -- init ./vaults/personal
npm run cli -- doctor
```

`init` başlangıç vault'unu kopyalar ve henüz `lifekernel.config.json` yoksa bilgisayarınızın saat dilimiyle yeni bir yapılandırma dosyası oluşturur. Token'lar ve ntfy konusu (topic) gibi gizli bilgiler yapılandırma dosyasının yanındaki `.env` dosyasında tutulur (bkz. `.env.example`); her giriş noktası bu dosyayı okur.

Yerel MCP sunucusunu başlatın:

```bash
LIFEKERNEL_CONFIG=./lifekernel.config.json npm run dev:stdio
```

Claude Desktop, Claude Code veya Codex'i `npm run cli -- connect <client>` komutuyla bağlayın (bkz. [istemciler](docs/clients.md)).

Kimlik doğrulamalı HTTP sunucusunu başlatın:

```bash
LIFEKERNEL_API_TOKEN='use-a-long-random-token' npm run dev:http
```

HTTP sunucusu `/mcp` uç noktasını ve `/v1` altında küçük bir REST yüzeyini sunar. [Ajan entegrasyonu](docs/agent-integration.md) veya [kendi sunucunuzda barındırma](docs/self-hosting.md) rehberleriyle devam edebilirsiniz.

## Ajanlar neler yapabilir

- yapılandırılmış vault'ları listeleyebilir;
- dosya, satır ve SHA-256 kaynak bilgisiyle Markdown içinde arama yapabilir;
- `ai_access` kuralını uygulayarak güvenli bir göreli Markdown yolunu okuyabilir;
- sınırlı bir oturum bağlam paketi alabilir ve geri bağlantıları (backlink) bulabilir;
- belirli bir tarih için ilgili günlük, haftalık, aylık veya çeyreklik notu bulabilir;
- notları türe, duruma veya alana göre listeleyebilir ve açık görevleri bitiş tarihine göre toplayabilir;
- hangi ritüellerin (sabah planı, günlük çember, haftalık, aylık ve çeyreklik değerlendirmeler) zamanının geldiğini görebilir ve her birinin gündemini alabilir;
- bir haftayı, ayı veya çeyreği ölçebilir: enerji örüntüleri, kapasiteye karşı odak, ritüel tutarlılığı ve günden güne ertelenen görevler;
- rota üzerinden oluşturma, ekleme, bölüm güncelleme veya frontmatter değişikliği işlemlerini önizleyebilir;
- ilgili isteği birebir ve idempotent şekilde uygulayabilir;
- zorunlu frontmatter alanlarını doğrulayabilir ve son denetim olaylarını inceleyebilir.

Life Kernel hiçbir zaman kabuk (shell) erişimi, silme, yeniden adlandırma veya yapılandırılmış bir rota dışına yazma yetkisi sunmaz. Bir vault Git geçmişi tutuyorsa, sahibi CLI üzerinden `lifekernel undo` ile bir yazma işlemini geri alabilir.

## Depo haritası

```text
apps/cli                 setup, reminders, capture, tokens, and maintenance commands
apps/mcp                 stdio MCP, HTTP MCP, OAuth, and REST API
packages/core            vault, search, write, policy, rituals, reminders, and audit core
skills/                  reusable behavior instructions for agents
templates/               starter-vault (personal), startup-vault, and work-vault
deploy/                  reverse proxy example for remote mode
scripts/                 clean-install fixture and Docker smoke test
docs/                    architecture, operations, and brand guides
assets/brand             canonical visual identity assets
```

## Makinenizden dışarı ne çıkar

Life Kernel siz ilgili bir özelliği açmadığınız sürece hiçbir yere hiçbir veri göndermez:

- **Yapay zekâ istemciniz.** Claude, ChatGPT veya Codex ile konuştuğunuz her şey ve ajanın size yanıt vermek için getirdiği her not o sağlayıcıya gider. Life Kernel bunu engellemez; bunun yerine bir ajanın hangi notları getirebileceğini (`ai_access: none` işaretli notlar hiçbir zaman döndürülmez, `restricted` olanlar yalnızca açık istek üzerine getirilir) ve bir bağlantının hangi vault'ları görebileceğini kontrol eder.
- **Hatırlatıcılar.** Varsayılan `minimal` içerik ayarında bir hatırlatıcı yalnızca ritüelin adını taşır. `agenda` içeriği sayıları ve planınızdan bir satırı ekler; bu bilgi kanalın sağlayıcısına (ntfy.sh, Telegram veya e-posta sunucunuz) gider. Bu sizin için önemliyse kendi barındırdığınız bir ntfy sunucusu kullanabilirsiniz.
- **Hazırlanmış özetler** (varsayılan olarak kapalıdır). Ritüelin gündemi kendi anahtarınız altında Claude API'ye gönderilir.

Ayrıntılar için [Ritüel hatırlatıcıları](docs/notifications.md#what-is-sent-where) ve [güvenlik modeli](docs/security-model.md) belgelerine bakın.

## Dokümantasyon

- [Mimari](docs/architecture.md)
- [Vault belirtimi](docs/vault-spec.md)
- [Hızlı başlangıç](docs/quickstart.tr.md)
- [İstemcileri bağlama](docs/clients.md)
- [Ajan entegrasyonu](docs/agent-integration.md)
- [Kendi sunucunuzda barındırma](docs/self-hosting.md)
- [ChatGPT ve Claude.ai için uzak mod](docs/remote.md)
- [Güvenlik modeli](docs/security-model.md)
- [Beceriler (Skills)](docs/skills.md)
- [Ritüel hatırlatıcıları](docs/notifications.md)
- [Tek merkezde kişisel, startup ve iş vault'ları](docs/hub.md)
- [Marka rehberi](docs/brand.md)
- [Yol haritası](docs/roadmap.md)

## İlkeler

1. Markdown tek gerçek kaynak olarak kalır.
2. Depolamanın sahibi kullanıcıdır ve bağlanan her vault'u kullanıcı seçer.
3. Arama sonuçları kaynaklarını ve içerik hash değerlerini taşır.
4. Yazma işlemleri rota kontrollü, önizlenebilir, idempotent, çakışma farkındalıklı ve denetlenebilir olur.
5. Nasıl çalışılacağına beceriler (skills) karar verir; MCP kısıtlı yetenekler sağlar.

## Katkıda bulunma

Yerel geliştirme rehberi için [CONTRIBUTING.md](CONTRIBUTING.md) dosyasına bakın. Güvenlik sorunları için [SECURITY.md](SECURITY.md) dosyasını izleyin.

## Lisans

MIT. Bkz. [LICENSE](LICENSE).
