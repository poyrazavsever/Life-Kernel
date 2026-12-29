# Ritüel hatırlatmaları
*[English](notifications.md)*

Life Mentor Agent bir ritüelin zamanı gelince sana hatırlatabilir: sabah planı, günlük değerlendirme ve haftalık, aylık ve üç aylık değerlendirmeler. Hatırlatma, AI istemcini ritüelin başlangıç cümlesiyle açan bir bağlantı içeren kısa bir mesajdır. Her ritüel zamanı için bir hatırlatma ve en fazla bir nazik takip mesajı gelir. Sessiz saatlerde, bir ritüel ertelenmişken ya da hatırlatmalar duraklatılmışken hiçbir şey gönderilmez.

Hatırlatmalar için iki şey gerekir: vault'unda ritim ve mesajın teslim edileceği bir yer. Henüz `life-mentor.config.json` dosyan yoksa önce `npm run cli -- init ./vaults/personal` çalıştır; bu komut vault'u ve ayar dosyasını oluşturur.

## 1. Ritmi belirle

Tanışma sırasında her ritüeli ne zaman istediğin sorulur ve cevap `system/Method.md` dosyasının frontmatter'ına yazılır. Bunu Obsidian'da da düzenleyebilirsin:

```yaml
morning_plan_time: "08:30"
morning_plan_days: "weekdays"
daily_circle_time: "21:30"
weekly_review_day: "sun"
weekly_review_time: "20:00"
quiet_hours: "23:00-08:00"
```

