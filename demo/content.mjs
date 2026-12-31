// The invented library of the live demo. Deniz and everything here is made up; keep it that way.
// `day(n)` is the date n days from today, so the demo never looks old when it is built again.


export const COMPANION = {
  name: "Mavi", settings: { warmth: 4, directness: 3, humor: 3, talkativeness: 2, accountability: 3, outlook: 3, curiosity: 4, initiative: 3, structure: 3, pace: 3 },
  look: { skin: "tan", hair: "bob", hair_color: "chestnut", headwear: "beanie", headwear_color: "blue", face: "round-glasses", top: "hoodie", top_color: "green", bottom: "trousers", bottom_color: "ink", accessory: "scarf", accessory_color: "yellow" }
};

export const CONTENT = {
  en: ({ day }) => {
    const projects = { site: "projects/Portfolio site.md", zine: "projects/Campus zine.md" };
    const daily = (n, energy, summary, done, open, next) => ({ path: `daily/${day(n)}.md`, type: "daily", area: "life", at: n, fields: { energy, circle: "done" }, source: "daily circle",
      body: `# ${day(n)} — Daily Circle\n\n## Day summary\n\n${summary}\n\n## Energy\n\n${energy}\n\n## Done\n\n${done.map((line) => `- [x] ${line}`).join("\n")}\n\n## Open loops\n\n${open}\n\n## Tomorrow's focus\n\n${next}\n` });
    return {
      notes: [
        { path: "goals/Publish my portfolio.md", type: "goal", area: "work", at: -20, fields: { horizon: "short" }, body: "# Publish my portfolio\n\n## Outcome\n\nA small site with three projects that I am not embarrassed to send to anyone.\n\n## Why it matters\n\nInternship applications open in spring, and today I have only a folder of screenshots.\n\n## How I will know\n\nThe address is in my applications, and two people outside school have seen it.\n\n## Linked projects and areas\n\n- [[projects/Portfolio site]]\n- [[areas/Design]]\n" },
        { path: "goals/Walk three times a week.md", type: "goal", area: "health", at: -20, fields: { horizon: "short" }, body: "# Walk three times a week\n\n## Outcome\n\nThree walks of at least half an hour, in any weather that is not dangerous.\n\n## Why it matters\n\nI sleep better and get my best ideas outside.\n" },
        { path: "goals/Read English without a dictionary.md", type: "goal", area: "learning", at: -19, fields: { horizon: "medium" }, body: "# Read English without a dictionary\n\n## Outcome\n\nA design book in English from cover to cover.\n\n- [[books/The Design of Everyday Things]]\n" },
        { path: projects.site, type: "project", area: "projects", at: -3, fields: { next_action: "Sketch the home page" }, body: `# Portfolio site\n\n## Outcome\n\nThree projects online, at my own address.\n\n## Tasks\n\n- [x] Choose the three projects\n- [x] Write a paragraph for each\n- [ ] Sketch the home page\n- [ ] Choose the type\n- [ ] Publish\n\n## Decisions\n\n- [[decisions/Three projects, not ten]]\n` },
        { path: projects.zine, type: "project", area: "projects", at: -6, fields: { next_action: "Ask Ece for the cover" }, body: "# Campus zine\n\n## Outcome\n\nA sixteen-page zine about the corners of the campus nobody photographs.\n\n## Tasks\n\n- [x] Collect twenty photos\n- [ ] Ask Ece for the cover\n- [ ] Find a printer that does small runs\n" },
        { path: "decisions/Three projects, not ten.md", type: "decision", area: "work", at: -9, body: "# Three projects, not ten\n\n## Decision\n\nThe portfolio shows three projects, each with the reasons behind it.\n\n## Why\n\nTen thumbnails say that I was busy. Three stories say how I think.\n\n## What I gave up\n\nThe poster series. It can come back as a second page.\n" },
        { path: "areas/Design.md", type: "area", area: "work", at: -20, body: "# Design\n\nMy studies and everything I make outside them.\n\n- [[goals/Publish my portfolio]]\n- [[projects/Portfolio site]]\n- [[projects/Campus zine]]\n" },
        { path: "areas/Body and rest.md", type: "area", area: "health", at: -20, body: "# Body and rest\n\nWalking, sleep, and one evening a week without a screen.\n\n- [[goals/Walk three times a week]]\n" },
        { path: "courses/Typography II.md", type: "course", area: "learning", at: -7, body: "# Typography II\n\nTuesdays, 09:00 to 12:00.\n\n## Next\n\n- Bring two specimens to class.\n- Final: one poster, text only.\n" },
        { path: "books/The Design of Everyday Things.md", type: "book", area: "learning", at: -4, body: "# The Design of Everyday Things\n\nReading since last month, a chapter a week.\n\n## Notes\n\n- When a door needs a sign, the door is the problem.\n- Try this on my own menu before I show it to anyone.\n" },
        { path: "ideas/A map of quiet places.md", type: "idea", area: "projects", at: -5, body: "# A map of quiet places\n\nWhere can you sit for an hour without buying anything? Could be the second issue of [[projects/Campus zine]].\n" },
        { path: "reviews/Weekly review.md", type: "weekly-review", area: "life", at: -8, body: "# Weekly review\n\n## What held\n\nTwo evenings on the portfolio, three walks.\n\n## What did not\n\nThe zine. I planned it on a school day again.\n\n## One change\n\nZine only on Saturdays.\n" },
        daily(-1, "good", "Classes until three, then a long walk home.", ["Wrote the last project paragraph", "Walked 40 minutes"], "The printer still has not answered.", "Sketch the home page, 19:00 to 20:30."),
        daily(-2, "low", "Slept badly and moved the sketch to tomorrow.", ["Read one chapter"], "Is the menu too clever?", "One paragraph, nothing more."),
        daily(-3, "good", "Chose the three projects at last.", ["Chose three projects", "Walked with Ece"], "Ece might draw the zine cover.", "Write the paragraphs."),
        daily(-4, "fine", "A slow Sunday. No screen after eight.", ["Planned the week"], "Nothing.", "Choose the projects.")
      ],
      earlier: [
        { route: "project", path: projects.site, section: "Tasks", body: "- [x] Choose the three projects\n- [x] Write a paragraph for each\n- [ ] Sketch the home page\n- [ ] Choose the type\n- [ ] Publish and send the address to two people", hoursAgo: 23 },
        { route: "plan", path: "schedule/Near-Term Plan.md", section: "Focus for tomorrow", body: "Sketch the home page of the [[projects/Portfolio site|portfolio]], 19:00 to 20:30.", hoursAgo: 22 }
      ],
      circle: [
        { route: "daily", create: `${day(0)}`, body: `# ${day(0)} — Daily Circle\n\n## Day summary\n\nWhat you told me in the demo would be here, in your own words.\n\n## Done\n\n- [x] Sketched the home page of the [[projects/Portfolio site|portfolio]]\n\n## Open loops\n\nThe printer for the [[projects/Campus zine|zine]].\n\n## Tomorrow's focus\n\nChoose the type, 19:00 to 20:00.\n` },
        { route: "plan", path: "schedule/Near-Term Plan.md", section: "Focus for tomorrow", body: "Choose the type for the [[projects/Portfolio site|portfolio]], 19:00 to 20:00." }
      ],
      wish: { route: "project", path: projects.site, section: "Tasks", body: "- [x] Choose the three projects\n- [x] Write a paragraph for each\n- [x] Sketch the home page\n- [ ] Choose the type\n- [ ] Publish and send the address to two people" },
      talk: {
        circle: ["Evening, Deniz. One thing was on the plan today: the home page sketch for the portfolio, 19:00 to 20:30.\n\nHow did it go?", "Good to know, thank you. The type is the next open step on that project.\n\nHow was your energy, and is there anything you want to put down before tomorrow?", "Done. **Today is on the shelf**, and tomorrow has one focus: choose the type, 19:00 to 20:00.\n\nI ticked off the sketch in your project note too. You can see it, and take it back, under **Changes**.\n\nSleep well, Deniz."],
        other: "This is the demo, so I only know a few lines. In your own library I would look through your notes now and tell you which book the answer came from.\n\nTo see a whole conversation, go back to the shelves and click the **Daily circle** sign."
      }
    };
  },
  tr: ({ day }) => {
    const projects = { site: "projects/Portfolyo sitesi.md", zine: "projects/Kampüs fanzini.md" };
    const daily = (n, energy, summary, done, open, next) => ({ path: `daily/${day(n)}.md`, type: "daily", area: "life", at: n, fields: { energy, circle: "done" }, source: "daily circle",
      body: `# ${day(n)} — Günlük Daily\n\n## Günün özeti\n\n${summary}\n\n## Enerji\n\n${energy}\n\n## Yapılanlar\n\n${done.map((line) => `- [x] ${line}`).join("\n")}\n\n## Aklımda kalanlar\n\n${open}\n\n## Yarının odağı\n\n${next}\n` });
    return {
      notes: [
        { path: "goals/Portfolyomu yayınlamak.md", type: "goal", area: "work", at: -20, fields: { horizon: "short" }, body: "# Portfolyomu yayınlamak\n\n## Sonuç\n\nHerkese gönül rahatlığıyla yollayabileceğim, üç projelik küçük bir site.\n\n## Neden önemli\n\nStaj başvuruları baharda açılıyor ve elimde yalnızca bir klasör dolusu ekran görüntüsü var.\n\n## Bittiğini nasıl anlarım\n\nAdres başvurularımda duruyor ve okul dışından iki kişi siteyi görmüş oluyor.\n\n## Bağlı projeler ve alanlar\n\n- [[projects/Portfolyo sitesi]]\n- [[areas/Tasarım]]\n" },
        { path: "goals/Haftada üç kez yürümek.md", type: "goal", area: "health", at: -20, fields: { horizon: "short" }, body: "# Haftada üç kez yürümek\n\n## Sonuç\n\nHer biri en az yarım saatlik üç yürüyüş.\n\n## Neden önemli\n\nDaha iyi uyuyorum ve en iyi fikirlerim dışarıda geliyor.\n" },
        { path: "goals/İngilizceyi sözlüksüz okumak.md", type: "goal", area: "learning", at: -19, fields: { horizon: "medium" }, body: "# İngilizceyi sözlüksüz okumak\n\n## Sonuç\n\nBir tasarım kitabını baştan sona İngilizce bitirmek.\n\n- [[books/Gündelik Şeylerin Tasarımı]]\n" },
        { path: projects.site, type: "project", area: "projects", at: -3, fields: { next_action: "Ana sayfayı çiz" }, body: "# Portfolyo sitesi\n\n## Sonuç\n\nKendi adresimde yayında olan üç proje.\n\n## Görevler\n\n- [x] Üç projeyi seç\n- [x] Her biri için bir paragraf yaz\n- [ ] Ana sayfayı çiz\n- [ ] Yazı tipini seç\n- [ ] Yayınla\n\n## Kararlar\n\n- [[decisions/On değil üç proje]]\n" },
        { path: projects.zine, type: "project", area: "projects", at: -6, fields: { next_action: "Kapak için Ece'ye sor" }, body: "# Kampüs fanzini\n\n## Sonuç\n\nKampüsün kimsenin fotoğraflamadığı köşeleri üzerine on altı sayfalık bir fanzin.\n\n## Görevler\n\n- [x] Yirmi fotoğraf topla\n- [ ] Kapak için Ece'ye sor\n- [ ] Az sayıda basan bir matbaa bul\n" },
        { path: "decisions/On değil üç proje.md", type: "decision", area: "work", at: -9, body: "# On değil üç proje\n\n## Karar\n\nPortfolyoda üç proje olacak, her biri nedenleriyle anlatılacak.\n\n## Neden\n\nOn küçük görsel meşgul olduğumu söyler. Üç hikâye nasıl düşündüğümü gösterir.\n\n## Vazgeçtiğim\n\nAfiş serisi. İkinci sayfa olarak geri gelebilir.\n" },
        { path: "areas/Tasarım.md", type: "area", area: "work", at: -20, body: "# Tasarım\n\nOkul ve onun dışında ürettiğim her şey.\n\n- [[goals/Portfolyomu yayınlamak]]\n- [[projects/Portfolyo sitesi]]\n- [[projects/Kampüs fanzini]]\n" },
        { path: "areas/Beden ve dinlenme.md", type: "area", area: "health", at: -20, body: "# Beden ve dinlenme\n\nYürüyüş, uyku ve haftada bir ekransız akşam.\n\n- [[goals/Haftada üç kez yürümek]]\n" },
        { path: "courses/Tipografi II.md", type: "course", area: "learning", at: -7, body: "# Tipografi II\n\nSalı, 09.00-12.00.\n\n## Sırada\n\n- Derse iki yazı örneği getir.\n- Final: yalnızca yazıdan oluşan bir afiş.\n" },
        { path: "books/Gündelik Şeylerin Tasarımı.md", type: "book", area: "learning", at: -4, body: "# Gündelik Şeylerin Tasarımı\n\nGeçen aydan beri haftada bir bölüm okuyorum.\n\n## Notlar\n\n- Bir kapının tabelaya ihtiyacı varsa sorun kapıdadır.\n- Kimseye göstermeden önce bunu kendi menümde dene.\n" },
        { path: "ideas/Sessiz yerler haritası.md", type: "idea", area: "projects", at: -5, body: "# Sessiz yerler haritası\n\nHiçbir şey satın almadan bir saat nerede oturulur? [[projects/Kampüs fanzini|Fanzinin]] ikinci sayısı olabilir.\n" },
        { path: "reviews/Haftalık değerlendirme.md", type: "weekly-review", area: "life", at: -8, body: "# Haftalık değerlendirme\n\n## Tutanlar\n\nPortfolyoya iki akşam, üç yürüyüş.\n\n## Tutmayanlar\n\nFanzin. Yine okul gününe koymuşum.\n\n## Tek değişiklik\n\nFanzin yalnızca cumartesi.\n" },
        daily(-1, "iyi", "Üçe kadar ders, sonra eve uzun bir yürüyüş.", ["Son projenin paragrafını yazdım", "40 dakika yürüdüm"], "Matbaa hâlâ cevap vermedi.", "Ana sayfayı çiz, 19.00-20.30."),
        daily(-2, "düşük", "Kötü uyudum, çizimi yarına bıraktım.", ["Bir bölüm okudum"], "Menü fazla mı zekice?", "Yalnızca bir paragraf."),
        daily(-3, "iyi", "Sonunda üç projeyi seçtim.", ["Üç projeyi seçtim", "Ece'yle yürüdüm"], "Fanzin kapağını Ece çizebilir.", "Paragrafları yaz."),
        daily(-4, "idare eder", "Yavaş bir gündü. Sekizden sonra ekran yok.", ["Haftayı planladım"], "Yok.", "Projeleri seç.")
      ],
      earlier: [
        { route: "project", path: projects.site, section: "Görevler", body: "- [x] Üç projeyi seç\n- [x] Her biri için bir paragraf yaz\n- [ ] Ana sayfayı çiz\n- [ ] Yazı tipini seç\n- [ ] Yayınla ve adresi iki kişiye gönder", hoursAgo: 23 },
        { route: "plan", path: "schedule/Near-Term Plan.md", section: "Yarın için odak", body: "[[projects/Portfolyo sitesi|Portfolyonun]] ana sayfasını çiz, 19.00-20.30.", hoursAgo: 22 }
      ],
      circle: [
        { route: "daily", create: `${day(0)}`, body: `# ${day(0)} — Günlük Daily\n\n## Günün özeti\n\nDemoda anlattıkların, senin cümlelerinle burada dururdu.\n\n## Yapılanlar\n\n- [x] [[projects/Portfolyo sitesi|Portfolyonun]] ana sayfasını çizdim\n\n## Aklımda kalanlar\n\n[[projects/Kampüs fanzini|Fanzin]] için matbaa.\n\n## Yarının odağı\n\nYazı tipini seç, 19.00-20.00.\n` },
        { route: "plan", path: "schedule/Near-Term Plan.md", section: "Yarın için odak", body: "[[projects/Portfolyo sitesi|Portfolyo]] için yazı tipini seç, 19.00-20.00." }
      ],
      wish: { route: "project", path: projects.site, section: "Görevler", body: "- [x] Üç projeyi seç\n- [x] Her biri için bir paragraf yaz\n- [x] Ana sayfayı çiz\n- [ ] Yazı tipini seç\n- [ ] Yayınla ve adresi iki kişiye gönder" },
      talk: {
        circle: ["İyi akşamlar Deniz. Bugünün planında tek şey vardı: portfolyonun ana sayfasını çizmek, 19.00-20.30.\n\nNasıl geçti?", "Anladım, teşekkürler. O projede sıradaki açık adım yazı tipini seçmek.\n\nEnerjin nasıldı, yarına geçmeden bırakmak istediğin bir şey var mı?", "Tamam. **Bugün rafa kondu**, yarının da tek odağı var: yazı tipini seçmek, 19.00-20.00.\n\nEskizi proje notunda da tamamlandı olarak işaretledim. **Değişiklikler** altında görebilir, istersen geri alabilirsin.\n\nİyi uykular Deniz."],
        other: "Burası demo, o yüzden yalnızca birkaç cümle biliyorum. Kendi kütüphanende şimdi notlarına bakar, cevabın hangi kitaptan geldiğini de söylerdim.\n\nBaştan sona bir konuşma görmek için raflara dönüp **Günlük değerlendirme** tabelasına tıkla."
      }
    };
  }
};
