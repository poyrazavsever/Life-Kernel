# Diğer oturumlarından hafıza
*[English](connections.md)*

Bilgisayarı bir kez bağla; projelerinden birindeki bir Claude Code veya Codex oturumu bitince kütüphanene kısa bir not gelsin: ne yapıldı, ne karar verildi, sıradaki adım ne. Yoldaşın bunları sabah planında, günlük değerlendirmede ve haftalık değerlendirmede gündeme getirir, her birinin hangi projeden ve hangi bilgisayardan geldiğini de söyler.

## Bir bilgisayar bağla

Bilgisayarda Node.js 22 veya üstü ve **terminalde** giriş yapılmış Claude Code ya da Codex gerekir.

1. Kütüphaneyi (`/room`) aç, **Bağlantılar** sayfasına git ve **Bilgisayar bağla** düğmesine bas. Web uygulaması olmadan: `npm run cli -- link code`.
2. O bilgisayarda, gösterilen komutu herhangi bir klasörde çalıştır. Şuna benzer:

   ```bash
   curl -fsSL https://library.example.com/link.mjs | node --input-type=module - connect --server https://library.example.com --code ABCDE-FGHJK
   ```

   Kod bir kez, on dakika boyunca geçerlidir. Windows PowerShell 5'te `curl` yerine `curl.exe` yaz.
3. Codex yeni bir kancayı (hook) ancak sen güvendikten sonra çalıştırır: `codex` aç, `/hooks` yaz ve kancaya güven. Claude Code için bir şey gerekmez.

Kütüphanen kendi bilgisayarında çalışıyorsa adresi yalnızca orada işe yarar. Başka bilgisayarları bağlamak için sunucuya onlardan erişilebilmesi gerekir; bkz. [uzak mod](remote.tr.md). https olmayan bir adres, güvendiğin bir ağ için `--allow-http` eklemedikçe reddedilir.

Bundan sonra o bilgisayardaki bütün projeler dahildir. Projenin adı klasöründen gelir ve sunucu onu ilk notuyla öğrenir. Doğrudan ev klasöründeki oturumlar kaydedilmez. Bir projeyi, klasöründeki her şeyle birlikte dışarıda bırakmak için orada şunu çalıştır:

```bash
node ~/.life-mentor/link.mjs exclude
```

Dışarıda bırakılan klasörlerin listesi o bilgisayarda kalır. Projeleri tek tek kendin seçmek istersen bağlama komutunun sonuna `--only` ekle, komutu bir projenin klasöründe çalıştır ve sonraki projede `add` kullan. Ocak 2027'den önce bağlanan bilgisayarlar böyle çalışır; bir kez `node ~/.life-mentor/link.mjs add`, ardından `... all` çalıştırınca oradaki her şey dahil olur.

## Oturum bitince ne olur

1. Aracın oturum sonu kancası `~/.life-mentor/link.mjs` dosyasını arka planda başlatır. Dışarıda bıraktığın klasörlerdeki oturumlar yok sayılır; projeleri kendin seçtiysen seçmediklerin de. Bir Git worktree, ana klasörüne ait sayılır.
2. Program oturumun dökümünü o bilgisayarda okur ve yalnızca senin ve AI'ın söylediklerini tutar. Araç çağrıları, dosya içerikleri ve komut çıktıları dışarıda bırakılır; kod blokları ve anahtar ya da parolaya benzeyen her şey silinir.
3. Özeti aynı araç (Haiku ile Claude Code ya da varsayılan modeliyle Codex), senin kendi girişinle yazar; araçlar, ayarlar ve kancalar kapalıdır. Bu, planından biraz kullanım harcar. Saklamaya değer bir şey olmadıysa hiçbir şey gönderilmez.
4. Özet bir kez daha temizlenip gönderilir: bir başlık, yapılanlar ve kararlar için en fazla altışar kısa satır ve sıradaki tek adım. Sunucu onu bir kez daha temizler ve `session` rotasına kaydeder.

