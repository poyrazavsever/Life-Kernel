// The made-up mentorship room of the demo: its note, its lessons, one conversation, and a few questions, in both languages.

export const MENTORSHIP = {
  en: ({ day }) => {
    const path = `mentorships/${day(-9)}-c-and-net.md`;
    const lesson = (n, title, status, body) => ({ path: `lessons/${day(n)}-${title.toLowerCase().replace(/[^a-z]+/g, "-")}.md`, type: "lesson", area: "learning", at: n, fields: { mentorship: path, status }, source: "mentorship lesson", body });
    return {
      path,
      notes: [
        { path, type: "mentorship", area: "learning", at: -1, fields: { kind: "software", teaching: "examples", outfit: "hoodie", next_action: "Methods: a program in small pieces" }, source: "mentorship interview", body: `# C# and .NET\n\n## Where I am now\n\nI wrote some JavaScript for my portfolio. I have never used a typed language.\n\n## Target\n\nA small app that keeps my reading list in a database, written by me.\n\n## How we work\n\n- Two evenings a week, 45 minutes\n- First an example, then my turn\n\n## Roadmap\n\n### 1. Getting to know C#\n- [x] Set up .NET and run the first program\n- [x] Variables and types\n- [x] Conditions and loops\n- [ ] Methods: a program in small pieces\n\n### 2. Working with data\n- [ ] Lists and dictionaries\n- [ ] Asking questions with LINQ\n- [ ] Classes and records\n\n### 3. A real database\n- [ ] A first table with EF Core\n- [ ] Relations and migrations\n- [ ] The same list in MongoDB\n\n### 4. The reading list app\n- [ ] Plan the app together\n- [ ] Write it, one piece at a time\n\n## Practice\n\n- [ ] Integer division (1/5) 📅 ${day(0)}\n- [ ] for and foreach (2/5) 📅 ${day(0)}\n- [ ] Value types (3/5) 📅 ${day(5)}\n\n## What is hard for me\n\n- I forget that two whole numbers divide into a whole number.\n` },
        lesson(-8, "Variables and types", "done", "# Variables and types\n\n## In short\n\nA variable has one type, and it keeps it. `int` for whole numbers, `double` for numbers with a fraction, `string` for text.\n\n## Example\n\n```csharp\nint pages = 320;\ndouble perDay = 25.5;\n```\n\n## Mistakes and why\n\n- `7 / 2` is `3`: both are whole numbers, so the fraction is dropped.\n"),
        lesson(-1, "Conditions and loops", "done", "# Conditions and loops\n\n## In short\n\n`if` chooses, `for` counts, `foreach` walks through everything in a list.\n\n## Example\n\n```csharp\nforeach (var book in books)\n    Console.WriteLine(book);\n```\n\n## On my own\n\nPrinted my reading list with a number in front of every title.\n")
      ],
      lesson: [
        { from: "owner", text: "Let's practise what is due." },
        { from: "companion", text: "Two topics are due today: integer division, and `for` with `foreach`.\n\nHere is the one that caught you last time:\n\n```csharp\nint read = 7, books = 2;\nConsole.WriteLine(read / books);\n```\n\nThink about the types first, then about the numbers. I put four short questions on cards for you.", quiz: true }
      ],
      quiz: { title: "Division and loops", questions: [
        { type: "output", prompt: "What does this print?", code: "Console.WriteLine(7 / 2);", topic: "Integer division", accepted: ["3"], explain: "Both numbers are `int`, so the result is an `int` too. The fraction is dropped, not rounded." },
        { type: "choice", prompt: "You want `3.5`. Which line gives it?", options: ["`7 / 2`", "`7 / 2.0`", "`(double)(7 / 2)`"], topic: "Integer division", correct: [1], explain: "One `double` is enough to make the division a `double`. In the last line the division happens first, on two whole numbers, so it turns `3` into `3.0`." },
        { type: "fill", prompt: "Walk through every book in the list.", code: "___ (var book in books)\n    Console.WriteLine(book);", topic: "for and foreach", accepted: ["foreach"], explain: "`foreach` takes the items one by one, with no counter to look after." },
        { type: "multiple", prompt: "When is `for` the better choice?", options: ["You need the number of the item", "You want to go backwards", "You only read each item once"], topic: "for and foreach", correct: [0, 1], explain: "`for` gives you the index and the direction. For simply reading each item, `foreach` is shorter." }
      ] }
    };
  },
  tr: ({ day }) => {
    const path = `mentorships/${day(-9)}-c-ve-net.md`;
    const lesson = (n, name, title, status, body) => ({ path: `lessons/${day(n)}-${name}.md`, type: "lesson", area: "learning", at: n, fields: { mentorship: path, status }, source: "mentorluk dersi", body: `# ${title}\n\n${body}` });
    return {
      path,
      notes: [
        { path, type: "mentorship", area: "learning", at: -1, fields: { kind: "software", teaching: "examples", outfit: "hoodie", next_action: "Metotlar: programı küçük parçalara bölmek" }, source: "mentorluk görüşmesi", body: `# C# ve .NET\n\n## Şu an neredeyim\n\nPortfolyom için biraz JavaScript yazdım. Tipli bir dil hiç kullanmadım.\n\n## Hedef\n\nOkuma listemi veritabanında tutan, kendi yazdığım küçük bir uygulama.\n\n## Nasıl çalışıyoruz\n\n- Haftada iki akşam, 45 dakika\n- Önce örnek, sonra sıra bende\n\n## Yol haritası\n\n### 1. C# ile tanışma\n- [x] .NET'i kur, ilk programı çalıştır\n- [x] Değişkenler ve tipler\n- [x] Koşullar ve döngüler\n- [ ] Metotlar: programı küçük parçalara bölmek\n\n### 2. Veriyle çalışmak\n- [ ] Listeler ve sözlükler\n- [ ] LINQ ile soru sormak\n- [ ] Sınıflar ve record'lar\n\n### 3. Gerçek bir veritabanı\n- [ ] EF Core ile ilk tablo\n- [ ] İlişkiler ve migration'lar\n- [ ] Aynı liste MongoDB'de\n\n### 4. Okuma listesi uygulaması\n- [ ] Uygulamayı birlikte planla\n- [ ] Parça parça yaz\n\n## Tekrar\n\n- [ ] Tam sayı bölmesi (1/5) 📅 ${day(0)}\n- [ ] for ve foreach (2/5) 📅 ${day(0)}\n- [ ] Değer tipleri (3/5) 📅 ${day(5)}\n\n## Zorlandığım yerler\n\n- İki tam sayının bölümünün yine tam sayı olduğunu unutuyorum.\n` },
        lesson(-8, "degiskenler-ve-tipler", "Değişkenler ve tipler", "done", "## İşin özü\n\nHer değişkenin tek bir tipi vardır ve değişmez. Tam sayı için `int`, kesirli sayı için `double`, metin için `string`.\n\n## Örnek\n\n```csharp\nint sayfa = 320;\ndouble gunluk = 25.5;\n```\n\n## Yanlışlar ve nedeni\n\n- `7 / 2` sonucu `3`: ikisi de tam sayı olduğu için kesir atılır.\n"),
        lesson(-1, "kosullar-ve-donguler", "Koşullar ve döngüler", "done", "## İşin özü\n\n`if` seçer, `for` sayar, `foreach` listedeki her şeyi tek tek gezer.\n\n## Örnek\n\n```csharp\nforeach (var kitap in kitaplar)\n    Console.WriteLine(kitap);\n```\n\n## Kendi başıma\n\nOkuma listemi, her başlığın önüne sıra numarası koyarak yazdırdım.\n")
      ],
      lesson: [
        { from: "owner", text: "Zamanı gelen konuları tekrar edelim." },
        { from: "companion", text: "Bugün iki konunun zamanı geldi: tam sayı bölmesi ve `for` ile `foreach`.\n\nGeçen sefer seni şaşırtan şuydu:\n\n```csharp\nint okunan = 7, kitap = 2;\nConsole.WriteLine(okunan / kitap);\n```\n\nÖnce tiplere bak, sonra sayılara. Senin için kartlara dört kısa soru koydum.", quiz: true }
      ],
      quiz: { title: "Bölme ve döngüler", questions: [
        { type: "output", prompt: "Bu kod ne yazar?", code: "Console.WriteLine(7 / 2);", topic: "Tam sayı bölmesi", accepted: ["3"], explain: "İki sayı da `int`, bu yüzden sonuç da `int`. Kesir yuvarlanmaz, atılır." },
        { type: "choice", prompt: "Sonucun `3.5` olmasını istiyorsun. Hangi satır bunu verir?", options: ["`7 / 2`", "`7 / 2.0`", "`(double)(7 / 2)`"], topic: "Tam sayı bölmesi", correct: [1], explain: "Bölmenin `double` olması için sayılardan birinin `double` olması yeter. Son satırda önce iki tam sayı bölünür, sonra `3` değeri `3.0` olur." },
        { type: "fill", prompt: "Listedeki her kitabı sırayla gez.", code: "___ (var kitap in kitaplar)\n    Console.WriteLine(kitap);", topic: "for ve foreach", accepted: ["foreach"], explain: "`foreach` öğeleri tek tek verir, takip edeceğin bir sayaç yoktur." },
        { type: "multiple", prompt: "`for` hangi durumlarda daha iyi bir seçim?", options: ["Öğenin sıra numarası gerekiyorsa", "Sondan başa gitmek istiyorsan", "Her öğeyi yalnızca bir kez okuyorsan"], topic: "for ve foreach", correct: [0, 1], explain: "`for` sana sırayı ve yönü verir. Yalnızca okumak için `foreach` daha kısadır." }
      ] }
    };
  }
};
