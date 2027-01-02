# Faz 2 · Konuşmadan ortak hafızaya

[Proje hafızası](../index.md) · [Yol haritası](../yol-haritasi.md)

## Kabul senaryosu

A kariyer hedefi olarak “İki örnek proje yayımla” kaydını önizler. B henüz bir şey görmez. A onaylayınca B hedefi ve kaynağını okur. Aynı isteğin tekrarı ikinci kayıt oluşturmaz. Yalnızca iş vault’una erişebilen C kişisel hedefi ve denetim izini göremez.

“Bir projeye odaklanacağım” denince mentör eski ve yeni sonucu gösterip tek soru sorar. Yanıt gelene kadar hedef değişmez. Başka bir istemci önce yazarsa eski sürüm reddedilir. Kullanıcı değişikliği geri aldığında B ilk hedefi tekrar görür. Kararlar, kullanıcının beyanları ve mentörün yorumları hedefle ilişkilendirilir ve birbirinden ayırt edilir.

## Teslim edilen akış

Sohbet mesajında **Plana kaydet** seçildiğinde kullanıcı mesajı beyan, mentörün yanıtı yorum olarak açılır. Kayıt türü, hedef, başlık ve metin değiştirilebilir. Önizleme diske yazmaz. Başarılı işlem dosya yolunu gösterir. Ayrı bir kişisel veri deposu veya göç gerekmez.

| Tür | Rota | Sonuç |
| --- | --- | --- |
| Hedef | `goal` | Yeni not veya mevcut hedefin yalnızca Sonuç bölümünde değişiklik |
| Karar | `decision` | Rotanın kendi durum ve inceleme kurallarıyla ayrı not |
| Kullanıcı beyanı | `session` | Kullanıcının söylediği, doğrulanmış başarı sayılmaz |
| Mentör yorumu | `session` | Mentörün çıkarımı, kullanıcı beyanından ayrı tutulur |

Her kayıt kaynak tarihini, istemci etiketini ve istek kimliğini taşır. İlgili hedef seçilirse diğer üç tür aynı vault’taki okunabilir hedefe bağlanır. İstemci adı açıklayıcıdır. Yetkilendirme için bağlantı izinleri ve denetim kaydındaki istemci kimliği kullanılır.

## Çakışma ve geri alma

- Aynı başlık başka gün tekrar gelirse yeni not açmak yerine mevcut hedefin sürümü ve önerilen değişiklik gösterilir. Birden fazla eşleşmede hedefin yolu gerekir. Farklı biçimde söylenmiş niyetleri mevcut hedefle eşleştirmek mentörün aramasına veya kullanıcının seçimine bağlıdır.
- Sonuç değişikliklerinde tek soru sorulur. Kullanıcının yanıtından sonra bile sürüm değişmişse işlem durur. Sonuç başlığı eksik veya belirsizse otomatik değişiklik yapılmaz.
- `plan_preview` ve `plan_apply` ile CLI ve REST aynı kayıt kurallarını kullanır. [Örnek istek ve komutlar](../../docs/agent-integration.md#shared-plan). Yanıtta `appliedAt` yoksa kayıt yapıldığı söylenmez.
- Git geçmişi açıkken kullanıcı `mentor-agent undo <istek-kimliği>` ile sonucu inceler ve `--apply` ile geri alır. Sonraki düzenlemeler korunur. Eski isteğin tekrarı makbuzu döndürür, geri alınan değişikliği yeniden yazmaz.

## Doğrulama

| Deneme | Sonuç |
| --- | --- |
| A, salt okunur B ve yalnızca iş vault’una yetkili C | B kaydı okudu. C kişisel notu ve denetim kaydını göremedi. B makbuzu yazma yoluyla tekrar kullanamadı. |
| Aynı istek, değişen içerik, eski sürüm | Tek yazım ve tek denetim olayı. Farklı içerik ve eski sürüm reddedildi. |
| Git geri alma | Sonraki değişikliği ezme girişimi engellendi. Son değişiklik geri alındı ve B ilk sürümü okudu. |
| CLI ve ayrı MCP süreci | Türkçe öğrenme vault’unda CLI kaydı salt okunur MCP bağlantısında aynı içerik özetiyle bulundu. |
| Tarayıcı ve HTTP | Türkçe örnek sohbette hedef oluşturma, mentör yorumunun varsayılan türü, önceki sonuç, tek soru ve aynı dosyaya güncelleme doğrulandı. Oturumsuz web isteği ve yetki dışı REST isteği reddedildi. |
| Proje kontrolleri | Derleme, tip kontrolü, lint ve demo geçti. 459 test geçti. Windows’a özgü bir test macOS’ta atlandı. CLI doğrulaması 38 notu kontrol etti. Üç başlık testi geçti. |

Tarayıcı denemesinde sentetik sohbet ve yerel test yanıtı kullanıldı. Canlı modelin farklı ifadelerle aynı hedefi bulma başarısı ve fiziksel mobil cihazlar sınanmadı. Faz 3’te ilk görüşme ve ortak haftalık zaman bütçesi ele alınacak.
