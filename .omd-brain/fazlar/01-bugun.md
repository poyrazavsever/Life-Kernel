# Faz 1 · Ortak Bugün özeti

[Yol haritası](../yol-haritasi.md) · [Ürün senaryosu](../urun/tek-mentor.md) · [API sözleşmesi](../../docs/agent-integration.md#shared-daily-summary)

**Durum** · Yerel kabul testleri geçti. Bu faz salt okunur. Mevcut kullanıcının notlarını veya ayarlarını dönüştürmez.

## Kullanım

```sh
mentor-agent today
mentor-agent today personal --json
```

Kaynak koddan çalışırken `npm run cli -- today` kullanılabilir. MCP sunucusuna bağlanan istemci aynı özeti `mentor_today` aracıyla alır. İstek gövdesi `{"vaultId":"personal"}`. Önceden açılan MCP sunucularının yeni aracı yüklemesi için yeniden başlatılması gerekir.

Örnek bir Türkçe vault çıktısından kesit:

```text
Planlanabilir süre: 72 dk

Mentorluklar:
• SQL — Sorguyu dene
  Tekrar: JOIN
```

90 dakikadan yüzde 20 tampon çıkarılınca planlanabilir süre 72 dakikadır. Bu değer gün içinde harcanmış süreyi düşmez. Kapasite belirtilmemişse JSON alanı null olur. Açıkça sıfır girildiyse sıfır görünür.

## Doğrulama

| Kontrol | Sonuç |
| --- | --- |
| Derleme, lint, tip kontrolü | Geçti |
| Tam test paketi | 456 geçti, macOS üzerinde Windows’a özel 1 test atlandı |
| CLI doğrulaması | 38 not geçerli. Türkçe örnek vault’ta CLI JSON ve salt okunur MCP yanıtı birebir eşleşti. |
| Sınır durumları | Gün değişimi, eksik ve sıfır kapasite, gizli ve duraklatılan odalar, görev ile tekrarın ayrılması, odak önceliği ve gelen kutusu geçti. |
| Telegram | Yeni mentorluk ve kapasite alanları dışarıya gönderilmiyor. |
| Başlık denetimi | 3 test geçti |

## Yerel hız ölçümü

Aynı makinede Türkçe başlangıç vault’una yaklaşık 1 KB büyüklüğünde 1.000 yapay proje notu eklendi. Her sürümde bir ısınma çağrısından sonra dokuz ayrı Node sürecinde derlenmiş CLI ile `today --json` çalıştırıldı. Süreye süreç başlangıcı dahildir.

| Sürüm | Medyan | En düşük – en yüksek |
| --- | ---: | ---: |
| Önceki sürüm | 468 ms | 434 – 487 ms |
| Faz 1 | 186 ms | 181 – 190 ms |

Bu örnekte medyan süre yaklaşık %60 azaldı. İki tam gündem yerine görevler, gelen kutusu ve mentorluklar aynı taramada toplanıyor. Hâlâ her çağrıda Markdown dosyaları taranıyor. Bu ölçüm Faz 7’deki 10.000 not ve p95 hedefini doğrulamaz.

## Sonraki adım

Faz 2’de iki yetkili istemci arasında aynı hedefin kaynaklı ve çakışma denetimli güncellenmesini sınayacağız. Bu fazda canlı model, yeni web arayüzü veya gerçek cihaz testi yapılmadı.
