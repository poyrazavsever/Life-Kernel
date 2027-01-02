import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDictation } from "../public/voice.js";

let listeners, heard, ears, log, voice;
beforeEach(() => {
  vi.useFakeTimers();
  [listeners, heard, ears, log] = [{}, [], [], []];
  vi.stubGlobal("document", { hidden: false, addEventListener: (name, run) => { listeners[name] = run; } });
  vi.stubGlobal("matchMedia", () => ({ matches: false }));
  vi.stubGlobal("isSecureContext", true);
  vi.stubGlobal("SpeechRecognition", class { constructor() { ears.push(this); } start() {} abort() { this.aborted = true; } });
  voice = createDictation({ language: () => "tr", write: (text) => heard.push(text), changed: (problem) => log.push(voice.on() ? "on" : `off:${problem}`) });
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const say = (ear, ...parts) => ear.onresult({ results: parts.map((transcript) => [{ transcript }]) });

describe("dictation", () => {
  it("writes what it hears and keeps listening through a pause until it is stopped", () => {
    voice.start();
    expect(ears[0].lang).toBe("tr-TR");
    say(ears[0], "Bugün", " çizdim");
    vi.advanceTimersByTime(20_000);
    expect([voice.on(), log]).toEqual([true, ["on"]]);
    voice.stop();
    expect([heard, ears[0].aborted, log]).toEqual([["Bugün çizdim"], true, ["on", "off:"]]);
    say(ears[0], "geç kalan");
    expect(heard).toHaveLength(1);
  });
  it("keeps the earlier words when the browser begins a new stretch", () => {
    voice.start();
    say(ears[0], "Bugün çizdim");
    ears[0].onend();
    vi.advanceTimersByTime(300);
    say(ears[1], "sonra yürüdüm");
    expect(heard.at(-1)).toBe("Bugün çizdim sonra yürüdüm");
    voice.stop();
    voice.start();
    say(ears[2], "yeni");
    expect(heard.at(-1)).toBe("yeni");
  });
  it("does not start again after it was stopped between two stretches", () => {
    voice.start();
    ears[0].onend();
    voice.stop();
    vi.advanceTimersByTime(1000);
    expect(ears).toHaveLength(1);
  });
  it("stops when it may not listen, when nobody speaks, and when the page is hidden", () => {
    voice.start();
    ears[0].onerror({ error: "not-allowed" });
    expect([voice.on(), log.at(-1)]).toEqual([false, "off:blocked"]);
    voice.start();
    for (let time = 0; time < 5; time += 1) { ears.at(-1).onerror({ error: "no-speech" }); ears.at(-1).onend(); vi.advanceTimersByTime(300); }
    expect([voice.on(), log.at(-1)]).toEqual([false, "off:quiet"]);
    voice.start();
    document.hidden = true;
    listeners.visibilitychange();
    expect([voice.on(), ears.at(-1).aborted]).toEqual([false, true]);
  });
  it("does nothing where the browser cannot listen", () => {
    vi.stubGlobal("isSecureContext", false);
    voice.start();
    expect([voice.on(), ears.length]).toEqual([false, 0]);
  });
});

it("handles local permission rejection without opening the browser recognizer", async()=>{
  const getUserMedia=vi.fn().mockRejectedValue({name:"NotAllowedError"});
  vi.stubGlobal("navigator",{mediaDevices:{getUserMedia}});
  vi.stubGlobal("AudioWorkletNode",class {});
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue({}));
  const changed=vi.fn();
  const local=createDictation({own:true,language:()=>"tr",write:vi.fn(),changed});
  await local.start();
  expect(changed).toHaveBeenLastCalledWith("blocked");
  expect(local.on()).toBe(false);
  expect(ears).toHaveLength(0);
  local.drop();
});

it("keeps keyboard corrections when a stopped recognizer returns late",()=>{
  voice.start();
  say(ears[0],"Original");
  voice.stop();
  voice.rebase();
  say(ears[0],"Stale");
  expect(heard).toEqual(["Original"]);
  voice.drop();
});

it("releases the local mic and discards a delayed transcription after a manual edit", async()=>{
  const stop=vi.fn(), write=vi.fn();
  let reply, recorder;
  vi.stubGlobal("navigator",{mediaDevices:{getUserMedia:async()=>({getTracks:()=>[{stop}]})}});
  vi.stubGlobal("AudioWorkletNode",class { constructor(){ this.port={}; recorder=this.port; } });
  vi.stubGlobal("BiquadFilterNode",class { connect(node){return node;} });
  vi.stubGlobal("AudioContext",class {
    audioWorklet={addModule:async()=>{}};
    resume() {}
    close() {}
    createMediaStreamSource(){return {connect:node=>node};}
  });
  vi.stubGlobal("fetch",vi.fn(async path=>path.endsWith("wake")?{}:new Promise(resolve=>{reply=resolve;})));
  const local=createDictation({own:true,room:()=>"study/sql.md",language:()=>"tr",write,changed:vi.fn()});
  await local.start();
  recorder.onmessage({data:new Int16Array(1600).fill(9000)});
  local.stop();
  expect(stop).toHaveBeenCalledOnce();
  expect(local.writing()).toBe(true);
  local.rebase();
  reply({ok:true,json:async()=>({text:"stale"})});
  await vi.runAllTimersAsync();
  expect(write).not.toHaveBeenCalled();
  expect(local.writing()).toBe(false);
  local.drop();
});