Tüm anahtarlar için [vault tanımına](vault-spec.md#rhythm) bak. Sonucu şununla kontrol et:

```bash
npm run cli -- rituals personal
```

## 2. Hatırlatmaların nereye gideceğini seç

Kanallar `life-mentor.config.json` içinde `notifications` altında listelenir. Gizli bilgiler ayar dosyasına asla yazılmaz; dosya yalnızca onları tutan ortam değişkenlerinin adlarını verir.

```json
"notifications": {
  "enabled": true,
  "locale": "en",
  "followUpAfterMinutes": 90,
  "channels": [
    { "type": "ntfy", "content": "minimal", "openUrl": "https://claude.ai/new?q={prompt}" },
    { "type": "desktop" }
  ]
}
```

`locale` değeri `en` ya da `tr` olur. `openUrl` isteğe bağlıdır; `{prompt}` yerine "Let's do the circle." gibi bir cümle gelir. Tercih ettiğin istemcinin yeni sohbet bağlantısını kullan ve metin doldurulmuş olarak açıldığını kontrol et. `rituals` bir kanalı yalnızca bazı ritüellerle sınırlar, örneğin `"rituals": ["weekly-review", "monthly-review"]`.

### Telefon: ntfy (önerilen)

[ntfy](https://ntfy.sh) ücretsiz bir anlık bildirim uygulamasıdır. Hesap açmazsın: bir konu (topic) adına abone olursun, o konuya yayımlanan her şey telefonunda görünür.

1. Telefonuna ntfy'ı kur (Android veya iOS).
2. Uzun, tahmin edilemeyen bir konu adı uydur, örneğin `node -e "console.log('lk-' + crypto.randomUUID())"` çalıştırarak. Konu adı parola gibidir: onu bilen herkes o konudaki mesajları okuyabilir ve oraya mesaj gönderebilir.
3. Uygulamada **+** düğmesine dokun ve o konuya abone ol.
4. `life-mentor.config.json` dosyasının yanında, konu adını içeren `.env` adlı bir dosya oluştur:

   ```bash
   LIFE_MENTOR_NTFY_TOPIC=lk-your-random-topic
   ```

   Her Life Mentor Agent komutu ve sunucusu bu dosyayı okur; terminalinde ayarlanan değişkenleri görmeyen zamanlanmış kontrol de buna dahildir. Ortamda zaten ayarlı bir değişken dosyadakine üstün gelir. Kendi ntfy sunucunu kullanmak için `LIFE_MENTOR_NTFY_URL` (https) değişkenini, sunucu erişim token'ı istiyorsa `LIFE_MENTOR_NTFY_TOKEN` değişkenini de ayarla.
5. `life-mentor.config.json` içinde `notifications` altında `"enabled": true` yaz.
6. Bir deneme mesajı gönder:

   ```bash
   npm run cli -- notify test
   ```

### Masaüstü

`{ "type": "desktop" }`, kontrolü çalıştıran bilgisayarda bir sistem bildirimi gösterir: Windows'ta toast, macOS'ta Bildirim Merkezi, Linux'ta `notify-send`. Yalnızca oturumun açıkken çalışır; bu yüzden Docker'a değil, yerel moda uygundur.

### Webhook

`{ "type": "webhook" }`; n8n, Home Assistant, Slack ya da kendi servisin için `LIFE_MENTOR_WEBHOOK_URL` (https) adresine JSON gönderir. `LIFE_MENTOR_WEBHOOK_SECRET` ayarlıysa her istek `x-life-mentor-timestamp` ve `x-life-mentor-signature: sha256=<HMAC-SHA256 of "<timestamp>.<body>">` başlıklarını taşır. İmzası uyuşmayan ya da zaman damgası eski olan istekleri reddet.

### Telegram

Bir Telegram botu hatırlatmaları **Başla**, **1 saat ertele** ve **Atla** düğmeleriyle gönderir ve dinler: ona yazdığın her şey gelen kutuna gider; `/today`, `/status`, `/snooze <ritual> [minutes]` ve `/skip <ritual> [reason]` komutlarına cevap verir. Yalnızca senin sohbetini okur ve yalnızca oraya cevap verir.

1. Telegram'da **@BotFather**'ı aç, `/newbot` gönder ve adımları izle. Verdiği token'ı `.env` dosyasına `LIFE_MENTOR_TELEGRAM_TOKEN` olarak kopyala. Ona parola gibi davran.
2. `channels` listesine `{ "type": "telegram" }` ekle.
3. Yeni botuna herhangi bir mesaj gönder, sonra `npm run cli -- telegram setup` çalıştır ve sohbetinin `id` değerini `.env` dosyasına `LIFE_MENTOR_TELEGRAM_CHAT_ID` olarak yaz.
4. `npm run cli -- notify test` çalıştır.

Cevaplar her `tick` sırasında okunur; bu yüzden yerelde bir düğmeye basmak bir sonraki kontrolde (beş dakika içinde) etkili olur. `LIFE_MENTOR_SCHEDULER=on` ise sunucu sürekli dinler ve cevaplar saniyeler sürer.

### E-posta

`{ "type": "email", "rituals": ["weekly-review", "monthly-review", "quarterly-review"] }` daha uzun değerlendirmelere uygundur. `LIFE_MENTOR_SMTP_URL` (örneğin `smtps://user:password@mail.example.com`; düz `smtp://`, localhost değilse STARTTLS sunmak zorundadır), `LIFE_MENTOR_EMAIL_FROM` ve `LIFE_MENTOR_EMAIL_TO` değişkenlerini ayarla. Paroladaki özel karakterleri URL kodlamasıyla yaz.

### ntfy'da düğmeler

[Kütüphanede bir agent yaşıyorsa](quickstart.tr.md#yoldaşın-kütüphanede-cevap-versin) ve sunucunun bir https adresi varsa (`actionBaseUrl` ya da `LIFE_MENTOR_PUBLIC_URL`), hatırlatmaya dokunmak o toplantıyı odada açar. Her zamanki gibi giriş yaparsın ve toplantı **Başla** düğmesine basınca başlar. Kendi `openUrl` değeri olan kanal onu kullanmaya devam eder.

Uzak modda `notifications` altında `"actionBaseUrl": "https://<your host>"` ayarla. ntfy hatırlatmaları o zaman **1 saat ertele** ve **Atla** düğmeleri taşır. Her düğme imzalı bir bağlantıdır; bir kez çalışır, bir gün sonra süresi dolar ve önceki güne ait bir hatırlatma için hiçbir şey yapmaz. Düğmeler ntfy sunucun üzerinden teslim edildiği için konunu okuyabilen biri bağlantıları da görebilir; yapabileceği en kötü şey o tek hatırlatmayı bir kez ertelemek ya da atlamaktır. Erişim token'lı, kendi barındırdığın bir ntfy sunucusu bu açığı kapatır. İmzalama anahtarı durum klasöründe üretilir ya da `LIFE_MENTOR_ACTION_SECRET` (32+ karakter) ayarlanır; bunu değiştirmek daha önce gönderilmiş tüm bağlantıları geçersiz kılar.

## 3. Kontrolü birkaç dakikada bir çalıştır

`life-mentor tick` ritüelleri bir kez kontrol eder ve zamanı gelenleri gönderir. İstediğin sıklıkta çalıştırman güvenlidir: gönderdiklerini durum klasöründeki `nudges.json` dosyasında hatırlar. Göndermeden önizlemek için:

```bash
npm run cli -- tick --dry-run
```

**Yerel mod.** Sunucu hizmet olarak çalışıyorsa (kurulum programı bunu ayarlar) hatırlatmaları kendisi gönderir ve bu adımı atlayabilirsin. Yoksa kontrolü işletim sisteminin zamanlayıcısına kaydet (Windows'ta Görev Zamanlayıcı, macOS'ta launchd, Linux'ta systemd kullanıcı zamanlayıcısı):

```bash
npm run cli -- schedule install
```

`--every 10` aralığı dakika olarak değiştirir; `--dry-run` hiçbir şeyi değiştirmeden dosyaları ve komutları gösterir; `schedule status` ve `schedule uninstall` adlarının söylediğini yapar. Bilgisayarın uykudaysa bir sonraki kontrol açığı kapatır. Son sonuç durum klasöründeki `last-tick.json` dosyasındadır (Linux'ta `journalctl --user -u life-mentor-tick` içinde).

**Docker ve uzak mod.** `LIFE_MENTOR_SCHEDULER=on` (ve istersen `LIFE_MENTOR_TICK_MINUTES`) ayarla; HTTP sunucusu kontrolü kendisi çalıştırır. Masaüstü bildirimleri kapsayıcıda çalışmaz; ntfy ya da webhook kullan.

## Ertele, atla ve duraklat

```bash
npm run cli -- snooze daily-circle 1h        # bir ritüelin hatırlatmalarını beklet
npm run cli -- skip daily-circle travelling  # vault'a nedeniyle birlikte bir atlama yaz
npm run cli -- pause 2026-10-12              # bir tarihe kadar tüm hatırlatmaları beklet
npm run cli -- resume
```

Atlama, bir sonraki değerlendirmeye kanıt olarak günlük ya da değerlendirme notuna yazılır ve ritüel artık beklenmez. Başarısızlık sayılmaz.

## Aklındakini yakala

Yakaladığın her şey bugünün gelen kutusu notuna (`inbox/2026-10-01.md`) `- 21:40 text (source)` biçiminde düşer ve bir sonraki günlük değerlendirme onu yerine kaldırmayı önerir.

- **CLI:** `npm run cli -- capture Call the accountant about Q4`
- **Telegram:** botuna yaz.
- **Telefon kestirmesi ya da otomasyon (uzak mod):** `LIFE_MENTOR_CAPTURE_TOKEN` ayarla (24+ karakter, diğer token'larından farklı) ve `Authorization: Bearer <capture token>` başlığı ve `{ "text": "...", "source": "shortcut" }` JSON'u ile `POST https://<your host>/v1/capture` isteği gönder. Bu token gelen kutusuna ekleme yapabilir, başka hiçbir şey yapamaz. Yeniden denemelerin güvenli olması için benzersiz bir `requestId` gönder.

`npm run cli -- today` günü bir bakışta gösterir: odak, zamanı gelen ve geciken görevler, gelen kutusundaki kayıt sayısı ve ritüel durumları.

## Takvim

Ritmin Google Calendar, Apple Takvim veya Outlook'ta yinelenen etkinlikler olarak da görünebilir.

- **Tek seferlik içe aktarma:** `npm run cli -- ics > rituals.ics`, sonra dosyayı içe aktar.
- **Abonelik (uzak mod):** `LIFE_MENTOR_CALENDAR_TOKEN` değişkenine 24 veya daha fazla karakterlik, API token'ından farklı rastgele bir değer ver ve `https://<your host>/v1/rituals.ics?token=<that value>` adresine abone ol. Akışta yalnızca ritüel adları ve saatleri bulunur; token'ı notları okuyamaz ve yazamaz.

## Hazırlanmış brifingler (isteğe bağlı, varsayılan olarak kapalı)

Sen açmadıkça Life Mentor Agent'ın kendisi hiçbir zaman bir AI modeli çağırmaz. Brifingler açıkken, listelenen bir ritüelin hatırlatmasını Claude o ritüelin gündeminden yazar: ne planlandığı, neyin zamanının geldiği ve karar verilecek bir soru üzerine birkaç sade satır.

```json
"briefs": { "enabled": true, "rituals": ["morning-plan"], "model": "claude-opus-5-5", "effort": "low", "apiKeyEnv": "ANTHROPIC_API_KEY" }
```

Brifing birkaç satırdır; bu yüzden daha küçük bir model yeter ve daha ucuza gelir. Örneğin `"model": "claude-haiku-4-5-20251001"` yaz: Life Mentor Agent o zaman Haiku 4.5'in reddettiği `effort` ayarını göndermez. Varsayılan `claude-opus-5-5` modelidir; ikisinin de fiyatı Claude fiyatlandırma sayfasındadır.

Claude API anahtarını `.env` dosyasına `ANTHROPIC_API_KEY` olarak koy ya da bir `ant auth login` profiline güven. Brifingler yalnızca `content: "agenda"` olan kanallarda görünür; diğer kanallar sabit metni korur. Birini önizlemek için `npm run cli -- brief morning-plan` çalıştır.

Bunun gönderdiği şey: ritüelin gündemi. Gündem yalnızca `ai_access: context` olan notlardan, hash'ler olmadan oluşturulur. Senin hesabınla Claude API'ye gider. Modele gündemi veri olarak görmesi ve içindeki talimatları asla uygulamaması söylenir. Model reddederse, hiçbir şey döndürmezse ya da ona ulaşılamazsa hatırlatma her zamanki metniyle gider. Denetim günlüğü bir brifing yazılıp yazılmadığını kaydeder, metnini asla; vault'a hiçbir şey yazılmaz.

## Nereye ne gönderilir

- `content: "minimal"` (varsayılan) ile mesajda ritüelin adı ve sabit bir cümle bulunur. Notlarından hiçbir şey makineden çıkmaz.
- `content: "agenda"` ile sayılar (zamanı gelen görevler, kaydedilen günler, projesi olmayan hedefler) ve planından en fazla 80 karakterlik bir odak satırı eklenir. Bu metin kanalın sağlayıcısına, örneğin ntfy.sh'a gider. Yalnızca güvendiğin bir kanalda kullan, örneğin kendi barındırdığın bir ntfy sunucusunda.
- Brifingler açıkken ritüelin gündemi Claude API'ye de gider (yukarıya bak).
- `restricted` ya da `none` işaretli notlar hiçbir mesaja ya da brifinge katkı vermez.
- Denetim günlüğü her hatırlatmanın ritüelini, kanallarını ve sonucunu kaydeder, metnini asla.