Bir oturum kaç kez gönderilirse gönderilsin tek bir notu olur. Oturuma sonra devam edersen notu güncellenir. Sunucuya ya da AI aracına ulaşılamıyorsa not bilgisayarda bekler; yaklaşık on dakika boyunca yeniden denenir, sonra da bir sonraki oturumun ardından.

Zorla kapatılan ya da açık bırakılan bir oturum, düzgünce sonlandırılana kadar bir şey göndermez. Claude.ai, ChatGPT ve diğer uygulamalarda böyle bir kanca yoktur; oralarda sen isteyince agent yapılan işi `project-memory` yeteneğiyle (skill) kaydeder.

## Bilgisayardaki komutlar

| Komut | Ne yapar |
| --- | --- |
| `node ~/.life-mentor/link.mjs status` | Sunucuyu, projeleri, kancaları ve bekleyenleri nedeniyle birlikte gösterir |
| `... exclude [klasör]`, `... include [klasör]` | Bir klasörü dışarıda bırakır ya da geri alır |
| `... all` | Bu bilgisayardaki bütün projeleri dahil eder |
| `... add` | Projeleri kendin seçiyorsan bu klasördekini bağlar |
| `... homework [klasör]` | Ödev klasörünü mentoruna açar, aşağıya bak |
| `... send` | Bekleyenleri şimdi gönderir |
| `... remove` | Bu klasördeki projenin bağlantısını kaldırır ve onu dışarıda bırakır |
| `... disconnect` | Kancaları ve anahtarları siler, bilgisayarın bağlantısını keser |

`~/.life-mentor/link.log`, her oturuma ne olduğunu içeriğine yer vermeden söyler.

Sunucuda **Bağlantılar** sayfası ya da `mentor-agent link <list|remove <device> [project]>` komutu, bilgisayarları ve projeleri gösterir ve kaldırır. Kaldırılan bir anahtar hemen çalışmaz olur; daha önce gelen notlar kalır.

Sunucuda kaldırılan bir proje, klasöründe `include` ya da `add` çalıştırana kadar dışarıda kalır.

## Ödev

Yazılım [mentorluk odasında](mentorships.tr.md) mentorun, kendi bilgisayarında yazacağın görevler verir. Sonuca bakabilmesi için görevin klasöründe şunu çalıştır ve açık bırak:

```bash
node ~/.life-mentor/link.mjs homework
```

Sonra odada bitirdiğini söyle. Mentor dosyaları listeleyebilir, okuyabilir, `dotnet build` ve `dotnet test` çalıştırabilir ve çıkan sonuca göre cevap verir. Hiçbir dosyayı değiştiremez.

- Komut listesi senin bilgisayarında durur, sunucu ona ekleme yapamaz. Başka bir komuta `--allow "npm test"` ile izin verirsin; o klasör için hatırlanır.
- Mentorun yaptığı her şey o terminalde görünür. Ctrl+C klasörü kapatır.
- Gizli dosyalar, adı sır gibi duran dosyalar ve derlemenin ürettiği ya da indirdiği klasörler (`bin`, `obj`, `node_modules`) dışarıda kalır; anahtar ya da parolaya benzeyen metinler silinir. Mentorun okuduğu geri kalan her şey, konuşmanın kendisi gibi AI sağlayıcına gider.

## Hiçbir şey gelmiyorsa

- `status` `Not logged in` gösteriyorsa: terminalde `claude auth login` ya da `codex login` ile giriş yap. Masaüstü uygulamasındaki giriş kullanılmaz.
- `hooks` altında `"codex": false` görünüyorsa: `add` komutunu yeniden çalıştır. `true` ise kancaya `/hooks` ile güvendiğini kontrol et.
- Vault'un `session` rotasının kuralı `auto` olmalıdır.
- İki aracın oturum dökümlerinin de belgelenmiş, kararlı bir biçimi yok. Bir güncelleme biçimi değiştirirse `link.log` içinde `nothing new` yazar; sunucuyu güncelle, sonra projenin klasöründe `add` komutunu çalıştır. Bu komut sunucudaki güncel programı da indirir.
