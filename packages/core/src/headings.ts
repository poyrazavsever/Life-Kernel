/**
 * Section headings of the starter vault in both template languages. The code and the skills name sections in
 * English; a Turkish vault carries the Turkish heading, and either name finds it.
 */
export const TURKISH_HEADINGS: Record<string, string> = {
  // Home
  "Who and what matters": "Kim ve ne önemli", "Time and planning": "Zaman ve planlama", "Shelves": "Raflar", "Memory": "Hafıza", "For agents": "Yapay zekâ için",
  // Profile, areas, goals, projects
  "Roles": "Roller", "Work and study context": "İş ve okul durumu", "Energy and rest patterns": "Enerji ve dinlenme düzeni",
  "Preferences for how an agent should talk to me": "Benimle nasıl konuşulmalı", "Topics that are private or off-limits": "Özel veya girilmeyecek konular",
  "What I am responsible for": "Sorumluluğum", "Recurring commitments": "Düzenli işler", "Current tasks": "Güncel görevler", "Standards I want to keep": "Korumak istediğim ölçüler",
  "Goal map": "Hedef haritası", "Outcome": "Sonuç", "Why it matters": "Neden önemli", "How I will know": "Bittiğini nasıl anlarım", "Linked projects and areas": "Bağlı projeler ve alanlar",
  "Tasks": "Görevler", "Sessions": "Oturumlar",
  // Decisions and sessions
  "Decision": "Karar", "Why": "Neden", "Alternatives considered": "Değerlendirilen seçenekler", "Revisit when": "Ne zaman yeniden bakılmalı",
  "Completed": "Tamamlanan", "Verified": "Doğrulanan", "Decided": "Karar verilen", "Open questions": "Açık sorular", "Next action": "Sıradaki adım", "Session summary": "Oturum özeti",
  // Daily note
  "Plan for today": "Bugünün planı", "Day summary": "Günün özeti", "Energy": "Enerji", "Done": "Yapılanlar", "Not done and why": "Yapılmayanlar ve nedeni",
  "Learned": "Öğrendiklerim", "Open loops": "Aklımda kalanlar", "Tomorrow's focus": "Yarının odağı",
  // Reviews
  "Evidence from the week": "Haftadan kanıtlar", "What moved": "İlerleyenler", "What stalled and why": "Takılanlar ve nedeni", "Capacity and energy": "Kapasite ve enerji",
  "Decisions": "Kararlar", "Next week's commitments": "Gelecek haftanın sözleri", "Evidence from the month": "Aydan kanıtlar", "Goals": "Hedefler",
  "Next month's outcomes": "Gelecek ayın sonuçları", "Evidence from the quarter": "Çeyrekten kanıtlar", "Goals by horizon": "Ufuklara göre hedefler",
  "Balance between areas": "Alanlar arası denge", "Direction for next quarter": "Gelecek çeyreğin yönü",
  // Schedule
  "Fixed commitments": "Sabit işler", "Flexible windows": "Esnek zamanlar", "Rest and protected time": "Dinlenme ve korunan zaman", "Known upcoming exceptions": "Bilinen istisnalar",
  "Stated capacity": "Beyan edilen kapasite", "Buffers": "Tamponlar", "Observed capacity": "Gözlenen kapasite", "Themes": "Temalar", "When the week breaks": "Hafta bozulursa",
  "Focus for tomorrow": "Yarın için odak", "This week": "Bu hafta", "Carried over and why": "Devredenler ve nedeni",
  // State
  "Right now": "Şu an", "In progress": "Devam edenler", "Waiting on": "Beklenenler", "Next decision needed": "Sıradaki karar",
  "Waiting for an answer": "Cevap bekleyenler", "Answered": "Cevaplananlar",
  // Method
  "Chosen approach": "Seçilen yöntem", "Daily circle": "Günlük daily", "Weekly review": "Haftalık değerlendirme", "Rhythm": "Ritim", "Plan-update rules": "Plan güncelleme kuralları", "Tone": "Üslup",
  // Companion
  "Character": "Karakter", "Look": "Görünüm", "Things to remember about how we talk": "Konuşmamız hakkında hatırlanacaklar",
  // Course, book, idea, finance
  "Why I am taking it": "Neden alıyorum", "Progress": "İlerleme", "Notes": "Notlar", "Why I am reading it": "Neden okuyorum", "Ideas worth keeping": "Saklamaya değer fikirler",
  "What I will do differently": "Neyi farklı yapacağım", "The idea": "Fikir", "Why it could matter": "Neden işe yarayabilir", "Smallest next step": "En küçük sonraki adım",
  "What it covers": "Neyi kapsıyor", "Amounts and dates": "Tutarlar ve tarihler",
  // Mentorship, lesson
  "Where I stand": "Şu an neredeyim", "How we work": "Nasıl çalışıyoruz", "Roadmap": "Yol haritası", "Practice": "Tekrar", "Hard spots": "Zorlandığım yerler",
  "The point": "İşin özü", "Example": "Örnek", "Mistakes and why": "Yanlışlar ve nedeni", "On my own": "Kendi başıma"
};

const ENGLISH_HEADINGS = Object.fromEntries(Object.entries(TURKISH_HEADINGS).map(([english, turkish]) => [turkish, english]));

/** The same section's heading in the other template language, if it has one. */
export function otherHeading(heading: string): string | undefined {
  return (Object.hasOwn(TURKISH_HEADINGS, heading) ? TURKISH_HEADINGS[heading] : undefined) ?? (Object.hasOwn(ENGLISH_HEADINGS, heading) ? ENGLISH_HEADINGS[heading] : undefined);
}
