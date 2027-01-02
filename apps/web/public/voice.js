// Dictation: what you say becomes text, written down by the owner's own server where speech recognition is installed, or else by the browser. The companion answers in writing.

/** Listening stops by itself after this many stretches in which nobody spoke. */
const PATIENCE = 5;
const LOCALES = { en: "en-US", tr: "tr-TR" };

const recall = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const remember = (key, value) => { try { localStorage.setItem(key, value); } catch { /* private mode: asked again next time */ } };
/** Who hears you was said before. Whoever agreed to the browser's makers has nothing to add for their own server. */
export const knowsVoice = (own) => recall("voice") === "known" || (own && recall("voice") === "own");
export const learnVoice = (own) => remember("voice", own ? "own" : "known");

const Recognition = () => globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
/** Browsers give a page the microphone only on this computer or over https. */
export const canListen = (own) => globalThis.isSecureContext && Boolean(own ? globalThis.AudioWorkletNode && navigator.mediaDevices?.getUserMedia : Recognition());

// ---- written down by the server ----

const TENTHS = 10, BEFORE = 4;
/**
 * Cuts the sound into pieces at the pauses, so that text appears while you go on talking. It takes frames of a tenth of a
 * second. Only silence is left out: what belongs to a word is always in exactly one piece.
 */
export function createCutter(piece) {
  let frames = [], levels = [], floor = 0.004, quiet = 0, spoken = 0;
  const give = (count) => {
    const length = frames.slice(0, count).reduce((sum, frame) => sum + frame.length, 0), whole = new Int16Array(length);
    let at = 0;
    for (const frame of frames.slice(0, count)) { whole.set(frame, at); at += frame.length; }
    frames = frames.slice(count);
    levels = levels.slice(count);
    if (spoken) piece(whole);
    quiet = 0;
    spoken = frames.length ? 1 : 0;
  };
  return {
    /** Returns how loud it is, from 0 to 1, and whether somebody speaks. */
    add(frame) {
      let sum = 0;
      for (const sample of frame) sum += sample * sample;
      const level = Math.sqrt(sum / frame.length) / 32_768;
      // The room's own noise: falls at once, rises slowly and only so far, so that no sentence passes for noise. A loud room is sent along; the server tells speech from noise.
      floor = Math.max(0.0008, Math.min(level, floor * 1.01, 0.012));
      const speaks = level > Math.max(0.0025, floor * 2.5);
      frames.push(frame);
      levels.push(level);
      if (speaks) { spoken += 1; quiet = 0; } else quiet += 1;
      if (!spoken) { frames = frames.slice(-BEFORE); levels = levels.slice(-BEFORE); } else {
        const length = frames.length;
        if (quiet >= 10 || (quiet >= 6 && length >= 2 * TENTHS) || (quiet >= 3 && length >= 8 * TENTHS)) give(length);
        // No pause for a long time: cut where it was quietest lately, between two words.
        else if (length >= 22 * TENTHS) { const late = levels.slice(-5 * TENTHS); give(length - late.length + late.indexOf(Math.min(...late)) + 1); }
      }
      return { level: Math.min(1, level * 8), speaks };
    },
    /** The rest, when listening ends. */
    end() { if (spoken) give(frames.length); frames = []; levels = []; }
  };
}

async function hear(sound, language, room) {
  let response;
  try {
    response = await fetch("/web/hear", { method: "POST", headers: { "content-type": "application/octet-stream", "x-lang": language, ...(room ? { "x-room": encodeURIComponent(room) } : {}) }, body: sound });
  } catch { throw Object.assign(new Error("offline"), { code: "offline" }); }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Object.assign(new Error(data.message ?? "failed"), { code: data.error ?? "failed" });
  return data.text;
}

