import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

let listeners, heard, spoken, ears;
beforeEach(() => {
  vi.useFakeTimers();
  [listeners, heard, spoken, ears] = [{}, [], [], []];
  vi.stubGlobal("document", { hidden: false, addEventListener: (name, run) => { listeners[name] = run; } });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("isSecureContext", true);
  vi.stubGlobal("SpeechSynthesisUtterance", class { constructor(text) { this.text = text; } });
  vi.stubGlobal("speechSynthesis", { getVoices: () => [{ lang: "tr-TR", localService: true, voiceURI: "t" }], cancel() {}, speak: (utterance) => { if (utterance.text.trim()) spoken.push(utterance); } });
  vi.stubGlobal("SpeechRecognition", class { constructor() { ears.push(this); } start() {} abort() { this.aborted = true; } });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const load = () => import("../public/voice.js");
const say = (ear, ...parts) => ear.onresult({ results: parts.map((transcript) => [{ transcript }]) });
async function conversation() {
  const { createVoice } = await load(), log = [], voice = createVoice({ language: () => "tr", write: (text) => heard.push(text), send: () => { log.push("send"); voice.sent(); }, changed: (state, problem) => log.push(problem ? `${state}:${problem}` : state) });
  return { voice, log };
}

describe("reading an answer aloud", () => {
  it("reads sentences, without signs, tables, code, or addresses", async () => {
    const { sentences } = await load();
    expect(sentences("## Evening\n\nGood, **Deniz**! See [[Week|the week]].\n\n- [ ] Draw 🎨 it\n  - Then rest\n\n```\ncode\n```\n\n| a | b |\n| - | - |\n| 1 | 2 |\n\nMore at https://www.example.com/a/b?c now."))
      .toEqual(["Evening", "Good, Deniz!", "See the week.", "Draw it", "Then rest", "More at example.com now."]);
    expect(sentences("Saat 21.30 iyi mi? Evet...")).toEqual(["Saat 21.30 iyi mi?", "Evet..."]);
  });
  it("leaves out a sentence that is still being written, and splits a very long one", async () => {
    const { sentences } = await load();
    expect(sentences("One. Two. Thr", false)).toEqual(["One.", "Two."]);
    expect(sentences("", false)).toEqual([]);
    const long = `${"word, ".repeat(100)}end.`, parts = sentences(long);
    expect(parts.every((part) => part.length <= 220)).toBe(true);
    expect(parts.join(" ")).toBe(long);
    expect(sentences("x".repeat(500)).join("")).toBe("x".repeat(500));
  });
  it("goes on where a rewritten answer parts from what was said", async () => {
    const { unsaid } = await load();
    expect(unsaid(["A.", "B."], ["A."])).toEqual(["B."]);
    expect(unsaid(["A.", "C."], ["A.", "B."])).toEqual(["C."]);
    expect(unsaid(["A."], ["A.", "B."])).toEqual([]);
  });
  it("uses a voice from the internet only when it was chosen", async () => {
    const { pickVoice } = await load(), online = { lang: "tr-TR", localService: false, voiceURI: "far" }, here = { lang: "tr_TR", localService: true, voiceURI: "near" }, other = { lang: "en-US", localService: true, voiceURI: "en" };
    expect(pickVoice([online, other], "tr", null)).toBeNull();
    expect(pickVoice([online, here, other], "tr", null)).toBe(here);
    expect(pickVoice([online, here, other], "tr", "far")).toBe(online);
    expect(pickVoice([online, here, other], "tr", "en")).toBe(here);
  });
});

describe("a spoken conversation", () => {
  it("listens, sends after a pause, reads the answer, and listens again", async () => {
    const { voice, log } = await conversation();
    voice.start(true);
    say(ears[0], "Bugün", "çizdim");
    vi.advanceTimersByTime(1500);
    say(ears[0], "Bugün", "çizdim sonra yürüdüm");
    vi.advanceTimersByTime(1500);
    expect(log).toEqual(["listening"]);
    vi.advanceTimersByTime(600);
    expect(heard.at(-1)).toBe("Bugün çizdim sonra yürüdüm");
    expect(ears[0].aborted).toBe(true);
    voice.hear("Güzel. Peki yar");
    voice.hear("Güzel. Peki yarın ne var?", true);
    voice.yourTurn();
    expect(spoken.map(({ text }) => text)).toEqual(["Güzel."]);
    expect(ears).toHaveLength(1);
    spoken[0].onend();
    spoken[1].onend();
    expect(spoken.map(({ text }) => text)).toEqual(["Güzel.", "Peki yarın ne var?"]);
    expect(ears).toHaveLength(2);
    expect(log).toEqual(["listening", "waiting", "send", "speaking", "listening"]);
  });
  it("never listens while it speaks, goes on when the browser forgets the end, and can be hushed", async () => {
    const { voice } = await conversation();
    voice.start(false);
    voice.hear("Bir. İki. Üç.", true);
    voice.yourTurn();
    expect([voice.speaking(), ears.length]).toEqual([true, 0]);
    vi.advanceTimersByTime(6000);
    expect(spoken.at(-1).text).toBe("İki.");
    voice.hush();
    expect([voice.speaking(), ears.length, spoken.length]).toEqual([false, 1, 2]);
  });
  it("stops the microphone when it may not listen, when nobody speaks, and when the page is hidden", async () => {
    const { voice, log } = await conversation();
    voice.start(true);
    ears[0].onerror({ error: "not-allowed" });
    expect([voice.on(), log.at(-1)]).toEqual([false, "off:blocked"]);
    voice.start(true);
    for (let time = 0; time < 5; time += 1) { ears.at(-1).onerror({ error: "no-speech" }); ears.at(-1).onend(); vi.advanceTimersByTime(300); }
    expect([voice.on(), log.at(-1)]).toEqual([false, "off:quiet"]);
    voice.start(true);
    document.hidden = true;
    listeners.visibilitychange();
    expect([voice.on(), ears.at(-1).aborted]).toEqual([false, true]);
  });
  it("lets you type instead, and works without a microphone", async () => {
    const { voice } = await conversation();
    voice.start(true);
    voice.typing();
    expect([voice.state(), ears[0].aborted]).toEqual(["ready", true]);
    voice.stop();
    vi.stubGlobal("isSecureContext", false);
    voice.start(true);
    expect([voice.state(), ears.length]).toEqual(["ready", 1]);
  });
});
