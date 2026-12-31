<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="assets/brand/logo-stacked-on-dark.svg">
    <img src="assets/brand/logo-stacked.svg" width="360" alt="Mentor Agent">
  </picture>
</h1>

<p align="center"><strong>Hayatını hatırlayan bir piksel yoldaş, sana ait bir kütüphanede.</strong></p>

<p align="center">
  <a href="https://poyrazavsever.github.io/life-mentor-agent/">Demoyu dene</a> ·
  <a href="assets/video/life-mentor-agent-tr.mp4">Filmi izle</a> ·
  <a href="docs/quickstart.tr.md">Hızlı başlangıç</a> ·
  <a href="README.md">English</a>
</p>

<p align="center"><img src="assets/screenshots/library-tr.png" width="860" alt="Kütüphane: pencereli bir odada piksel yoldaş, günlük değerlendirme tabelası ve her hayat alanı için kitap dolu ahşap bir kitaplık"></p>

Her AI sohbeti sıfırdan başlıyor. Mentor Agent seninkine bir hafıza veriyor: kendi bilgisayarında ya da sunucunda duran, düz Markdown notlardan oluşan bir kütüphane ve ona bakan, senin tasarladığın bir yoldaş.

- **Giydir, karakterini ayarla.** Saç, şapka, kıyafet; ne kadar samimi, açık sözlü ya da esprili olacağı.
- **Tanışın.** Günlerini, hedeflerini ve projelerini sorar; konuştukça raflar dolar.
- **Her akşam birkaç dakika görüşün.** Günü kaydeder, yarını planlar, haftada bir gerçekte neyin sığdığına bakar. Planlama yöntemini sen seçersin.
- **Diğer işlerini getir.** Bağladığın projelerdeki her Claude Code ya da Codex oturumu kısa bir not bırakır.
- **İstediğin AI'dan kullan.** Claude, ChatGPT, Codex, Cursor ve diğerleri MCP ile aynı hafızaya ulaşır.
- **Onunla bir şey öğren.** C# ya da bir sınav gibi bir konu için oda aç. Kısa bir görüşme duvarda yol haritasına dönüşür; ardından dersler, sorular, kısa sınavlar ve tam unutacağın günlerde tekrarlar gelir.
- **Söz sende kalsın.** Yoldaşın sormadan yazar; her değişikliği görebilir ve geri alabilirsin.

Kendi aboneliğinle Claude Code veya Codex’i, Google API anahtarıyla [Gemini veya Antigravity SDK’yı](docs/quickstart.tr.md#google) seçebilirsin. Notlar senindir: Obsidian'da ya da herhangi bir düzenleyicide açarsın, istediğin zaman alıp gidersin.

> [!IMPORTANT]
> Bu, her kurulumu tek kişi için olan erken bir beta. Önerilen yol, kendi bilgisayarında çalıştırmak. ChatGPT ve Claude.ai için gereken internetten erişimde sunucuyu HTTPS arkasına koy. Claude.ai ile gerçekten denendi; ChatGPT henüz denenmedi.

## Kur

Node.js 22 ya da üstü ve Git gerekir. macOS ya da Linux'ta:

```bash
curl -fsSL https://raw.githubusercontent.com/poyrazavsever/life-mentor-agent/main/install.sh | sh -s -- --lang tr
```

Birkaç soru sorar, sunucuyu başlatır, bundan sonra makineyle birlikte açılmasını sağlar ve kütüphanenin adresini gösterir. Windows ve internetten erişim için [hızlı başlangıç](docs/quickstart.tr.md) sayfasına bak.

```bash
mentor-agent status            # her şey yolunda mı?
mentor-agent update            # en yeni sürümü al
mentor-agent backup connect    # notlarının özel bir GitHub kopyasını tut
```

## Bilgisayarından ne çıkar?

Sen bir özelliği açmadıkça Mentor Agent hiçbir yere bir şey göndermez:

- **Kullandığın AI.** Claude, ChatGPT ya da Codex ile konuştukların ve sana cevap vermek için okuduğu notlar o sağlayıcıya gider. `ai_access: none` olan notlar hiç verilmez, `restricted` olanlar yalnızca sen açıkça isteyince.
- **Hatırlatmalar.** Varsayılan olarak yalnızca toplantının adını taşır. Ayrıntılı içeriği açarsan gündemden sayılar ve planından bir satır, seçtiğin kanala gider.
- **Yedek** (kapalı gelir). Notlar ve geçmişleri, bağladığın özel repoya şifrelenmeden gider; parolalar ve anahtar dosyaları gitmez.
- **Hazır brifingler** (kapalı gelir). Toplantının gündemi, kendi anahtarınla Claude API'sine gider.

## Belgeler

- [Hızlı başlangıç](docs/quickstart.tr.md)
- [Yedek ve yeni makine](docs/backup.tr.md)
- [Mentorluk odaları](docs/mentorships.tr.md)
- [Diğer oturumlardan hafıza](docs/connections.tr.md)
- [Hatırlatmalar](docs/notifications.tr.md)
- [Kendi sunucunda çalıştırma](docs/self-hosting.tr.md)
- [Uzaktan erişim: Claude.ai, ChatGPT ve mobil](docs/remote.tr.md)
- [Yol haritası](docs/roadmap.tr.md)

Mimari, güvenlik modeli ve not biçimi gibi teknik sayfalar İngilizce: [tüm belgeler](README.md#documentation).

## Katkı

[İlk katkını yap](CONTRIBUTING.md) · [Hata bildir](https://github.com/poyrazavsever/life-mentor-agent/issues/new?template=bug.yml) · [Özellik öner](https://github.com/poyrazavsever/life-mentor-agent/issues/new?template=feature.yml) · [Yardım al](.github/SUPPORT.md)

Yeni bir kıyafet çizmek ya da yeni bir raf önermek iyi bir başlangıç: [CONTRIBUTING.md](CONTRIBUTING.md). Güvenlik açıklarını herkese açık bir issue yerine [SECURITY.md](SECURITY.md) içindeki yolla bildir.

MIT lisansı.
