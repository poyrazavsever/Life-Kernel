# Yedek

*[English](backup.md)*

Notların, özel bir Git reposunda bir kopya tutabilir. Makine kaybolursa yenisi yalnızca bu kopyadan kurulur.

## Bağla

[GitHub CLI](https://cli.github.com) ile giriş yaptıysan (`gh auth login`) tek komut yeter. `life-mentor-<vault>` adında özel bir repo açar ve bağlar:

```bash
mentor-agent backup connect
```

Başka bir ad için `mentor-agent backup connect hesap/repo` yaz. GitHub CLI yoksa **boş ve özel** bir repoyu kendin aç, aynı komutu çalıştır. Komut bir anahtar gösterir; onu reponun **Settings, Deploy keys** sayfasına **Allow write access** işaretli olarak ekle ve komutu yeniden çalıştır.

Başka bir Git sunucusunun SSH adresi de aynı şekilde çalışır. Harici disk ya da NAS gibi bir klasörün tam yolu için anahtar gerekmez.

## Bağladıktan sonra

- Her yazma, önceden olduğu gibi hemen commit'lenir. Sunucu beş dakikada bir, Obsidian'da ya da başka bir düzenleyicide yaptığın değişiklikleri de commit'ler ve yenileri gönderir.
- Kopyada notlar, geçmişleri ve yeni bir makinenin ihtiyaç duyduğu ayarlar vardır: rotalar, saat dilimi, hatırlatmalar ve hangi agent'ın cevap verdiği. Gizli bilgiler asla girmez: `.env`, anahtarlar, bağlı uygulamalar ve kütüphanedeki konuşmalar makinede kalır. Denetim kaydı da girmez; bu yüzden geri yüklemeden sonra **Değişiklikler** boş başlar, geçmişin kendisi yerindedir.
- Sunucunun anahtarı yalnızca o repoyu açar. Agent'lara ne anahtar ne de Git verilir.
- Herkese açık repo reddedilir; sonradan herkese açık yapılırsa da.

Kütüphanedeki **Bağlantılar** sayfası son kopyanın ne zaman alındığını gösterir. Yedek durursa orada bir işaret çıkar ve bildirim kanallarına bir kez haber gider. Kısa kesintiler bildirilmez.

## Kopyada ayrıca değişiklik varsa

Bu, iki makine aynı repoyu kullanınca ya da notları GitHub'da düzenleyince olur. İki tarafta da hiçbir şeyin üzerine yazılmaz. Kütüphane sana sorar:

- iki taraf farklı yerleri değiştirdiyse **Birleştir** ikisini bir araya getirir;
- ikisi de aynı satırları değiştirdiyse orada hangi tarafın kalacağını sen seçersin. Diğeri geçmişte durur. Bir tarafın sildiği, diğerinin değiştirdiği not kalır.

Terminalde: `mentor-agent backup resolve --keep here` (ya da `--keep backup`).

Tek bir repoyu aynı anda iki makinede çalışmak için kullanma; ikinci bilgisayarı birincinin sunucusuna bağla.

## Yeni bir makineyi kopyadan kur

```bash
curl -fsSL https://raw.githubusercontent.com/poyrazavsever/life-mentor-agent/main/install.sh | sh -s -- --restore hesap/repo
```

GitHub CLI ile giriş yaptıysan hepsi bu. Yapmadıysan repoya ekleyeceğin bir anahtar gösterir, sonra komutu yeniden çalıştırırsın. Ardından yeni makinede Claude Code'a ya da Codex'e giriş yap, uygulamalarını ve bilgisayarlarını yeniden bağla. Eski makinenin anahtarını GitHub'dan sil.

Zaten kurulu bir yerde: `mentor-agent backup restore hesap/repo <boş klasör>`.

## Komutlar

| Komut | Ne yapar |
| --- | --- |
| `mentor-agent backup status` | Repoyu, son kopyayı ve varsa sorunu gösterir |
| `mentor-agent backup now` | Hemen kopyalar |
| `mentor-agent backup resolve --keep <here\|backup>` | İki tarafı birleştirir |
| `mentor-agent backup disconnect` | Durdurur ve bu makinedeki anahtarı siler. Repo kalır |

Her komut `--vault <id>` alır; her vault'un kendi reposu olur.
