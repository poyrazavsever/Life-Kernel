// Everything the studio says, in both languages.
export const STRINGS = {
  en: {
    toRoom: "Library", title: "Companion studio", language: "Türkçe", signOut: "Sign out",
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
    room: {
      title: "Library", studio: "Companion", changes: "Changes", search: "Search the library", searching: "Searching", nothing: "No book mentions that.", top: (n) => `The best ${n} books`, results: (n) => `${n} ${n === 1 ? "book" : "books"}`,
      vault: "Vault", arrivals: "Latest", showAll: (n) => `Show all ${n}`, showLess: "Show fewer", unsorted: "Unsorted", empty: "No books yet. They appear here as you talk with your companion.",
      dress: "Your companion has no name yet.", dressLink: "Dress and name it", offline: "Connection lost. Trying again.",
      shelved: (title) => `I put “${title}” on the shelf.`, updated: (title) => `“${title}” was updated.`, shelvedMany: (n) => `I put ${n} books on the shelf.`,
      close: "Close", back: "Back to the shelves", untitled: "Untitled",
      locked: { restricted: "Agents see this only when you allow it.", none: "Agents can never open this." }, lockedShort: "locked",
      facts: { type: "Kind", area: "Shelf", status: "Status", created: "Written", updated: "Last changed", source: "Source", lastWrite: "Last agent to write", path: "File" },
      fromDay: (source, day) => `${source}, ${day}`, you: "You", api: "API connection", unknown: "Unknown", noWriter: "None recorded",
      linked: "Books that mention this one", history: "Changes to this book", previous: "Previous day", next: "Next day", days: (n) => `${n} ${n === 1 ? "day" : "days"}`, done: "done", open: "not done",
      changesTitle: "What did they change?", changesHelp: "Everything agents and you wrote through Life Mentor Agent, newest first. Edits you make directly in your files are not listed.", changesOf: (title) => `Changes to “${title}”`, allChanges: "All changes",
      noChanges: "Nothing has been written yet.", more: "Older changes", noHistory: "This vault keeps no history, so changes cannot be compared or undone. Set \"history\": \"git\" for it in the config and make its folder a Git repository.",
      kinds: { create: "New book", append: "Added text", update_section: "Rewrote a section", set_frontmatter: "Changed details", undo: "Undone" }, undone: "undone", openBook: "Open the book", noDiff: "The lines of this change were not kept.", added: "added", removed: "removed",
      undo: "Undo", confirmUndo: "Undo this change?", confirmHelp: "The book goes back to how it was before it. This is recorded too.", cancel: "Keep it", undoing: "Undoing", didUndo: "Undone. The book is back to how it was.", noUndoCreate: "A new book is not deleted. Tell your companion if it should be closed.",
      today: "Today", yesterday: "Yesterday",
      meetings: { "morning-plan": ["Morning plan", "Let's plan the day."], "daily-circle": ["Daily circle", "Let's do the circle."], "weekly-review": ["Weekly review", "Let's do the weekly review."], "monthly-review": ["Monthly review", "Let's do the monthly review."], "quarterly-review": ["Quarterly review", "Let's do the quarterly review."] },
      meetingNow: "It's time", meetingWaiting: "Waiting for you", meetingHelp: "Say this to the AI app connected to your library:", copy: "Copy", copied: "Copied",
      types: { daily: "Daily", inbox: "Inbox", goal: "Goal", project: "Project", decision: "Decision", session: "Session", course: "Course", book: "Book", idea: "Idea", finance: "Finance", area: "Life area", plan: "Plan", schedule: "Schedule", state: "State", profile: "Profile", method: "Method", companion: "Companion", outcome: "Outcome", resource: "Resource", moc: "Index", note: "Note", "weekly-review": "Weekly review", "monthly-review": "Monthly review", "quarterly-review": "Quarterly review" },
      areas: { life: "Life", projects: "Projects", learning: "Learning", finance: "Finance", system: "How this works", work: "Work", health: "Health", career: "Career" },
      statuses: { active: "active", done: "done", archived: "archived", planned: "planned", proposed: "proposed", accepted: "accepted", new: "new", inbox: "inbox", dropped: "dropped", paused: "paused", processed: "processed", superseded: "replaced" }
    },
    errors: {
      wrong_secret: "That secret is not right.", locked: "Too many wrong tries. Try again in 15 minutes.", signed_out: "You were signed out. Sign in again; your changes are still here.",
      changed: "Your companion was changed somewhere else. Reload the page to see it.", invalid: "The name can contain letters, numbers, spaces, and . ' -", no_companion: "This vault has no companion yet. Run \"life-mentor migrate\" for it and restart the server.",
      not_undoable: "This change can no longer be undone: the note changed after it.", not_found: "This book is not on the shelf any more.",
      origin: "Open this page from its own address.", offline: "The server did not answer. Your changes are still here; try again.", failed: "That did not work. Try again."
    }
  },
  tr: {
    toRoom: "Kütüphane", title: "Karakter stüdyosu", language: "English", signOut: "Çıkış yap",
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
    room: {
      title: "Kütüphane", studio: "Karakter", changes: "Değişiklikler", search: "Kütüphanede ara", searching: "Aranıyor", nothing: "Bundan bahseden kitap yok.", top: (n) => `En uygun ${n} kitap`, results: (n) => `${n} kitap`,
      vault: "Vault", arrivals: "Son gelenler", showAll: (n) => `Tümünü göster (${n})`, showLess: "Daha az göster", unsorted: "Rafsız", empty: "Henüz kitap yok. Yoldaşınla konuştukça burada belirecekler.",
      dress: "Yoldaşının henüz adı yok.", dressLink: "Giydir ve ad ver", offline: "Bağlantı koptu. Tekrar deneniyor.",
      shelved: (title) => `“${title}” kitabını rafa koydum.`, updated: (title) => `“${title}” güncellendi.`, shelvedMany: (n) => `${n} kitabı rafa koydum.`,
      close: "Kapat", back: "Raflara dön", untitled: "Adsız",
      locked: { restricted: "Agent'lar bunu yalnızca sen izin verince görür.", none: "Agent'lar bunu hiçbir zaman açamaz." }, lockedShort: "kilitli",
      facts: { type: "Tür", area: "Raf", status: "Durum", created: "Yazıldı", updated: "Son değişiklik", source: "Kaynak", lastWrite: "Son yazan agent", path: "Dosya" },
      fromDay: (source, day) => `${source}, ${day}`, you: "Sen", api: "API bağlantısı", unknown: "Bilinmiyor", noWriter: "Kayıt yok",
      linked: "Bu kitaptan bahsedenler", history: "Bu kitaptaki değişiklikler", previous: "Önceki gün", next: "Sonraki gün", days: (n) => `${n} gün`, done: "yapıldı", open: "yapılmadı",
      changesTitle: "Neyi değiştirdi?", changesHelp: "Agent'ların ve senin Life Mentor Agent üzerinden yazdığı her şey, en yenisi üstte. Dosyalarında kendi yaptığın düzenlemeler burada görünmez.", changesOf: (title) => `“${title}” kitabındaki değişiklikler`, allChanges: "Tüm değişiklikler",
      noChanges: "Henüz bir şey yazılmadı.", more: "Daha eski değişiklikler", noHistory: "Bu vault geçmiş tutmuyor; bu yüzden değişiklikler karşılaştırılamıyor ve geri alınamıyor. Ayar dosyasında bu vault için \"history\": \"git\" yaz ve klasörünü Git deposu yap.",
      kinds: { create: "Yeni kitap", append: "Metin eklendi", update_section: "Bölüm yeniden yazıldı", set_frontmatter: "Bilgiler değişti", undo: "Geri alındı" }, undone: "geri alındı", openBook: "Kitabı aç", noDiff: "Bu değişikliğin satırları saklanmamış.", added: "eklendi", removed: "silindi",
      undo: "Geri al", confirmUndo: "Bu değişiklik geri alınsın mı?", confirmHelp: "Kitap bu değişiklikten önceki hâline döner. Bu işlem de kayda geçer.", cancel: "Kalsın", undoing: "Geri alınıyor", didUndo: "Geri alındı. Kitap önceki hâline döndü.", noUndoCreate: "Yeni bir kitap silinmez. Kapatılması gerekiyorsa yoldaşına söyle.",
      today: "Bugün", yesterday: "Dün",
      meetings: { "morning-plan": ["Sabah planı", "Günü planlayalım."], "daily-circle": ["Günlük değerlendirme", "Günlük değerlendirmeyi yapalım."], "weekly-review": ["Haftalık değerlendirme", "Haftalık değerlendirmeyi yapalım."], "monthly-review": ["Aylık değerlendirme", "Aylık değerlendirmeyi yapalım."], "quarterly-review": ["Üç aylık değerlendirme", "Üç aylık değerlendirmeyi yapalım."] },
      meetingNow: "Zamanı geldi", meetingWaiting: "Seni bekliyor", meetingHelp: "Kütüphanene bağlı AI uygulamasına şunu söyle:", copy: "Kopyala", copied: "Kopyalandı",
      types: { daily: "Günlük", inbox: "Gelen kutusu", goal: "Hedef", project: "Proje", decision: "Karar", session: "Oturum", course: "Kurs", book: "Kitap", idea: "Fikir", finance: "Finans", area: "Hayat alanı", plan: "Plan", schedule: "Program", state: "Durum", profile: "Profil", method: "Yöntem", companion: "Yoldaş", outcome: "Sonuç", resource: "Kaynak", moc: "Dizin", note: "Not", "weekly-review": "Haftalık değerlendirme", "monthly-review": "Aylık değerlendirme", "quarterly-review": "Üç aylık değerlendirme" },
      areas: { life: "Hayat", projects: "Projeler", learning: "Öğrenme", finance: "Finans", system: "Burası nasıl işliyor", work: "İş", health: "Sağlık", career: "Kariyer" },
      statuses: { active: "aktif", done: "bitti", archived: "arşivde", planned: "planlandı", proposed: "önerildi", accepted: "kabul edildi", new: "yeni", inbox: "gelen kutusunda", dropped: "bırakıldı", paused: "beklemede", processed: "işlendi", superseded: "yerini yenisi aldı" }
    },
    errors: {
      wrong_secret: "Bu parola doğru değil.", locked: "Çok fazla yanlış deneme oldu. 15 dakika sonra tekrar dene.", signed_out: "Oturumun kapandı. Tekrar giriş yap; değişikliklerin duruyor.",
      changed: "Yoldaşın başka bir yerden değiştirildi. Görmek için sayfayı yenile.", invalid: "Adda harf, rakam, boşluk ve . ' - kullanılabilir.", no_companion: "Bu vault'ta henüz yoldaş yok. Vault için \"life-mentor migrate\" komutunu çalıştırıp sunucuyu yeniden başlat.",
      not_undoable: "Bu değişiklik artık geri alınamıyor: not ondan sonra değişmiş.", not_found: "Bu kitap artık rafta değil.",
      origin: "Bu sayfayı kendi adresinden aç.", offline: "Sunucu cevap vermedi. Değişikliklerin duruyor; tekrar dene.", failed: "Bu olmadı. Tekrar dene."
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
