# Mentorluk odaları

*[English](mentorships.md)*

Yoldaşın bütün hayatını bilir. Haftalarca öğreneceğin ya da üzerinde çalışacağın bir konu için, örneğin C#, bir sınav ya da topluluk önünde konuşmak, ayrı bir oda açarsın. Yoldaşın her yerde aynı kişidir; anlatışı odaya göre değişir.

İlk kapı her zaman **hayat mentorluğun**: hayatının bütünü üzerine konuşmalar ve toplantılar. Hiçbir oda onun yerine geçmez, diğerleri onun parçalarıdır. Hepsi tek bir vault'ta durur; bir odada öğrendiğin akşam değerlendirmesinde, hayatında olan da odada bilinir. Her konu için ayrı vault açman gerekmez.

Bunun için içinde bir agent olan kütüphane gerekir, bkz. [hızlı başlangıç](quickstart.tr.md). 2027'den önceki bir kurulumda önce [iki yeni klasör](upgrading.md) eklenmeli.

## Oda aç

Kütüphanede **Mentorluklar**'a, sonra **Yeni mentorluk**'a bas ve konusunu seç. Her turda birkaç numaralı soruyla bir görüşme başlar: bu konuyla ne yapmak istiyorsun, neyi yapabiliyorsun, nerede takılıyorsun, hangi kısımları senin için önemli, sana nasıl anlatılsın, ne zaman vaktin var. Anlatış için mentorun küçük bir fikri birkaç farklı biçimde anlatır; beğendiğini seçer, ne kadar ayrıntılı ve ne kadar sıkı olacağını söylersin. Yoldaşının hayatından zaten bildikleri tekrar sorulmaz. Buradan bir yol haritası çıkar. Değiştirmek istediğini söyle; hiçbir adım kilitli değildir.

## Odanın içi

Oda da kütüphane gibi bir yer: ok tuşlarıyla yürü ya da sürükle, konuşmak için mentoruna tıkla.

- **Yol haritası** duvarda asılıdır, her aşama ayrı bir kâğıtta. Birine tıklayınca yolun tamamını okursun: her adım neyi kapsıyor, o adımda ne yapacaksın.
- **Tekrar**, bugün yeniden sorulacakları gösterir.
- **Masa**, yazılım odalarında ödev klasörünün açık olup olmadığını gösterir.
- **Kitaplıkta** odanın notu ve dersleri durur.
- O an yapabileceklerin üstteki barda durur, kapı seni kütüphaneye geri götürür.

Mentorunun burada nasıl anlattığını değiştirmek ya da odayı dinlendirmek için sol üstten karakter sayfasını aç ve **Kişilik**'i seç.

## Bir ders

1. Fikrin kendisi: bildiğin bir şeyden başlar, sonra dönüp okuyabileceğin bir metin olarak kalır.
2. Birlikte çözdüğünüz küçük bir örnek.
3. Ayrı bir ekranda sorular: seçmek, boşluk doldurmak, programın ne yazacağını söylemek ya da kendi sözlerinle anlatmak.
4. Kendi başına yapacağın bir görev.
5. Sırada ne olduğu. Mentor önerir, sen karar verirsin.

**Kısa sınav** o güne kadarki her şeyi, zorlandıklarına ağırlık vererek sorar. Yanlış yaptığın konular birkaç gün sonra **Tekrar yap** altında geri gelir; birkaç kez doğru yapana kadar sürer.

## Ödev

Kodu tarayıcıda değil, kendi bilgisayarında yazarsın. [Bilgisayarını bir kez bağla](connections.tr.md), sonra görevin klasöründe şunu çalıştır ve açık bırak:

```bash
node ~/.life-mentor/link.mjs homework
```

Odada **Ödevime bak**'a bas. Mentor dosyalarını okur, derler, testleri çalıştırır ve çıkan sonuca göre cevap verir. Hiçbir dosyayı değiştirmez. Yalnızca `dotnet build` ve `dotnet test` çalıştırabilir; programını ya da başka bir aracı da çalıştırabilsin istersen komutu `--allow "dotnet run"` ile başlat. Girdi bekleyen bir program girdi alamaz.

Başka konulardaki odalarda ya da bağlı bir bilgisayar yoksa sonucu konuşmaya dosya olarak ekle.

## Geriye kalanlar

Her oda vault'unda bir nottur, her ders de öyle: özeti, örneği, yanlışların ve nedenleri. Odanın rafında ve kütüphanede dururlar; bağladığın diğer AI'lar da onları okuyabilir. Biçimleri için bkz. [vault biçimi](vault-spec.md#mentorship-rooms).