const QUIET_FOR = 60 * TENTHS;
/** The same as createDictation, but recorded here and written down by the owner's server. */
function createRecording({ language, room, write, changed, level }) {
  let on = false, closing = [], heard = [], open = 0, turn = 0, silent = 0, done = [];
  const say = () => write(heard.filter(Boolean).join(" "));
  const settled = () => { if (open || on) return; for (const tell of done.splice(0)) tell(); };

  async function piece(sound) {
    const mine = turn, at = heard.push("") - 1;
    open += 1;
    changed("");
    try {
      // A short interruption of the line must not cost a sentence.
      const text = await hear(sound, language(), room()).catch((error) => { if (error.code !== "offline") throw error; return new Promise((again) => { setTimeout(again, 1500); }).then(() => hear(sound, language(), room())); });
      if (mine === turn && text) { heard[at] = text; say(); }
    } catch (error) { if (mine === turn) { if (on) end(); changed(error.code === "offline" ? "offline" : "ear"); } } finally {
      if (mine === turn) { open -= 1; if (!open) changed(""); settled(); }
    }
  }
  let cutter = createCutter(piece);
  function end() {
    on = false;
    for (const close of closing.splice(0)) close();
    cutter.end();
  }
  function stop(problem = "") {
    if (!on) return;
    end();
    changed(problem);
    settled();
  }
  async function start() {
    if (on || open || !canListen(true)) return;
    on = true; silent = 0; turn += 1; open = 0; heard = [];
    const mine = turn, gone = () => mine !== turn || !on;
    cutter = createCutter(piece);
    changed("");
    void fetch("/web/hear/wake", { method: "POST" }).catch(() => {});
    try {
      const sound = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
      const close = () => { for (const track of sound.getTracks()) track.stop(); };
      if (gone()) return close();
      closing.push(close);
      const context = new AudioContext();
      closing.push(() => void context.close());
      await context.audioWorklet.addModule("recorder.js");
      if (gone()) return;
      await context.resume();
      if (gone()) return;
      const source = context.createMediaStreamSource(sound), recorder = new AudioWorkletNode(context, "recorder", { numberOfOutputs: 0, channelCount: 1, channelCountMode: "explicit" });
      // What lies above half of 16,000 would come back as a hiss.
      const low = () => new BiquadFilterNode(context, { type: "lowpass", frequency: 7_000 });
      source.connect(low()).connect(low()).connect(recorder);
      recorder.port.onmessage = ({ data }) => {
        if (gone()) return;
        const now = cutter.add(data);
        level(now.level);
        silent = now.speaks ? 0 : silent + 1;
        if (silent >= QUIET_FOR) stop("quiet");
      };
      for (const track of sound.getTracks()) track.onended = () => { if (!gone()) stop("microphone"); };
    } catch (error) { if (!gone()) stop(error.name === "NotAllowedError" || error.name === "SecurityError" ? "blocked" : error.name === "NotFoundError" || error.name === "NotReadableError" ? "microphone" : "failed"); }
  }
  const pause = () => { if (document.hidden) stop(); };
  document.addEventListener("visibilitychange", pause);
  return {
    on: () => on, start, stop: () => stop(),
    /** Whether something that was said is still being written down. */
    writing: () => open > 0,
    /** Stop listening, and wait for the last words. */
    finish() { stop(); return open ? new Promise((tell) => { done.push(tell); }) : Promise.resolve(); },
    /** The text was changed by hand: what is heard from now on goes after it. */
    rebase() { turn += 1; open = 0; heard = []; settled(); changed(""); },
    /** Leave: nothing more is written. */
    drop() { document.removeEventListener?.("visibilitychange", pause); turn += 1; open = 0; if (on) { on = false; for (const close of closing.splice(0)) close(); } changed(""); settled(); }
  };
}

// ---- written down by the browser ----

/**
 * Listens until it is stopped, through pauses too. `write` gets everything heard since the start, and `changed` is
 * called when listening begins or ends, with the reason when it ended by itself.
 */
export function createDictation({ own = false, language, room = () => undefined, write, changed, level = () => {} }) {
  if (own) return createRecording({ language, room, write, changed, level });
  let on = false, ear = null, before = "", silences = 0, timer;

  function deafen() {
    clearTimeout(timer);
    const old = ear;
    ear = null;
    try { old?.abort(); } catch { /* it had already stopped */ }
  }
  function stop(problem = "") {
    if (!on) return;
    on = false;
    deafen();
    changed(problem);
  }
  function listen() {
    const mine = new (Recognition())();
    let got = "";
    ear = mine;
    mine.lang = LOCALES[language()];
    mine.interimResults = true;
    // Phones repeat themselves when they listen on and on; there, each stretch ends with the first pause.
    mine.continuous = !matchMedia("(pointer: coarse)").matches;
    mine.onresult = ({ results }) => {
      if (ear !== mine) return;
      got = [...results].map((result) => result[0].transcript.trim()).filter(Boolean).join(" ");
      if (!got) return;
      silences = 0;
      write([before, got].filter(Boolean).join(" "));
    };
    mine.onerror = ({ error }) => {
      if (ear !== mine || error === "no-speech" || error === "aborted") return;
      stop(error === "not-allowed" || error === "service-not-allowed" ? "blocked" : error === "audio-capture" ? "microphone" : error === "network" ? "network" : "failed");
    };
    mine.onend = () => {
      if (ear !== mine) return;
      ear = null;
      if (got) before = [before, got].filter(Boolean).join(" ");
      else if ((silences += 1) >= PATIENCE) return stop("quiet");
      // Every moment without a listener is a word lost.
      timer = setTimeout(listen, got ? 0 : 250);
    };
    try { mine.start(); } catch { stop("failed"); }
  }

  const pause = () => { if (document.hidden) stop(); };
  document.addEventListener("visibilitychange", pause);

  return {
    on: () => on,
    /** Call this from a press: browsers allow the microphone only then. */
    start() {
      if (on || !canListen()) return;
      on = true; before = ""; silences = 0;
      listen();
      if (on) changed("");
    },
    stop: () => stop(),
    writing: () => false,
    finish() { stop(); return Promise.resolve(); },
    rebase() {},
    drop() { document.removeEventListener?.("visibilitychange", pause); stop(); }
  };
}
