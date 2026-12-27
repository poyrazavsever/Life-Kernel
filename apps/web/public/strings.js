// Everything the studio says, in both languages.
export const STRINGS = {
  en: {
    title: "Companion studio", language: "Türkçe", signOut: "Sign out",
    signInTitle: "Meet your companion", signInHelp: "Enter the owner secret of this server. On your own computer that can be the API token.", secret: "Owner secret", signIn: "Sign in",
    steps: { look: "Look", personality: "Personality", purpose: "Purpose" },
    name: "Name", namePlaceholder: "Give them a name", skin: "Skin", color: "Color", none: "None", shuffle: "Surprise me", reset: "Start over",
    categories: { hair: "Hair", headwear: "Head", face: "Face", top: "Top", bottom: "Bottom", accessory: "Extra" },
    moves: { idle: "Stand", walk: "Walk", read: "Read", talk: "Talk" },
    sliders: {
      warmth: ["Warmth", "Calm, a little distant", "Like a close friend"], directness: ["Directness", "Gentle questions", "Plain speech"],
      humor: ["Humor", "Serious", "Light jokes"], talkativeness: ["Talkativeness", "A sentence or two", "Explains at length"],
      accountability: ["Follow-up", "Leaves it to you", "Asks about promises"], outlook: ["Outlook", "Practical", "Reflective"]
    },
    personalityHelp: "Your companion speaks this way when you plan, close the day, or review the week. It stays out of coding and other work.",
    purposeHelp: "Choose one or more. This decides the first questions, the first shelves, and what your meetings cover.",
    purposes: {
      life: ["Organize my life", "Routines, responsibilities, and a week that holds together"], goals: ["Keep my goals moving", "A few goals that matter, and someone who remembers them"],
      career: ["Projects and career", "Finish what you start and see the proof"], learning: ["Learning and school", "Courses, exams, and books, at a pace that works"]
    },
    save: "Save", saving: "Saving", saved: "Saved", unsaved: "Not saved yet",
    colors: { red: "Coral", orange: "Orange", yellow: "Yellow", green: "Green", blue: "Blue", purple: "Purple", pink: "Pink", brown: "Brown", cream: "Cream", grey: "Grey", ink: "Ink", chestnut: "Chestnut", blonde: "Blonde", ginger: "Ginger", silver: "Silver", light: "Light", fair: "Fair", tan: "Tan", deep: "Deep" },
    errors: {
      wrong_secret: "That secret is not right.", locked: "Too many wrong tries. Try again in 15 minutes.", signed_out: "You were signed out. Sign in again; your changes are still here.",
      changed: "Your companion was changed somewhere else. Reload the page to see it.", invalid: "The name can contain letters, numbers, spaces, and . ' -", no_companion: "This vault has no companion yet. Run \"life-mentor migrate\" for it and restart the server.",
      origin: "Open the studio from its own address.", offline: "The server did not answer. Your changes are still here; try again.", failed: "That did not work. Try again."
    }
  },
  tr: {
    title: "Karakter stüdyosu", language: "English", signOut: "Çıkış yap",
    signInTitle: "Yoldaşınla tanış", signInHelp: "Bu sunucunun sahip parolasını yaz. Kendi bilgisayarında bu, API anahtarın olabilir.", secret: "Sahip parolası", signIn: "Giriş yap",
    steps: { look: "Görünüm", personality: "Kişilik", purpose: "Amaç" },
    name: "Adı", namePlaceholder: "Ona bir ad ver", skin: "Ten", color: "Renk", none: "Yok", shuffle: "Şaşırt beni", reset: "Baştan başla",
    categories: { hair: "Saç", headwear: "Başlık", face: "Yüz", top: "Üst", bottom: "Alt", accessory: "Aksesuar" },
    moves: { idle: "Dur", walk: "Yürü", read: "Oku", talk: "Konuş" },
    sliders: {
      warmth: ["Samimiyet", "Sakin, biraz mesafeli", "Yakın arkadaş gibi"], directness: ["Doğrudanlık", "Yumuşak sorular", "Açık sözlü"],
      humor: ["Mizah", "Ciddi", "Hafif şakalar"], talkativeness: ["Konuşkanlık", "Bir iki cümle", "Uzun uzun anlatır"],
      accountability: ["Hesap sorma", "Takibi sana bırakır", "Verdiğin sözü sorar"], outlook: ["Bakış açısı", "Pratik", "Düşünsel"]
    },
    personalityHelp: "Yoldaşın plan yaparken, günü kapatırken ve haftayı değerlendirirken böyle konuşur. Kod yazarken ve diğer işlerde araya girmez.",
    purposeHelp: "Bir veya birkaçını seç. İlk soruları, ilk rafları ve toplantılarda konuşulanları bu belirler.",
    purposes: {
      life: ["Hayatımı düzenle", "Rutinler, sorumluluklar ve dağılmayan bir hafta"], goals: ["Hedeflerimi canlı tut", "Önemli birkaç hedef ve onları unutmayan biri"],
      career: ["Projeler ve kariyer", "Başladığını bitir, kanıtını gör"], learning: ["Öğrenme ve okul", "Dersler, sınavlar ve kitaplar, sana uyan hızda"]
    },
    save: "Kaydet", saving: "Kaydediliyor", saved: "Kaydedildi", unsaved: "Henüz kaydedilmedi",
    colors: { red: "Mercan", orange: "Turuncu", yellow: "Sarı", green: "Yeşil", blue: "Mavi", purple: "Mor", pink: "Pembe", brown: "Kahverengi", cream: "Krem", grey: "Gri", ink: "Lacivert", chestnut: "Kestane", blonde: "Sarışın", ginger: "Kızıl", silver: "Gümüş", light: "Açık", fair: "Çok açık", tan: "Buğday", deep: "Koyu" },
    errors: {
      wrong_secret: "Bu parola doğru değil.", locked: "Çok fazla yanlış deneme oldu. 15 dakika sonra tekrar dene.", signed_out: "Oturumun kapandı. Tekrar giriş yap; değişikliklerin duruyor.",
      changed: "Yoldaşın başka bir yerden değiştirildi. Görmek için sayfayı yenile.", invalid: "Adda harf, rakam, boşluk ve . ' - kullanılabilir.", no_companion: "Bu vault'ta henüz yoldaş yok. Vault için \"life-mentor migrate\" komutunu çalıştırıp sunucuyu yeniden başlat.",
      origin: "Stüdyoyu kendi adresinden aç.", offline: "Sunucu cevap vermedi. Değişikliklerin duruyor; tekrar dene.", failed: "Bu olmadı. Tekrar dene."
    }
  }
};

