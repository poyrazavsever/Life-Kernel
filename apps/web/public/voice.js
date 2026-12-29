// Dictation: the browser writes down what you say. The companion answers in writing.

/** Listening stops by itself after this many stretches in which nobody spoke. */
const PATIENCE = 5;
const LOCALES = { en: "en-US", tr: "tr-TR" };

const recall = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const remember = (key, value) => { try { localStorage.setItem(key, value); } catch { /* private mode: asked again next time */ } };
export const knowsVoice = () => recall("voice") === "known";
export const learnVoice = () => remember("voice", "known");

const Recognition = () => globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
/** Browsers give a page the microphone only on this computer or over https. */
export const canListen = () => Boolean(Recognition()) && globalThis.isSecureContext;

/**
 * Listens until it is stopped, through pauses too. `write` gets everything heard since the start, and `changed` is
 * called when listening begins or ends, with the reason when it ended by itself.
 */
export function createDictation({ language, write, changed }) {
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
      timer = setTimeout(listen, 250);
    };
    try { mine.start(); } catch { stop("failed"); }
  }

  document.addEventListener("visibilitychange", () => { if (document.hidden) stop(); });

  return {
    on: () => on,
    /** Call this from a press: browsers allow the microphone only then. */
    start() {
      if (on || !canListen()) return;
      on = true; before = ""; silences = 0;
      listen();
      if (on) changed("");
    },
    stop: () => stop()
  };
}
