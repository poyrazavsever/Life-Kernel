// Everything the studio says, in both languages.
export const STRINGS = {
  en: {
    goOn: "Back to the library", title: "Companion studio", language: "Türkçe", signOut: "Sign out",
    signInTitle: "Meet your companion", signInHelp: "Enter the password the installer showed. If this server has its own address, that is the owner secret.", secret: "Password", signIn: "Sign in",
    steps: { look: "Look", personality: "Personality", purpose: "Purpose" },
    name: "Name", namePlaceholder: "Give them a name", skin: "Skin", color: "Color", none: "None", shuffle: "Surprise me", reset: "Start over",
    categories: { hair: "Hair", headwear: "Head", face: "Face", top: "Top", bottom: "Bottom", accessory: "Extra" },
    sliders: {
      warmth: ["Warmth", "Calm, a little distant", "Like a close friend"], directness: ["Directness", "Gentle questions", "Plain speech"],
      humor: ["Humor", "Serious", "Light jokes"], talkativeness: ["Talkativeness", "A sentence or two", "Explains at length"],
      accountability: ["Follow-up", "Leaves it to you", "Asks about promises"], outlook: ["Outlook", "Practical", "Reflective"],
      curiosity: ["Curiosity", "Asks what is needed", "Keeps asking"], initiative: ["Initiative", "Waits to be asked", "Brings things up"],
      structure: ["Structure", "Free conversation", "Clear steps"], pace: ["Pace", "Slow and patient", "Fast and demanding"]
    },
    personalityHelp: "Your companion speaks this way when you plan, close the day, or review the week, and teaches this way in every mentorship room. It stays out of coding and other work.",
    purposeHelp: "Choose one or more. This decides the first questions, the first shelves, and what your meetings cover.",
    purposes: {
      life: ["Organize my life", "Routines, responsibilities, and a week that holds together"], goals: ["Keep my goals moving", "A few goals that matter, and someone who remembers them"],
      career: ["Projects and career", "Finish what you start and see the proof"], learning: ["Learning and school", "Courses, exams, and books, at a pace that works"],
      health: ["Health and energy", "Sleep, movement, rest, and what changes them"], money: ["Money in order", "Regular payments, saving, and fewer surprises"],
      habits: ["Habits and focus", "One habit at a time, and the moment where it breaks"], creating: ["Making things", "Videos, writing, or a product, from idea to public"]
    },
    saving: "Saving", saved: "Saved", retry: "Try again",
    colors: { red: "Coral", orange: "Orange", yellow: "Yellow", green: "Green", blue: "Blue", purple: "Purple", pink: "Pink", brown: "Brown", cream: "Cream", grey: "Grey", ink: "Ink", chestnut: "Chestnut", blonde: "Blonde", ginger: "Ginger", silver: "Silver", light: "Light", fair: "Fair", tan: "Tan", deep: "Deep" },
    rooms: {
      tab: "Mentorships", title: "Your mentorships", help: "Your life mentorship is always here; every other door is one subject. The companion is the same everywhere, and all of it stands in one library.", life: "Life mentorship", lifeHelp: "Your whole life", add: "New mentorship", addHelp: "Pick a subject", fresh: "Waiting for you", due: (n) => `${n} to practise`, progress: (done, total) => `${done} of ${total} steps`,
      which: "What do you want to learn?", name: "Name of the room", names: { software: "C# and .NET", study: "Statistics final", economy: "Reading the economy", life: "Speaking in public", blank: "Chess" },
      kinds: { software: ["Software", "Languages, databases, and programs you write yourself"], study: ["School or an exam", "A course or an exam with a date"], economy: ["Economy", "Money, prices, and the news behind them"], life: ["A part of life", "One change, in small steps"], blank: ["Something else", "Any subject; the interview shapes it"] },
      then: "Next comes an interview: what you want, what you already know, and how you want to be taught, with samples to choose from. Your roadmap comes out of it.", open: "Open the room", back: "Back", all: "All mentorships", shelfBack: "Back to the room",
      acts: { interview: ["Start the interview", "Let's begin."], lesson: ["Next lesson", "Let's go on with the next lesson."], drill: ["Exercises", "Give me something to do with my hands."], practice: ["Practise", "Let's practise what is due."], exam: ["Short exam", "Give me a short exam on what we covered."], homework: ["Look at my homework", "I finished the homework. Can you look at it?"], next: ["What next?", "What should I do next?"] },
      homework: { title: "Homework folder", closed: "No folder is open.", show: "Show it to my mentor", open: (name, device) => `"${name}" is open on ${device}`, reads: "Your mentor can read it and never changes a file.", runs: (list) => `It may run: ${list}.`, nothing: "It may not run anything.", stop: "Everything it does is shown in the terminal there. Close it with Ctrl+C.", how: "Write your homework on your own computer. To let your mentor look at it, run this in its folder and leave it open:", connect: "The computer has to be connected once, under" },
      hello: (name) => `Welcome to your new room.${name ? ` I am ${name} here too.` : ""} Tell me what you know and where you want to go, and I will put the way there on this wall.`, sayDue: (n) => n === 1 ? "One topic is due again today. Shall we start with it?" : `${n} topics are due again today. Shall we start with them?`, sayNext: (step) => `Next up: ${step}`, sayDone: "Every step on the wall is done. Shall we look for the next way?", nobody: "Nobody answers in this vault yet. Once an agent is in the room, we can begin.",
      talk: "Just talk", invite: "Bring an agent into the room", roadmap: "Roadmap", noRoadmap: "The way there will hang here after the interview.", practice: "Practice", later: (n) => n === 1 ? "One topic comes back on a later day." : `${n} topics come back on later days.`, shelf: "Books of this room", note: "The room's note", unfinished: "unfinished",
      door: "Door", out: "Library", parts: "Parts of the room", noBooks: "No books yet.", noPractice: "What you get wrong gathers here and comes back on its day.", roadHelp: "Nothing here is locked. Tell your mentor what you would change.", status: "This room is", statuses: { active: "Open", paused: "Resting", done: "Finished" }
    },
    quiz: {
      kinds: { cards: "Cards", exam: "Exam" }, count: (n) => n === 1 ? "one question" : `${n} questions`, going: (n, all) => `${n} of ${all} answered`, result: (right, all) => `${right} of ${all} right`, over: "sent", start: "Start", goOn: "Go on", look: "Look again",
      which: (at, all) => `Question ${at} of ${all}`, progress: "Questions", one: "Pick one", several: "Pick all that are right", fields: { fill: "What belongs in the gap?", output: "What does it print?", open: "In your own words", code: "Your code" },
      code: { right: "That works", wrong: "Not there yet", line: (n) => `Line ${n}`, reading: "Reading your code", pass: "Hand in as it is", help: "Tab indents. Press Escape and then Tab to leave the editor. Ctrl and Enter checks." },
      hands: { order: "Put the lines in the right order. Drag them, or move the chosen one with the arrow keys.", match: "Connect what belongs together. Drag a cable, or click one side and then the other.", sort: "Put everything into its box. Drag it, or click it and then the box.", blanks: "Drag the words into the gaps, or click one to put it into the next gap.",
        place: (at, all) => `${at} of ${all}`, movedTo: (at) => `Now at place ${at}`, with: (other) => `connected with ${other}`, joined: (one, other) => `${one} is connected with ${other}`, into: (box) => `Put into ${box}`, put: (one, box) => `${one} is in ${box}`, gap: (at) => `Gap ${at}`, filled: (one, at) => `${one} is in gap ${at}` },
      check: "Check", keep: "Next", next: "Next", toEnd: "To the end", back: "Back", finish: "Finish", right: "Right", wrong: "Not quite", judging: "Your mentor will read this one", expected: "Expected:", model: "One good answer:",
      handIn: "Hand it in?", handInHelp: "Afterwards you see what was right, and your mentor goes through the rest with you.", empty: (n) => n === 1 ? "One question is still empty. It counts as wrong." : `${n} questions are still empty. They count as wrong.`, fillEmpty: "Fill the gaps", toResult: "Result",
      done: "Handed in", allRight: "All right", sent: "Your answers are with your mentor", comeBack: "These come back tomorrow:", missed: "Worth another look:", openLater: "Your mentor judges what you wrote in your own words.", review: "Go through them", toMentor: "Back to your mentor"
    },
    map: {
      tab: "Map", show: "Show on the map", filter: "Find a book", count: (books, links) => `${books} books, ${links} links between them`, found: (n) => `${n} ${n === 1 ? "book" : "books"}`, links: (n) => `${n} ${n === 1 ? "link" : "links"}`,
      open: "Open the book", all: "All books", near: "Linked books", alone: "This book is not linked to another one yet.", trail: "The way here", more: "Show more", closer: "Closer", farther: "Farther", whole: "Show everything", empty: "No links yet. They appear as your companion writes and connects your notes."
    },
    room: {
      map: "Bookcases", entrance: "Entrance", goLeft: "Walk left", goRight: "Walk right", find: "Search", hello: "Good to see you. Shall we look around?",
      pageBack: "Previous page", pageOn: "Next page", pages: (which, all) => `Page ${which} of ${all}`, about: "About this book", settings: "Settings", languageName: "Language", sound: "Sounds", soundHelp: "Pages rustle when you turn them.", soundOn: "On", soundOff: "Off", session: "This browser",
      title: "Library", studio: "Companion", changes: "Changes", search: "Search the library", searching: "Searching", nothing: "No book mentions that.", top: (n) => `The best ${n} books`, results: (n) => `${n} ${n === 1 ? "book" : "books"}`,
      vault: "Vault", arrivals: "Latest", unsorted: "Unsorted", empty: "No books yet. They appear here as you talk with your companion.",
      dress: "Your companion has no name yet.", dressLink: "Dress and name it", offline: "Connection lost. Trying again.",
      shelved: (title) => `I put “${title}” on the shelf.`, updated: (title) => `“${title}” was updated.`, shelvedMany: (n) => `I put ${n} books on the shelf.`,
      close: "Close", untitled: "Untitled",
      locked: { restricted: "Agents see this only when you allow it.", none: "Agents can never open this." }, lockedShort: "locked",
      facts: { type: "Kind", area: "Shelf", status: "Status", created: "Written", updated: "Last changed", source: "Source", lastWrite: "Last agent to write", path: "File" },
      fromDay: (source, day) => `${source}, ${day}`, you: "You", api: "API connection", unknown: "Unknown", noWriter: "None recorded",
      linked: "Books that mention this one", history: "Changes to this book", previous: "Previous day", next: "Next day", days: (n) => `${n} ${n === 1 ? "day" : "days"}`, done: "done", open: "not done",
      changesTitle: "What did they change?", changesHelp: "Everything agents and you wrote through Mentor Agent, newest first. Edits you make directly in your files are not listed.", changesOf: (title) => `Changes to “${title}”`, allChanges: "All changes",
      noChanges: "Nothing has been written yet.", more: "Older changes", noHistory: "This vault keeps no history, so changes cannot be compared or undone. Set \"history\": \"git\" for it in the config and make its folder a Git repository.",
      kinds: { create: "New book", append: "Added text", update_section: "Rewrote a section", set_frontmatter: "Changed details", undo: "Undone" }, undone: "undone", openBook: "Open the book", noDiff: "The lines of this change were not kept.", added: "added", removed: "removed",
      undo: "Undo", confirmUndo: "Undo this change?", confirmHelp: "The book goes back to how it was before it. This is recorded too.", cancel: "Keep it", undoing: "Undoing", didUndo: "Undone. The book is back to how it was.", confirmCreate: "The new book leaves the shelf. Its text stays in the history, and this is recorded too.",
      today: "Today", yesterday: "Yesterday",
      meetings: { "morning-plan": ["Morning plan", "Let's plan the day."], "daily-circle": ["Daily circle", "Let's do the circle."], "weekly-review": ["Weekly review", "Let's do the weekly review."], "monthly-review": ["Monthly review", "Let's do the monthly review."], "quarterly-review": ["Quarterly review", "Let's do the quarterly review."] },
      meetingNow: "It's time", meetingWaiting: "Waiting for you",
      types: { mentorship: "Mentorship", lesson: "Lesson", daily: "Daily", inbox: "Inbox", goal: "Goal", project: "Project", decision: "Decision", session: "Session", course: "Course", book: "Book", idea: "Idea", finance: "Finance", area: "Life area", plan: "Plan", schedule: "Schedule", state: "State", profile: "Profile", method: "Method", companion: "Companion", outcome: "Outcome", resource: "Resource", moc: "Index", note: "Note", "weekly-review": "Weekly review", "monthly-review": "Monthly review", "quarterly-review": "Quarterly review" },
      areas: { life: "Life", projects: "Projects", learning: "Learning", finance: "Finance", system: "How this works", work: "Work", health: "Health", career: "Career" },
      statuses: { active: "active", done: "done", archived: "archived", planned: "planned", proposed: "proposed", accepted: "accepted", new: "new", inbox: "inbox", dropped: "dropped", paused: "paused", processed: "processed", superseded: "replaced" }
    },
    meet: {
      key: "Set this on the server and restart it:", checking: "Checking available agents on this server", here: "Here, in the library", hereHelp: "Your companion answers in this window, using your subscription or a paid Google API key. Google receives the conversation and requested context when selected.", ready: "Start here", coming: "Coming in", notInstalled: "Not installed on the server. How to install it", notSignedIn: "Not signed in. Run this on the server:", again: "Look again",
      otherVault: "Your companion talks in the vault it lives in. Choose that vault in Settings, or go on in one of these apps.", elsewhere: "In an app you use", elsewhereHelp: "The first message is written for you; you only send it. The app has to be connected to your library.", opens: "Open", notOpened: "Nothing opened?", copy: "Copy", copied: "Copied"
    },
    backup: {
      title: "Backup", off: "Your notes are only on this machine. A private GitHub repository can keep a copy that brings everything back on a new one. Run this on the server:",
      on: "Every change is copied within a few minutes.", where: (name) => `Copy: ${name}.`, last: (when) => `Last copied ${when}.`, now: "Copy now", again: "Try again",
      diverged: (n) => n === 1 ? "The copy has a change that is not here." : `The copy has ${n} changes that are not here.`, clean: "Nothing was overwritten. The changes do not touch the same lines, so they can be brought together.",
      clash: "Nothing was overwritten. These notes were changed on both sides. Everything else comes together by itself; for these, choose which side to keep. The other stays in the history.",
      combine: "Bring together", keepHere: "Keep the ones here", keepBackup: "Keep the copy's", stopped: "The copy is not being updated. Your notes here are safe.",
      problems: {
        denied: "The repository does not accept the server's key. It may have been removed, or the repository renamed. Run \"mentor-agent backup connect\" on the server again.", public: "The repository is public, so nothing more is sent. Make it private on GitHub, then try again.",
        unrelated: "The repository now holds something else. Connect another one.", too_large: "GitHub refuses files over 100 MB. Move the large file out of the vault.", offline: "The repository cannot be reached right now. It is tried again every few minutes.",
        busy: "Another Git operation in the vault is not finished.", failed: "Git could not finish."
      }
    },
    links: {
      tab: "Connections", title: "Your other work", help: "Connect a computer once. When an AI session in one of its projects ends, a short note arrives here: what was done, what was decided, and the next step. Your companion brings it up in your meetings.",
      stays: "The note is written on that computer, with your own Claude Code or Codex. Code and keys stay there, and the connection cannot read your library.",
      connect: "Connect a computer", another: "New code", run: "On that computer, run this in a terminal, in any folder:", once: (time) => `It works once, until ${time}.`, copy: "Copy", copied: "Copied",
      here: "This address only works on this computer. For another one, open the library at its public address.", plainHttp: "This address is not encrypted. Use it only on a network you trust.",
      none: "No computer is connected yet.", more: "To leave a project out, run this in its folder on that computer:", since: (day) => `Connected ${day}`,
      last: (n, when) => `${n} ${n === 1 ? "session" : "sessions"}, last one ${when}`, waiting: "No session yet", noProjects: "Projects appear here after their first session.",
      removeProject: "Remove project", removeDevice: "Remove computer", remove: "Remove", sure: "Remove it?", sureHelp: "It can no longer send notes. The ones already here stay. A project you remove is left out from then on.", keep: "Keep it"
    },
    talk: {
      open: "Let's talk", chat: "Talk", chatHelp: "Ask about your notes, think out loud, or say what happened. Your companion reads the library and writes down what is worth keeping.",
      onboarding: "Getting to know you", onboardingHelp: "I will ask about your days, goals, and projects, a few questions at a time, and follow up on what matters. It takes 40 to 60 minutes. You can stop whenever you like and carry on another day.", onboardingPhrase: "Open my Life Mentor library and get to know me. Set up my vault with me.", chatPhrase: "Open my Life Mentor library and let's talk.",
      voice: {
        talk: "Speak instead of typing", off: "Stop listening", begin: "Start talking", notNow: "Not now",
        listening: "I'm listening and writing it down. Send it when you are ready",
        hearing: "I'm listening. Talk as you like; the text appears after each pause", writing: "Writing down your last words",
        own: "Your own server turns your speech into text. The sound is sent only there, is not stored, and goes to nobody else.",
        known: "Your browser turns your speech into text. Chrome and Edge send the sound to their makers' servers for that. Mentor Agent never receives the sound, only the text.",
        problems: { blocked: "The browser may not use the microphone. Allow it for this page, then press the microphone again.", microphone: "No microphone was found.", network: "The browser could not reach its speech service. You can go on in writing.", ear: "Your server could not write this part down. Press the microphone and say it again, or go on in writing.", offline: "The connection was gone, so a part is missing. Press the microphone and say it again.", quiet: "I have not heard you for a while, so I stopped listening. Press the microphone to go on.", failed: "Listening did not work in this browser. You can go on in writing." }
      },
      meet: "Let's meet", begin: "Start", meetingHelp: "I will prepare first, then we begin.",
      write: "Write a message, / for commands, @ for notes", send: "Send", stop: "Stop", fresh: "New conversation", again: "Try again", opening: "Opening",
      thinking: "Thinking", reading: "Reading your notes", searching: "Looking through the shelves", writing: "Writing it down", browsing: "Searching the web", asking: "Preparing questions", checking: "Reading your homework", testing: "Building and testing your homework",
      greet: { dawn: "Good morning", day: "Good day", dusk: "Good evening", night: "Good night" },
      page: { back: "Back to the library", menu: "Conversations", meetings: "Meetings", none: "Your conversations will be listed here.", today: "Today", yesterday: "Yesterday", week: "Last 7 days", older: "Older", untitled: "Conversation", fold: "Make the list narrow", unfold: "Make the list wide", search: "Search conversations", found: (n) => `${n} found`, nothing: "Nothing found" },
      menu: { add: "Add something", file: ["File", "A picture, PDF, or text"], folder: ["Folder", "Its text files, read together"], note: ["Note", "Point to a book with @"], command: ["Command", "Everything you can do with /"], notes: "Notes", noNotes: "No note has this name.", commands: "Commands", noCommands: "There is no such command.", model: "Model", standard: ["Default", "What the program chooses itself"], change: (agent, model) => `${agent}, ${model}. Change the model` },
      commands: {
        fresh: ["new", "Start a new conversation"], plan: ["plan", "Plan my day", "Help me plan my day."], sum: ["sum", "Sum up where I am", "Sum up where I am with my goals and projects right now, and what is stuck."], next: ["next", "What should I do now?", "What should I do now? Look at my plan, the time, and my energy."],
        note: ["note", "Point to a note"], file: ["file", "Send a file"], folder: ["folder", "Send a folder"], web: ["web", "Turn web search on or off"], find: ["find", "Look for a conversation"],
        lesson: "lesson", practice: "practice", exam: "exam", homework: "homework", "morning-plan": "morning", "daily-circle": "daily", "weekly-review": "weekly", "monthly-review": "monthly", "quarterly-review": "quarterly", onboarding: "meet"
      },
      plan: { save: "Save to plan", title: "Title", kind: "Record as", goal: "Goal", decision: "Decision", statement: "User statement", observation: "Mentor observation", link: "Related goal", none: "No linked goal", create: "New goal", content: "Text", preview: "Preview", previous: "Current outcome", confirm: "Replace outcome", back: "Edit", cancel: "Cancel", saved: "Saved", close: "Close", retry: "Refresh goals", replay: "Already processed" },
      copy: "Copy the answer", copied: "Copied",
      files: { add: "Add a file", drop: "Drop the files here", remove: (name) => `Remove ${name}`, sending: "Uploading", failed: "Not sent", tooMany: "You can send 5 files at a time.", folder: (name, count, left) => `${name}: ${count} files go along${left ? `, ${left} left out (built, hidden, secret, or too large)` : ""}.`, emptyFolder: "No text files were found in this folder." },
      web: { on: "Web search is on", off: "Web search is off", label: "Web" },
      ideas: { plan: ["Plan my day", "Help me plan my day."], web: ["Look something up", "Search the web for "], file: ["Go through a file", "Read this file and sum it up."] },
      tidyHelp: "Your companion can sort the inbox, mend links, and refresh the plan between conversations.", tidyNow: "Tidy now", tidying: "Tidying the library.", tidied: (when, what) => `Last tidied ${when}. ${what}`, tidyFailed: (when) => `Tidying on ${when} did not finish.`
    },
    errors: {
      no_mentorships: "This vault has no room for mentorships yet. Run \"mentor-agent migrate\" for it and restart the server.", exists: "A mentorship with this name was opened today.", no_room: "This room is no longer here.", quiz_over: "This question is already answered.",
      busy: "Your companion is still answering. Wait a moment.", daily_limit: "Today's limit of answers is used up. It starts again tomorrow; you can raise it with \"dailyTurns\" in the config.", no_agent: "No agent is set up for this room.", agent_set: "Another agent is already in the room. Change it on the server with: mentor-agent agent set",
      agent_missing: "The agent's program was not found on the server. Install it there, then run: mentor-agent service install", agent_signed_out: "The agent is not signed in on the server. Sign in to it there, then try again.", agent_limit: "Your AI plan's usage limit is reached. Try again later.",
      agent_timeout: "The answer took too long and was stopped.", agent_unsafe: "The agent had tools it must not have, so it was stopped. Update it on the server.", agent_failed: "The answer did not arrive. Try again; the server's log says why.",
      file_kind: "This kind of file cannot be sent. Pictures, PDFs, and text files can.", file_too_large: "The file is too large. A picture or PDF can have 10 MB, a text file 400 KB, and all together 14 MB.", talk_gone: "This conversation is no longer kept.",
      wrong_secret: "That secret is not right.", locked: "Too many wrong tries. Try again in 15 minutes.", signed_out: "You were signed out. Sign in again; your changes are still here.",
      changed: "Your companion was changed somewhere else. Reload the page to see it.", invalid: "The name can contain letters, numbers, spaces, and . ' -", no_companion: "This vault has no companion yet. Run \"mentor-agent migrate\" for it and restart the server.",
      backup_changed: "The copy changed again in the meantime. Look at it once more.", backup_busy: "The notes are being changed right now. Try again in a moment.",
      no_session_route: "This vault cannot take session notes. Its session route must be writable with the policy \"auto\".",
      not_undoable: "This change can no longer be undone: the note changed after it.", not_found: "This book is not on the shelf any more.",
      origin: "Open this page from its own address.", offline: "The server did not answer. Your changes are still here; try again.", failed: "That did not work. Try again."
    }
  },
  tr: {
    goOn: "Kütüphaneye dön", title: "Karakter stüdyosu", language: "English", signOut: "Çıkış yap",
    signInTitle: "Yoldaşınla tanış", signInHelp: "Kurulumun sonunda gösterilen parolayı yaz. Sunucunun kendi adresi varsa bu, sahip parolasıdır (owner secret).", secret: "Parola", signIn: "Giriş yap",
    steps: { look: "Görünüm", personality: "Kişilik", purpose: "Amaç" },
    name: "Adı", namePlaceholder: "Ona bir ad ver", skin: "Ten", color: "Renk", none: "Yok", shuffle: "Şaşırt beni", reset: "Baştan başla",
    categories: { hair: "Saç", headwear: "Başlık", face: "Yüz", top: "Üst", bottom: "Alt", accessory: "Aksesuar" },
    sliders: {
      warmth: ["Samimiyet", "Sakin, biraz mesafeli", "Yakın arkadaş gibi"], directness: ["Doğrudanlık", "Yumuşak sorular", "Açık sözlü"],
      humor: ["Mizah", "Ciddi", "Hafif şakalar"], talkativeness: ["Konuşkanlık", "Bir iki cümle", "Uzun uzun anlatır"],
      accountability: ["Hesap sorma", "Takibi sana bırakır", "Verdiğin sözü sorar"], outlook: ["Bakış açısı", "Pratik", "Düşünsel"],
      curiosity: ["Merak", "Gerekeni sorar", "Sormaya devam eder"], initiative: ["Girişkenlik", "Sorulmasını bekler", "Kendisi gündeme getirir"],
      structure: ["Düzen", "Serbest sohbet", "Net adımlar"], pace: ["Tempo", "Yavaş ve sabırlı", "Hızlı ve zorlayıcı"]
    },
    personalityHelp: "Yoldaşın plan yaparken, günü kapatırken ve haftayı değerlendirirken böyle konuşur, bütün mentorluk odalarında da böyle öğretir. Kod yazarken ve diğer işlerde araya girmez.",
    purposeHelp: "Bir veya birkaçını seç. İlk soruları, ilk rafları ve toplantılarda konuşulanları bu belirler.",
    purposes: {
      life: ["Hayatımı düzenle", "Rutinler, sorumluluklar ve dağılmayan bir hafta"], goals: ["Hedeflerimi canlı tut", "Önemli birkaç hedef ve onları unutmayan biri"],
      career: ["Projeler ve kariyer", "Başladığını bitir, kanıtını gör"], learning: ["Öğrenme ve okul", "Dersler, sınavlar ve kitaplar, sana uyan hızda"],
      health: ["Sağlık ve enerji", "Uyku, hareket, dinlenme ve bunları neyin değiştirdiği"], money: ["Para düzeni", "Düzenli ödemeler, birikim ve daha az sürpriz"],
      habits: ["Alışkanlık ve odak", "Her seferinde tek alışkanlık ve bozulduğu an"], creating: ["Üretmek", "Fikirden yayına: video, yazı ya da ürün"]
    },
    saving: "Kaydediliyor", saved: "Kaydedildi", retry: "Yeniden dene",
    colors: { red: "Mercan", orange: "Turuncu", yellow: "Sarı", green: "Yeşil", blue: "Mavi", purple: "Mor", pink: "Pembe", brown: "Kahverengi", cream: "Krem", grey: "Gri", ink: "Lacivert", chestnut: "Kestane", blonde: "Sarışın", ginger: "Kızıl", silver: "Gümüş", light: "Açık", fair: "Çok açık", tan: "Buğday", deep: "Koyu" },
    rooms: {
      tab: "Mentorluklar", title: "Mentorlukların", help: "Hayat mentorluğun hep burada; diğer her kapı tek bir konu. Yoldaşın hepsinde aynı, hepsi de tek bir kütüphanede durur.", life: "Hayat mentorluğu", lifeHelp: "Hayatının bütünü", add: "Yeni mentorluk", addHelp: "Bir konu seç", fresh: "Seni bekliyor", due: (n) => `${n} tekrar`, progress: (done, total) => `${total} adımdan ${done} tamam`,
      which: "Ne öğrenmek istiyorsun?", name: "Odanın adı", names: { software: "C# ve .NET", study: "İstatistik finali", economy: "Ekonomiyi okumak", life: "Topluluk önünde konuşmak", blank: "Satranç" },
      kinds: { software: ["Yazılım", "Diller, veritabanları ve kendi yazdığın programlar"], study: ["Ders ya da sınav", "Tarihi olan bir ders ya da sınav"], economy: ["Ekonomi", "Para, fiyatlar ve haberlerin arkasındakiler"], life: ["Hayatın bir parçası", "Küçük adımlarla tek bir değişiklik"], blank: ["Başka bir şey", "Herhangi bir konu; görüşmede şekillenir"] },
      then: "Sırada bir görüşme var: ne istiyorsun, neyi biliyorsun, sana nasıl anlatayım; örnekleri görüp seçeceksin. Yol haritan oradan çıkacak.", open: "Odayı aç", back: "Geri", all: "Bütün mentorluklar", shelfBack: "Odaya dön",
      acts: { interview: ["Görüşmeye başla", "Başlayalım."], lesson: ["Sıradaki ders", "Sıradaki dersle devam edelim."], drill: ["Alıştırma yap", "Elimle yapacağım birkaç alıştırma ver."], practice: ["Tekrar yap", "Zamanı gelen konuları tekrar edelim."], exam: ["Kısa sınav", "Şimdiye kadar işlediklerimizden beni kısa bir sınav yap."], homework: ["Ödevime bak", "Ödevi bitirdim, bakar mısın?"], next: ["Sırada ne var?", "Şimdi ne yapmalıyım?"] },
      homework: { title: "Ödev klasörü", closed: "Açık klasör yok.", show: "Mentoruma nasıl gösteririm?", open: (name, device) => `"${name}" açık (${device})`, reads: "Mentorun okuyabilir, hiçbir dosyayı değiştirmez.", runs: (list) => `Çalıştırabildikleri: ${list}.`, nothing: "Hiçbir komut çalıştıramaz.", stop: "Yaptığı her şey oradaki terminalde görünür. Kapatmak için Ctrl+C.", how: "Ödevi kendi bilgisayarında yaz. Mentorun bakabilsin diye klasöründe bunu çalıştır ve açık bırak:", connect: "Bilgisayarın bir kez bağlanmış olması gerekir:" },
      hello: (name) => `Yeni odana hoş geldin.${name ? ` Burada da ben ${name}.` : ""} Neyi bildiğini ve nereye varmak istediğini anlat, yolunu bu duvara asayım.`, sayDue: (n) => n === 1 ? "Bugün bir konunun tekrar zamanı geldi. Onunla başlayalım mı?" : `Bugün ${n} konunun tekrar zamanı geldi. Onlarla başlayalım mı?`, sayNext: (step) => `Sırada: ${step}`, sayDone: "Duvardaki bütün adımlar bitti. Yeni bir yol çizelim mi?", nobody: "Bu vault'ta henüz cevap veren yok. Odaya bir agent gelince başlayabiliriz.",
      talk: "Sadece konuş", invite: "Odaya bir agent getir", roadmap: "Yol haritası", noRoadmap: "Görüşmeden sonra yolun burada asılı duracak.", practice: "Tekrar", later: (n) => `${n} konu ilerideki günlerde yeniden sorulacak.`, shelf: "Bu odanın kitapları", note: "Odanın notu", unfinished: "yarım",
      door: "Kapı", out: "Kütüphane", parts: "Odanın bölümleri", noBooks: "Henüz kitap yok.", noPractice: "Yanlış yaptıkların burada toplanır, günü gelince yeniden sorulur.", roadHelp: "Hiçbir adım kilitli değil. Değiştirmek istediğini mentoruna söyle.", status: "Bu oda", statuses: { active: "Açık", paused: "Dinleniyor", done: "Bitti" }
    },
    quiz: {
      kinds: { cards: "Kartlar", exam: "Sınav" }, count: (n) => `${n} soru`, going: (n, all) => `${all} sorudan ${n} cevaplandı`, result: (right, all) => `${all} sorudan ${right} doğru`, over: "gönderildi", start: "Başla", goOn: "Devam et", look: "Yeniden bak",
      which: (at, all) => `Soru ${at} / ${all}`, progress: "Sorular", one: "Birini seç", several: "Doğru olanların hepsini seç", fields: { fill: "Boşluğa ne gelmeli?", output: "Ekrana ne yazar?", open: "Kendi cümlelerinle anlat", code: "Kodun" },
      code: { right: "Çalışır", wrong: "Henüz olmadı", line: (n) => `Satır ${n}`, reading: "Kodunu okuyorum", pass: "Böyle teslim et", help: "Tab içeri kaydırır. Editörden çıkmak için önce Escape, sonra Tab. Ctrl ve Enter kontrol eder." },
      hands: { order: "Satırları doğru sıraya diz. Sürükle ya da seçtiğini ok tuşlarıyla taşı.", match: "Birbirine ait olanları bağla. Kabloyu sürükle ya da önce bir yana, sonra öbürüne tıkla.", sort: "Her şeyi kutusuna koy. Sürükle ya da önce ona, sonra kutuya tıkla.", blanks: "Sözcükleri boşluklara sürükle ya da sıradaki boşluğa koymak için tıkla.",
        place: (at, all) => `${at} / ${all}`, movedTo: (at) => `Şimdi ${at}. sırada`, with: (other) => `${other} ile bağlı`, joined: (one, other) => `${one} ile ${other} bağlandı`, into: (box) => `${box} kutusuna koy`, put: (one, box) => `${one}, ${box} kutusunda`, gap: (at) => `${at}. boşluk`, filled: (one, at) => `${one}, ${at}. boşlukta` },
      check: "Kontrol et", keep: "Sonraki", next: "Sonraki", toEnd: "Sona geç", back: "Geri", finish: "Bitir", right: "Doğru", wrong: "Tam değil", judging: "Bunu mentorun okuyacak", expected: "Beklenen:", model: "İyi bir cevap şöyle olabilirdi:",
      handIn: "Teslim edilsin mi?", handInHelp: "Ardından neyin doğru olduğunu görürsün, kalanların üzerinden mentorunla geçersiniz.", empty: (n) => `${n} soru hâlâ boş. Boşlar yanlış sayılır.`, fillEmpty: "Boşları doldur", toResult: "Sonuç",
      done: "Bitti", allRight: "Hepsi doğru", sent: "Cevapların mentorunda", comeBack: "Bunlar yarın yeniden sorulacak:", missed: "Bir daha bakmaya değer:", openLater: "Kendi cümlelerinle yazdıklarını mentorun değerlendirecek.", review: "Üzerinden geç", toMentor: "Mentoruna dön"
    },
    map: {
      tab: "Harita", show: "Haritada göster", filter: "Kitap bul", count: (books, links) => `${books} kitap, aralarında ${links} bağlantı`, found: (n) => `${n} kitap`, links: (n) => `${n} bağlantı`,
      open: "Kitabı aç", all: "Bütün kitaplar", near: "Bağlı kitaplar", alone: "Bu kitap henüz başka bir kitaba bağlı değil.", trail: "Geldiğin yol", more: "Daha fazla göster", closer: "Yaklaş", farther: "Uzaklaş", whole: "Hepsini göster", empty: "Henüz bağlantı yok. Yoldaşın notlarını yazıp birbirine bağladıkça burada belirir."
    },
    room: {
      map: "Kitaplıklar", entrance: "Giriş", goLeft: "Sola yürü", goRight: "Sağa yürü", find: "Ara", hello: "Hoş geldin. Etrafa bakalım mı?",
      pageBack: "Önceki sayfa", pageOn: "Sonraki sayfa", pages: (which, all) => `Sayfa ${which} / ${all}`, about: "Bu kitap hakkında", settings: "Ayarlar", languageName: "Dil", sound: "Sesler", soundHelp: "Sayfa çevirince kâğıt hışırdar.", soundOn: "Açık", soundOff: "Kapalı", session: "Bu tarayıcı",
      title: "Kütüphane", studio: "Karakter", changes: "Değişiklikler", search: "Kütüphanede ara", searching: "Aranıyor", nothing: "Bundan bahseden kitap yok.", top: (n) => `En uygun ${n} kitap`, results: (n) => `${n} kitap`,
      vault: "Vault", arrivals: "Son gelenler", unsorted: "Rafsız", empty: "Henüz kitap yok. Yoldaşınla konuştukça burada belirecekler.",
      dress: "Yoldaşının henüz adı yok.", dressLink: "Giydir ve ad ver", offline: "Bağlantı koptu. Tekrar deneniyor.",
      shelved: (title) => `“${title}” kitabını rafa koydum.`, updated: (title) => `“${title}” güncellendi.`, shelvedMany: (n) => `${n} kitabı rafa koydum.`,
      close: "Kapat", untitled: "Adsız",
      locked: { restricted: "Agent'lar bunu yalnızca sen izin verince görür.", none: "Agent'lar bunu hiçbir zaman açamaz." }, lockedShort: "kilitli",
      facts: { type: "Tür", area: "Raf", status: "Durum", created: "Yazıldı", updated: "Son değişiklik", source: "Kaynak", lastWrite: "Son yazan agent", path: "Dosya" },
      fromDay: (source, day) => `${source}, ${day}`, you: "Sen", api: "API bağlantısı", unknown: "Bilinmiyor", noWriter: "Kayıt yok",
      linked: "Bu kitaptan bahsedenler", history: "Bu kitaptaki değişiklikler", previous: "Önceki gün", next: "Sonraki gün", days: (n) => `${n} gün`, done: "yapıldı", open: "yapılmadı",
      changesTitle: "Neyi değiştirdi?", changesHelp: "Agent'ların ve senin Mentor Agent üzerinden yazdığı her şey, en yenisi üstte. Dosyalarında kendi yaptığın düzenlemeler burada görünmez.", changesOf: (title) => `“${title}” kitabındaki değişiklikler`, allChanges: "Tüm değişiklikler",
      noChanges: "Henüz bir şey yazılmadı.", more: "Daha eski değişiklikler", noHistory: "Bu vault geçmiş tutmuyor; bu yüzden değişiklikler karşılaştırılamıyor ve geri alınamıyor. Ayar dosyasında bu vault için \"history\": \"git\" yaz ve klasörünü Git deposu yap.",
      kinds: { create: "Yeni kitap", append: "Metin eklendi", update_section: "Bölüm yeniden yazıldı", set_frontmatter: "Bilgiler değişti", undo: "Geri alındı" }, undone: "geri alındı", openBook: "Kitabı aç", noDiff: "Bu değişikliğin satırları saklanmamış.", added: "eklendi", removed: "silindi",
      undo: "Geri al", confirmUndo: "Bu değişiklik geri alınsın mı?", confirmHelp: "Kitap bu değişiklikten önceki hâline döner. Bu işlem de kayda geçer.", cancel: "Kalsın", undoing: "Geri alınıyor", didUndo: "Geri alındı. Kitap önceki hâline döndü.", confirmCreate: "Yeni kitap raftan kalkar. Metni geçmişte kalır, bu işlem de kayda geçer.",
      today: "Bugün", yesterday: "Dün",
      meetings: { "morning-plan": ["Sabah planı", "Günü planlayalım."], "daily-circle": ["Günlük değerlendirme", "Günlük değerlendirmeyi yapalım."], "weekly-review": ["Haftalık değerlendirme", "Haftalık değerlendirmeyi yapalım."], "monthly-review": ["Aylık değerlendirme", "Aylık değerlendirmeyi yapalım."], "quarterly-review": ["Üç aylık değerlendirme", "Üç aylık değerlendirmeyi yapalım."] },
      meetingNow: "Zamanı geldi", meetingWaiting: "Seni bekliyor",
      types: { mentorship: "Mentorluk", lesson: "Ders", daily: "Günlük", inbox: "Gelen kutusu", goal: "Hedef", project: "Proje", decision: "Karar", session: "Oturum", course: "Kurs", book: "Kitap", idea: "Fikir", finance: "Finans", area: "Hayat alanı", plan: "Plan", schedule: "Program", state: "Durum", profile: "Profil", method: "Yöntem", companion: "Yoldaş", outcome: "Sonuç", resource: "Kaynak", moc: "Dizin", note: "Not", "weekly-review": "Haftalık değerlendirme", "monthly-review": "Aylık değerlendirme", "quarterly-review": "Üç aylık değerlendirme" },
      areas: { life: "Hayat", projects: "Projeler", learning: "Öğrenme", finance: "Finans", system: "Burası nasıl işliyor", work: "İş", health: "Sağlık", career: "Kariyer" },
      statuses: { active: "aktif", done: "bitti", archived: "arşivde", planned: "planlandı", proposed: "önerildi", accepted: "kabul edildi", new: "yeni", inbox: "gelen kutusunda", dropped: "bırakıldı", paused: "beklemede", processed: "işlendi", superseded: "yerini yenisi aldı" }
    },
    meet: {
      key: "Sunucuda bu değişkeni ayarlayıp yeniden başlat:", checking: "Sunucudaki agent seçenekleri kontrol ediliyor", here: "Burada, kütüphanede", hereHelp: "Yoldaşın bu pencerede, aboneliğinle veya ücretli olabilen Google API anahtarıyla cevap verir. Google’ı seçersen sohbet ve istenen not içerikleri Google’a gider.", ready: "Burada başla", coming: "Geliyor", notInstalled: "Sunucuda kurulu değil. Nasıl kurulur?", notSignedIn: "Giriş yapılmamış. Sunucuda çalıştır:", again: "Tekrar bak",
      otherVault: "Yoldaşın yaşadığı vault'ta konuşur. Ayarlar'dan o vault'u seç ya da bu uygulamalardan biriyle devam et.", elsewhere: "Kullandığın bir uygulamada", elsewhereHelp: "İlk mesaj senin için yazılır, sana yalnızca göndermek kalır. Uygulamanın kütüphanene bağlı olması gerekir.", opens: "Aç", notOpened: "Bir şey açılmadı mı?", copy: "Kopyala", copied: "Kopyalandı"
    },
    backup: {
      title: "Yedek", off: "Notların yalnızca bu makinede. Özel bir GitHub reposu, yeni bir makinede her şeyi geri getiren bir kopya tutabilir. Sunucuda şunu çalıştır:",
      on: "Her değişiklik birkaç dakika içinde kopyalanıyor.", where: (name) => `Kopya: ${name}.`, last: (when) => `Son kopya: ${when}.`, now: "Şimdi kopyala", again: "Tekrar dene",
      diverged: (n) => `Kopyada burada olmayan ${n} değişiklik var.`, clean: "Hiçbir şeyin üzerine yazılmadı. Değişiklikler aynı satırlara dokunmuyor, bu yüzden birleştirilebilir.",
      clash: "Hiçbir şeyin üzerine yazılmadı. Bu notlar iki tarafta da değişmiş. Geri kalan her şey kendiliğinden birleşir; bunlar için hangi tarafın kalacağını seç. Diğeri geçmişte durur.",
      combine: "Birleştir", keepHere: "Buradakiler kalsın", keepBackup: "Kopyadakiler kalsın", stopped: "Kopya güncellenmiyor. Buradaki notların güvende.",
      problems: {
        denied: "Repo, sunucunun anahtarını kabul etmiyor. Anahtar silinmiş ya da reponun adı değişmiş olabilir. Sunucuda \"mentor-agent backup connect\" komutunu yeniden çalıştır.", public: "Repo herkese açık, bu yüzden artık bir şey gönderilmiyor. GitHub'da özel yapıp tekrar dene.",
        unrelated: "Repoda artık başka bir şey var. Başka bir repo bağla.", too_large: "GitHub 100 MB'tan büyük dosyaları almıyor. Büyük dosyayı vault'tan çıkar.", offline: "Repoya şu anda ulaşılamıyor. Birkaç dakikada bir yeniden deneniyor.",
        busy: "Vault'ta başka bir Git işlemi yarım kalmış.", failed: "Git işlemi bitiremedi."
      }
    },
    links: {
      tab: "Bağlantılar", title: "Diğer işlerin", help: "Bilgisayarı bir kez bağla; projelerinden birindeki AI oturumu bitince buraya kısa bir not gelsin: ne yapıldı, ne karar verildi, sıradaki adım ne. Yoldaşın bunları toplantılarda hatırlatır.",
      stays: "Not o bilgisayarda, senin kendi Claude Code ya da Codex'inle yazılır. Kod ve anahtarlar orada kalır; bu bağlantı kütüphaneni okuyamaz.",
      connect: "Bilgisayar bağla", another: "Yeni kod", run: "O bilgisayarda, terminalde herhangi bir klasörde şunu çalıştır:", once: (time) => `Bir kez çalışır, ${time} saatine kadar geçerli.`, copy: "Kopyala", copied: "Kopyalandı",
      here: "Bu adres yalnızca bu bilgisayarda çalışır. Başka bir bilgisayar için kütüphaneyi genel adresinden aç.", plainHttp: "Bu adres şifreli değil. Yalnızca güvendiğin bir ağda kullan.",
      none: "Henüz bağlı bilgisayar yok.", more: "Bir projeyi dışarıda bırakmak için, o bilgisayarda onun klasöründe şunu çalıştır:", since: (day) => `Bağlandı: ${day}`,
      last: (n, when) => `${n} oturum, sonuncusu ${when}`, waiting: "Henüz oturum yok", noProjects: "Projeler ilk oturumlarından sonra burada görünür.",
      removeProject: "Projeyi kaldır", removeDevice: "Bilgisayarı kaldır", remove: "Kaldır", sure: "Kaldırılsın mı?", sureHelp: "Artık not gönderemez. Buradaki notlar kalır. Kaldırdığın proje bundan sonra dışarıda bırakılır.", keep: "Kalsın"
    },
    talk: {
      open: "Konuşalım", chat: "Sohbet", chatHelp: "Notlarını sor, sesli düşün ya da neler olduğunu anlat. Yoldaşın kütüphaneyi okur ve saklamaya değer olanı yazar.",
      onboarding: "Tanışma", onboardingHelp: "Sana günlerini, hedeflerini ve projelerini soracağım; her seferinde birkaç soru sorup önemli olanın üzerine gideceğim. 40-60 dakika sürer. İstediğin yerde bırakıp başka bir gün devam edebilirsin.", onboardingPhrase: "Life Mentor kütüphanemi aç ve benimle tanış. Vault'umu benimle birlikte kur.", chatPhrase: "Life Mentor kütüphanemi aç, biraz konuşalım.",
      voice: {
        talk: "Konuşarak yaz", off: "Dinlemeyi bitir", begin: "Konuşmaya başla", notNow: "Şimdi değil",
        listening: "Seni dinliyorum ve yazıyorum. Hazır olunca gönder",
        hearing: "Seni dinliyorum. İstediğin gibi konuş, yazı her duraklamada gelir", writing: "Son söylediklerini yazıyorum",
        own: "Konuşmanı kendi sunucun yazıya çevirir. Ses yalnızca oraya gider, saklanmaz ve başka kimseye gönderilmez.",
        known: "Konuşmanı tarayıcın yazıya çevirir. Chrome ve Edge bunun için sesi kendi şirketlerinin sunucularına gönderir. Mentor Agent sesini hiç almaz, yalnızca yazıya dönen hâlini görür.",
        problems: { blocked: "Tarayıcının mikrofonu kullanma izni yok. Bu sayfa için izin ver, sonra mikrofona yeniden bas.", microphone: "Mikrofon bulunamadı.", network: "Tarayıcı konuşma servisine ulaşamadı. Yazarak devam edebilirsin.", ear: "Sunucun bu bölümü yazıya çeviremedi. Mikrofona basıp yeniden söyle ya da yazarak devam et.", offline: "Bağlantı koptu, bu yüzden bir bölüm eksik. Mikrofona basıp yeniden söyle.", quiet: "Bir süredir seni duymadım, dinlemeyi bıraktım. Devam etmek için mikrofona bas.", failed: "Dinleme bu tarayıcıda çalışmadı. Yazarak devam edebilirsin." }
      },
      meet: "Tanışalım", begin: "Başla", meetingHelp: "Önce ben hazırlanacağım, sonra başlayacağız.",
      write: "Bir şey yaz; komut için /, not için @", send: "Gönder", stop: "Durdur", fresh: "Yeni konuşma", again: "Tekrar dene", opening: "Açılıyor",
      thinking: "Düşünüyor", reading: "Notlarını okuyor", searching: "Raflara bakıyor", writing: "Yazıyor", browsing: "İnternette arıyor", asking: "Soruları hazırlıyor", checking: "Ödevini okuyor", testing: "Ödevini derleyip deniyor",
      greet: { dawn: "Günaydın", day: "İyi günler", dusk: "İyi akşamlar", night: "İyi geceler" },
      page: { back: "Kütüphaneye dön", menu: "Konuşmalar", meetings: "Toplantılar", none: "Konuşmaların burada listelenecek.", today: "Bugün", yesterday: "Dün", week: "Son 7 gün", older: "Daha eski", untitled: "Konuşma", fold: "Listeyi daralt", unfold: "Listeyi genişlet", search: "Konuşmalarda ara", found: (n) => `${n} sonuç`, nothing: "Bir şey bulunamadı" },
      menu: { add: "Bir şey ekle", file: ["Dosya", "Görsel, PDF ya da metin"], folder: ["Klasör", "İçindeki metin dosyaları birlikte okunur"], note: ["Not", "@ ile bir kitaba değin"], command: ["Komut", "/ ile yapabileceğin her şey"], notes: "Notlar", noNotes: "Bu adda bir not yok.", commands: "Komutlar", noCommands: "Böyle bir komut yok.", model: "Model", standard: ["Varsayılan", "Programın kendi seçtiği"], change: (agent, model) => `${agent}, ${model}. Modeli değiştir` },
      commands: {
        fresh: ["yeni", "Yeni bir konuşma başlat"], plan: ["plan", "Günümü planla", "Günümü planlamama yardım et."], sum: ["özet", "Nerede olduğumu özetle", "Hedeflerimde ve projelerimde şu an nerede olduğumu ve neyin takıldığını özetle."], next: ["sıradaki", "Şimdi ne yapmalıyım?", "Şimdi ne yapmalıyım? Planıma, saate ve enerjime bak."],
        note: ["not", "Bir nota değin"], file: ["dosya", "Dosya gönder"], folder: ["klasör", "Klasör gönder"], web: ["internet", "İnternet aramasını aç ya da kapat"], find: ["bul", "Eski bir konuşmayı ara"],
        lesson: "ders", practice: "tekrar", exam: "sınav", homework: "ödev", "morning-plan": "sabah", "daily-circle": "günlük", "weekly-review": "haftalık", "monthly-review": "aylık", "quarterly-review": "üçaylık", onboarding: "tanışma"
      },
      plan: { save: "Plana kaydet", title: "Başlık", kind: "Kayıt türü", goal: "Hedef", decision: "Karar", statement: "Kullanıcı beyanı", observation: "Mentör yorumu", link: "İlgili hedef", none: "Hedefe bağlama", create: "Yeni hedef", content: "Metin", preview: "Önizle", previous: "Mevcut sonuç", confirm: "Sonucu değiştir", back: "Düzenle", cancel: "Vazgeç", saved: "Kaydedildi", close: "Kapat", retry: "Hedefleri yenile", replay: "Daha önce işlendi" },
      copy: "Cevabı kopyala", copied: "Kopyalandı",
      files: { add: "Dosya ekle", drop: "Dosyaları buraya bırak", remove: (name) => `${name} dosyasını kaldır`, sending: "Yükleniyor", failed: "Gönderilemedi", tooMany: "Bir seferde 5 dosya gönderebilirsin.", folder: (name, count, left) => `${name}: ${count} dosya gidiyor${left ? `, ${left} dosya dışarıda kaldı (derlenmiş, gizli, parola içeren ya da çok büyük)` : ""}.`, emptyFolder: "Bu klasörde metin dosyası bulunamadı." },
      web: { on: "İnternet araması açık", off: "İnternet araması kapalı", label: "İnternet" },
      ideas: { plan: ["Günümü planla", "Günümü planlamama yardım et."], web: ["İnternette ara", "İnternette şunu ara: "], file: ["Bir dosyayı incele", "Bu dosyayı oku ve özetle."] },
      tidyHelp: "Yoldaşın konuşmaların arasında gelen kutusunu ayırabilir, bağlantıları onarabilir ve planı güncelleyebilir.", tidyNow: "Şimdi düzenle", tidying: "Kütüphaneyi düzenliyor.", tidied: (when, what) => `Son düzenleme: ${when}. ${what}`, tidyFailed: (when) => `${when} düzenlemesi tamamlanamadı.`
    },
    errors: {
      no_mentorships: "Bu vault'ta henüz mentorluk odası açılamıyor. Vault için \"mentor-agent migrate\" komutunu çalıştırıp sunucuyu yeniden başlat.", exists: "Bu adla bugün bir mentorluk açıldı.", no_room: "Bu oda artık yok.", quiz_over: "Bu soru zaten cevaplandı.",
      busy: "Yoldaşın hâlâ cevap yazıyor. Biraz bekle.", daily_limit: "Bugünkü cevap sınırı doldu. Yarın yeniden başlar; ayar dosyasındaki \"dailyTurns\" ile yükseltebilirsin.", no_agent: "Bu oda için agent kurulmamış.", agent_set: "Odada zaten başka bir agent var. Sunucuda şununla değiştir: mentor-agent agent set",
      agent_missing: "Agent programı sunucuda bulunamadı. Orada kur, sonra şunu çalıştır: mentor-agent service install", agent_signed_out: "Agent sunucuda giriş yapmamış. Orada giriş yapıp tekrar dene.", agent_limit: "AI planının kullanım sınırı doldu. Daha sonra tekrar dene.",
      agent_timeout: "Cevap çok uzun sürdü ve durduruldu.", agent_unsafe: "Agent'ta olmaması gereken araçlar vardı, bu yüzden durduruldu. Sunucuda güncelle.", agent_failed: "Cevap gelmedi. Tekrar dene; nedeni sunucu günlüğünde yazıyor.",
      file_kind: "Bu tür dosya gönderilemiyor. Görsel, PDF ve metin dosyası gönderebilirsin.", file_too_large: "Dosya çok büyük. Görsel ve PDF en fazla 10 MB, metin dosyası 400 KB, hepsi birlikte 14 MB olabilir.", talk_gone: "Bu konuşma artık saklanmıyor.",
      wrong_secret: "Bu parola doğru değil.", locked: "Çok fazla yanlış deneme oldu. 15 dakika sonra tekrar dene.", signed_out: "Oturumun kapandı. Tekrar giriş yap; değişikliklerin duruyor.",
      changed: "Yoldaşın başka bir yerden değiştirildi. Görmek için sayfayı yenile.", invalid: "Adda harf, rakam, boşluk ve . ' - kullanılabilir.", no_companion: "Bu vault'ta henüz yoldaş yok. Vault için \"mentor-agent migrate\" komutunu çalıştırıp sunucuyu yeniden başlat.",
      backup_changed: "Bu arada kopya yine değişti. Bir daha bak.", backup_busy: "Notlar şu anda değişiyor. Biraz sonra tekrar dene.",
      no_session_route: "Bu vault oturum notu alamıyor. Oturum rotası yazılabilir ve kuralı \"auto\" olmalı.",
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
    joke: "The slides won't write themselves. I asked.",
    curiosity: ["", "", "Which slide is the hard one, and what happened when you last sat down to it?"], initiative: ["", "", "By the way, the talk in March needs the same numbers, so keep them at hand."],
    structure: ["", "", "Two things are left: first the slides, then a trial run."], pace: ["Only open the file tonight. That is enough.", "", "Let's finish both parts tomorrow and rehearse the same evening."]
  },
  tr: {
    hello: ["İyi akşamlar.", "Merhaba, seni görmek güzel.", "Hey, hoş geldin! Ben de seni bekliyordum."],
    point: ["Bugün sunum nasıl gitti?", "Sunum hâlâ açık duruyor.", "Sunum hâlâ bitmedi ve cuma günü teslim."],
    promise: ["", "", "Pazartesi bugün bitireceğini söylemiştin. Ne oldu?"],
    detail: "Yarın üç saatin boş ve en uzun iki bölüm sona kaldı; ben olsam oradan başlardım.",
    outlook: ["Sıradaki adım: yarın 10.00'da son iki slayta 30 dakika.", "Ona bir zaman bulalım mı?", "Bunu bitirmek bu hafta senin için ne demek olurdu?"],
    joke: "Slaytlar kendi kendini yazmıyor. Sordum.",
    curiosity: ["", "", "En çok hangi slaytta zorlanıyorsun, son oturduğunda ne oldu?"], initiative: ["", "", "Bu arada marttaki konuşmaya da aynı rakamlar lazım, elinin altında dursun."],
    structure: ["", "", "İki iş kaldı: önce slaytlar, sonra bir prova."], pace: ["Bu akşam yalnızca dosyayı aç, yeter.", "", "Yarın iki bölümü de bitirip akşamına prova yapalım."]
  }
};

/** An example of how these settings sound, so a slider can be heard while it moves. */
export function sampleSpeech(language, settings) {
  const lines = LINES[language];
  const level = (slider) => settings[slider] <= 2 ? 0 : settings[slider] >= 4 ? 2 : 1;
  const parts = [lines.hello[level("warmth")], lines.point[level("directness")], lines.promise[level("accountability")]];
  if (level("talkativeness") === 2) parts.push(lines.detail);
  for (const slider of ["structure", "curiosity", "initiative", "pace"]) parts.push(lines[slider][level(slider)]);
  if (level("humor") === 2) parts.push(lines.joke);
  if (level("talkativeness") > 0 || level("outlook") !== 1) parts.push(lines.outlook[level("outlook")]);
  return parts.filter(Boolean).join(" ");
}