const LINES = {
  en: {
    hello: ["Good evening.", "Hi, good to see you.", "Hey you! I was hoping you'd drop by."],
    point: ["How did the presentation go today?", "The presentation is still open.", "The presentation is still not done, and it is due Friday."],
    promise: ["", "", "On Monday you said you would finish it today. What happened?"],
    detail: "You have three free hours tomorrow, and the last two sections are the longest, so I would start there.",
    outlook: ["Next step: 30 minutes on the last two slides, tomorrow at 10.", "Shall we find a time for it?", "What would finishing it mean to you this week?"],
    joke: "The slides won't write themselves. I asked."
  },
  tr: {
    hello: ["İyi akşamlar.", "Merhaba, seni görmek güzel.", "Hey, hoş geldin! Ben de seni bekliyordum."],
    point: ["Bugün sunum nasıl gitti?", "Sunum hâlâ açık duruyor.", "Sunum hâlâ bitmedi ve cuma günü teslim."],
    promise: ["", "", "Pazartesi bugün bitireceğini söylemiştin. Ne oldu?"],
    detail: "Yarın üç saatin boş ve en uzun iki bölüm sona kaldı; ben olsam oradan başlardım.",
    outlook: ["Sıradaki adım: yarın 10.00'da son iki slayta 30 dakika.", "Ona bir zaman bulalım mı?", "Bunu bitirmek bu hafta senin için ne demek olurdu?"],
    joke: "Slaytlar kendi kendini yazmıyor. Sordum."
  }
};

/** An example of how these settings sound, so a slider can be heard while it moves. */
export function sampleSpeech(language, settings) {
  const lines = LINES[language];
  const level = (slider) => settings[slider] <= 2 ? 0 : settings[slider] >= 4 ? 2 : 1;
  const parts = [lines.hello[level("warmth")], lines.point[level("directness")], lines.promise[level("accountability")]];
  if (level("talkativeness") === 2) parts.push(lines.detail);
  if (level("humor") === 2) parts.push(lines.joke);
  if (level("talkativeness") > 0 || level("outlook") !== 1) parts.push(lines.outlook[level("outlook")]);
  return parts.filter(Boolean).join(" ");
}
