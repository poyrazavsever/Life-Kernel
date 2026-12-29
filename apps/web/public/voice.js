// Talking aloud: the browser writes down what you say, and reads the companion's answer to you, taking turns.
import { parseMarkdown } from "./markdown.js";

/** You have finished speaking after this long without a word. */
const PAUSE = 2000;
/** Listening stops by itself after this many stretches in which nobody spoke. */
const PATIENCE = 5;
const LONGEST = 220;
const LOCALES = { en: "en-US", tr: "tr-TR" };
const SILENT = new Set(["pre", "table", "hr"]);

const words = (node) => typeof node === "string" ? node : node.children.map(words).join("");
/** The pieces of a note that are read in one go: a paragraph, a heading, or one item of a list. */
function pieces(nodes) {
  return nodes.flatMap((node) => {
    if (SILENT.has(node.tag)) return [];
    if (["ul", "ol", "blockquote"].includes(node.tag)) return pieces(node.children);
    if (node.tag !== "li") return [words(node)];
    const deeper = (child) => typeof child !== "string" && ["ul", "ol"].includes(child.tag);
    return [node.children.filter((child) => !deeper(child)).map(words).join(""), ...pieces(node.children.filter(deeper))];
  });
}
function shorter(sentence) {
  const parts = [];
  let rest = sentence;
  while (rest.length > LONGEST) {
    const part = rest.slice(0, LONGEST), at = Math.max(part.lastIndexOf(", ") + 1, part.lastIndexOf("; ") + 1) || part.lastIndexOf(" ");
    parts.push(rest.slice(0, at > 0 ? at : LONGEST).trim());
    rest = rest.slice(at > 0 ? at : LONGEST).trim();
  }
  return [...parts, rest];
}
/** An answer as sentences to read aloud. While it is still being written, its last sentence may not be whole and is left out. */
export function sentences(markdown, done = true) {
  const all = pieces(parseMarkdown(markdown)).flatMap((piece) => piece
    .replace(/https?:\/\/(?:www\.)?([^\s/]+)\S*/g, "$1").replace(/\p{Extended_Pictographic}|\u200D|\uFE0F/gu, "").replace(/\s+/g, " ").trim()
    .split(/(?<=[.!?…]["”')]?)\s+(?=[^\p{Ll}])/u)).filter((sentence) => /[\p{L}\p{N}]/u.test(sentence));
  return (done ? all : all.slice(0, -1)).flatMap(shorter);
}
/** What is new since `said`. An answer can be rewritten halfway; then reading goes on where the two part. */
export function unsaid(all, said) {
  const parted = all.findIndex((sentence, at) => sentence !== said[at]);
  return parted < 0 ? [] : all.slice(parted);
}

const ofLanguage = (voice, lang) => voice.lang.toLowerCase().split(/[-_]/)[0] === lang;
/**
 * The voice to read with: the one chosen before, or one that works on this device. A voice from the internet sends the
 * text to its maker, so it is only used when the owner picked it.
 */
export function pickVoice(voices, lang, chosen) {
  const fitting = voices.filter((voice) => ofLanguage(voice, lang));
  return fitting.find((voice) => voice.voiceURI === chosen) ?? fitting.find((voice) => voice.localService && voice.default) ?? fitting.find((voice) => voice.localService) ?? null;
}

const recall = (key) => { try { return localStorage.getItem(key); } catch { return null; } };
const remember = (key, value) => { try { localStorage.setItem(key, value); } catch { /* private mode: asked again next time */ } };
export const knowsVoice = () => recall("voice") === "known";
export const learnVoice = () => remember("voice", "known");
export const chosenVoice = (lang) => pickVoice(speechSynthesis.getVoices(), lang, recall(`voice-${lang}`));
export const chooseVoice = (lang, voice) => remember(`voice-${lang}`, voice.voiceURI);
export const voicesOf = (lang) => canSpeak() ? speechSynthesis.getVoices().filter((voice) => ofLanguage(voice, lang)) : [];

const Recognition = () => globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
/** Browsers give a page the microphone only on this computer or over https. */
export const canListen = () => Boolean(Recognition()) && globalThis.isSecureContext;
export const canSpeak = () => "speechSynthesis" in globalThis;
if (canSpeak()) speechSynthesis.getVoices(); // Some browsers load their voices only when asked for the first time.

export function sample(lang, sentence) {
  speechSynthesis.cancel();
  speechSynthesis.speak(utterance(lang, sentence));
}
function utterance(lang, sentence) {
  const next = new SpeechSynthesisUtterance(sentence), voice = chosenVoice(lang);
  next.lang = voice?.lang ?? LOCALES[lang];
  if (voice) next.voice = voice;
  return next;
}

/**
 * One spoken conversation. `write` shows what was heard so far, `send` is called when you have finished, and `changed`
 * gets the state (off, listening, waiting, speaking, or ready when it is your turn to type) and, when it stopped by itself, why.
 */
export function createVoice({ language, write, send, changed }) {
  let on = false, state = "off", ear = null, mouth = null, yours = false, hushed = false, queue = [], said = [], silences = 0, timer, guard;

  function set(next, problem = "") {
    const before = state;
    state = next;
    if (before !== next || problem) changed(next, problem, before);
  }
  function deafen() {
    clearTimeout(timer);
    const old = ear;
    ear = null;
    try { old?.abort(); } catch { /* it had already stopped */ }
  }
  function silence() {
    clearTimeout(guard);
    queue = [];
    if (mouth) { mouth = null; speechSynthesis.cancel(); }
  }
  function stop(problem = "") {
    if (!on) return;
    on = false;
    deafen();
    silence();
    set("off", problem);
  }

  function listen() {
    if (document.hidden) return stop();
    if (!canListen()) return set("ready");
    deafen();
    const mine = new (Recognition())();
    let got = "";
    ear = mine;
    mine.lang = LOCALES[language()];
    mine.interimResults = true;
    // Phones repeat themselves when they listen on and on; there, each stretch ends with the first pause.
    mine.continuous = !matchMedia("(pointer: coarse)").matches;
    const done = () => { deafen(); yours = false; set("waiting"); send(); };
    mine.onresult = ({ results }) => {
      if (ear !== mine) return;
      got = [...results].map((result) => result[0].transcript.trim()).filter(Boolean).join(" ");
      if (!got) return;
      silences = 0;
      write(got);
      clearTimeout(timer);
      timer = setTimeout(done, PAUSE);
    };
    mine.onerror = ({ error }) => {
      if (ear !== mine || error === "no-speech" || error === "aborted") return;
      stop(error === "not-allowed" || error === "service-not-allowed" ? "blocked" : error === "audio-capture" ? "microphone" : error === "network" ? "network" : "failed");
    };
    mine.onend = () => {
      if (ear !== mine) return;
      if (got) return done();
      silences += 1;
      if (silences >= PATIENCE) return stop("quiet");
      ear = null;
      timer = setTimeout(listen, 250);
    };
    try { mine.start(); } catch { return stop("failed"); }
    set("listening");
  }

  /** Read the next sentence, or give you the turn when everything has been read. */
  function next() {
    if (!on || mouth) return;
    const sentence = queue.shift();
    if (sentence === undefined) { if (yours) listen(); else set("waiting"); return; }
    const mine = utterance(language(), sentence);
    const over = () => { if (mouth !== mine) return; clearTimeout(guard); mouth = null; next(); };
    mouth = mine;
    mine.onend = over;
    mine.onerror = over;
    // Some browsers forget to say that they have finished.
    guard = setTimeout(() => { if (mouth === mine) speechSynthesis.cancel(); over(); }, 5000 + sentence.length * 150);
    speechSynthesis.speak(mine);
    set("speaking");
  }
  const readable = () => canSpeak() && (speechSynthesis.getVoices().length === 0 || Boolean(chosenVoice(language())));

  document.addEventListener("visibilitychange", () => { if (document.hidden && ear) stop(); });

  return {
    on: () => on,
    state: () => state,
    speaking: () => Boolean(mouth),
    readable,
    /** Call this from a press: browsers allow sound and the microphone only then. `mine` when it is your turn already. */
    start(mine) {
      on = true; yours = mine; silences = 0; hushed = false; queue = []; said = [];
      if (canSpeak()) { speechSynthesis.cancel(); const hello = new SpeechSynthesisUtterance(" "); hello.volume = 0; speechSynthesis.speak(hello); }
      next();
    },
    stop,
    /** Your message is on its way: be quiet and wait for the answer. */
    sent() { yours = false; hushed = false; said = []; silences = 0; deafen(); silence(); if (on) set("waiting"); },
    /** The answer so far. */
    hear(answer, done = false) {
      if (!on || hushed || !readable()) return;
      const all = sentences(answer, done), more = unsaid(all, said);
      if (!more.length) return;
      said = all;
      queue.push(...more);
      next();
    },
    /** The answer is complete and you can speak as soon as it has been read. */
    yourTurn() { if (!on) return; yours = true; next(); },
    /** Do not read the rest of this answer. */
    hush() { hushed = true; silence(); next(); },
    /** You began to type: let you finish. */
    typing() { if (ear || state === "listening") { deafen(); set("ready"); } }
  };
}
