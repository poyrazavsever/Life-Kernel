# Kendi sunucunda barındırma
*[English](self-hosting.md)*

Mentor Agent küçük, tek kullanıcılı bir makine için tasarlandı. Şu anki yalnızca metin tabanlı hizmete 1-2 GB'lık bir VPS yeter; gerçek disk kullanımını ağırlıklı olarak kullanıcının vault'u ve yedekleri belirler.

## Doğrudan sunucuya

Bilgisayarda kullanılan komutun aynısı, systemd kullanan bir Linux sunucuyu da kurar. Komutu root olarak değil, sıradan bir kullanıcı olarak çalıştır:

```bash
curl -fsSL https://raw.githubusercontent.com/poyrazavsever/mentor-agent/main/install.sh | sh -s -- --url https://mentor.example.com
```

Sunucu bundan sonra makineyle birlikte, kimse giriş yapmadan açılır ve `127.0.0.1:8787` adresini dinler. Önüne bir [Cloudflare Tunnel ya da ters vekil](remote.tr.md) koyarak HTTPS sağla. `mentor-agent status` sunucunun, agent'ın ve yedeğin yolunda olup olmadığını söyler; bir sorun varsa hata koduyla biter, böylece bir izleme aracı bunu kullanabilir. `/health` giriş yapmadan cevap verir.

Yoldaşının cevap verebilmesi için `mentor-agent agent install claude` (ya da `codex`) komutunu çalıştır ve gösterdiği komutla giriş yap. Sunucunun mesajları `journalctl --user -u life-mentor` içindedir.

Kurulum programı hizmetin giriş yapılmadan çalışır tutulamadığını söylerse, `sudo loginctl enable-linger <user>` komutunu bir kez çalıştır.

### Ses tanıma

Kütüphanedeki mikrofon bu olmadan da çalışır: konuşmanı tarayıcı yazar. Kendi sunucun bunu daha iyi yapar, özellikle teknik sözcüklerde ve bir cümlede iki dil geçtiğinde; ses de sunucunda kalır:

```bash
mentor-agent speech install
mentor-agent service restart
```

`venv` içeren Python 3.10 ya da üstü (Debian ve Ubuntu'da `sudo apt install python3-venv`; `--python <yol>` başka birini seçer), diskte yaklaşık 2,5 GB ve konuşurken 1,8 GB boş bellek gerekir. Tanıyıcı mikrofona basınca başlar, on beş dakika sonra bellekten çıkar. İki işlemci çekirdeğinde bir cümle iki üç saniye sürer. Kullanılan, Whisper large-v3-turbo modeliyle [faster-whisper](https://github.com/SYSTRAN/faster-whisper); ikisi de MIT lisanslıdır ve durum klasöründe `speech/` altında durur. `mentor-agent speech` hazır olup olmadığını söyler, `mentor-agent speech off` tarayıcıya geri döner. Config'teki `speech.threads` kullanacağı çekirdekleri sınırlar. Docker imajında Python yoktur; orada tarayıcı dinlemeye devam eder.

### Kendiliğinden güncelleme

`mentor-agent update` bu yolla kurulmuş bir sunucuyu günceller; yeni sürüm yanıt vermezse eskisini geri koyar. Kendi fork'unda GitHub bu komutu, `main`'e yapılan ve testleri geçen her push'tan sonra SSH ile çalıştırabilir:

1. Yalnızca bu iş için parolasız bir anahtar oluştur: `ssh-keygen -t ed25519 -N "" -f update_key`.
2. Sunucuda, Life Mentor'u çalıştıran kullanıcıyla `~/.ssh/authorized_keys` dosyasına tek satır ekle. Böylece anahtar güncellemeyi başlatabilir, başka bir şey yapamaz:

   ```text
   restrict,command="flock -w 900 $HOME/.life-mentor-update.lock $HOME/.local/bin/life-mentor update" ssh-ed25519 AAAA... update
   ```

3. Reponun **Settings → Environments** bölümünde `server` adlı bir ortam aç, yalnızca `main` dalına izin ver ve üç secret ekle: `UPDATE_SSH_KEY` (özel anahtar), `UPDATE_SSH_TARGET` (`kullanıcı@adres`) ve `UPDATE_KNOWN_HOSTS` (sunucunun adresi ve `/etc/ssh/ssh_host_ed25519_key.pub` dosyasındaki satırı). Sonra özel anahtarı bilgisayarından sil.
4. **Settings → Secrets and variables → Actions → Variables** altında `UPDATE_SERVER` değerini `on` yap. Başka bir değer güncellemeleri durdurur.

Sunucu klonlandığı repoyu izler; bu yüzden fork'un klonu olmalıdır. `main`'e push yapabilen kişi sunucuda ne çalışacağını belirler. Başarısız bir güncelleme, başarısız `update-server` işi olarak görünür.

## Docker ile

1. `life-mentor.config.docker.example.json` dosyasını `life-mentor.config.json` adıyla kopyala. Kapsayıcının içinde vault yolları `/vaults/...`, `stateDir` ise `/state` olur (yazılabilir bir birim; ayar dosyasının kendisi salt okunur bağlanır).
2. `LIFE_MENTOR_API_TOKEN` (güvenilen istemciler) ya da `LIFE_MENTOR_PUBLIC_URL` ve `LIFE_MENTOR_OWNER_SECRET` (ChatGPT ve Claude.ai, bkz. [uzak mod](remote.tr.md)) değişkenlerini ayarla. Bunları Git'e koyma.
3. Bir tarayıcı istemcisi bağlanacaksa tam HTTPS origin'ini ayarla.
4. Sunucuda `id -u` ve `id -g` ile kullanıcı ve grup numaranı bul, bunları `.env` dosyasına `LIFE_MENTOR_UID` ve `LIFE_MENTOR_GID` olarak yaz (ikisinin de varsayılanı 1000). Kapsayıcı root olarak değil bu kullanıcı olarak çalışır; böylece `./vaults` içine yazdığı notları sen ve Obsidian düzenleyebilirsiniz. Her kullanıcı numarası olur: durum birimi `/tmp` gibi herkes tarafından yazılabilir.
5. Sunucuyu başlat. `docker compose pull` yayımlanmış imajı indirir (`ghcr.io/poyrazavsever/mentor-agent`, amd64 ve arm64 için; `0.3.0-beta.0` gibi belirli bir sürüme sabitlemek için `.env` içinde `LIFE_MENTOR_VERSION` ayarla, yoksa `latest` izlenir), ardından `docker compose up -d`. Bunun yerine elindeki kaynak kopyasını derlemek için `docker compose up -d --build` çalıştır; `0.2.0-beta.0` sürümünden yenisi çıkana kadar buna ihtiyacın var, bu adresteki ilk sürüm o olacak. İmajda `git` bulunur; bu yüzden `"history": "git"` ve `mentor-agent undo`, Git deposu olan bir vault için çalışır (önce vault klasöründe `git init` çalıştır). `/health` cevap vermeye başlayınca `docker compose ps` kapsayıcıyı healthy olarak gösterir.
6. `127.0.0.1:8787` adresini Caddy, nginx ya da TLS'li özel bir tünel üzerinden ters vekille yayınla.
7. Notları özel bir depoya yedekle: `docker compose exec life-mentor mentor-agent backup connect <owner/name>` depoya eklemen için bir anahtar yazdırır; ekledikten sonra komutu yeniden çalıştır. Bkz. [yedek](backup.tr.md). Denetim olayları, yazma makbuzları, token'lar ve hatırlatma durumu durum birimindedir ve bu yedeğe girmez. Onları da saklamak için aşağıdaki komutu çalıştır. `_lifekernel-state` öncesindeki ad klasörünün adıdır; `docker volume ls` ile kontrol et.

   ```bash
   docker run --rm -v mentor-agent_lifekernel-state:/state -v "$PWD":/backup alpine tar czf /backup/life-mentor-state.tgz -C /state .
   ```

   Birim adının başında compose proje adı bulunur; `docker volume ls` adı gösterir.

Güncellemek için `docker compose pull` ve `docker compose up -d` çalıştır.

Yeni bir makineyi yedekten kurmak için `./vaults/personal` klasörünü hiç oluşturma ya da boş bırak ve ilk başlatmadan önce `docker compose run --rm life-mentor mentor-agent backup restore <owner/name> /vaults/personal` çalıştır. İlk çalıştırma depo için bir anahtar yazdırır; ikincisi notları geri getirir.

SSH üzerinden yedek için kullanıcı numarasının (`LIFE_MENTOR_UID`) 0 ya da 500 ile 2100 arasında olması gerekir: SSH, imajın tanımadığı bir kullanıcı olarak çalışmayı reddeder.

### Kapsayıcıda agent

İmajda ne Claude Code ne de Codex bulunur. İstediğini sen kurar ve kendi hesabınla giriş yaparsın; ikisi de durum biriminde durur ve yeni bir imajdan sonra da kalır.

```bash
npm run cli -- agent set claude
docker compose restart
docker compose exec life-mentor mentor-agent agent install claude
docker compose exec life-mentor claude auth login
```

Codex için ilk üç komutta `codex` yaz ve `docker compose exec life-mentor codex login --device-auth` ile bitir. İlk komut ana makinedeki ayar dosyasını değiştirir; `"agent": { "runner": "claude" }` satırını dosyaya elle de ekleyebilirsin. Programı güncellemek için `agent install` komutunu yeniden çalıştır.

### Ağ

Compose dosyası ana makinedeki portu loopback'e bağlar. Bu bağlamayı koru. Dışarıya açma TLS'li ters vekil üzerinden olmalı; tercihen bir VPN ya da kimlik denetimli bir erişim katmanının arkasında.
