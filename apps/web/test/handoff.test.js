import { afterEach, expect, it, vi } from "vitest";
import { draftKey, roomSteps, submission, tabDrafts } from "../public/handoff.js";

afterEach(()=>vi.unstubAllGlobals());
it("isolates conversations, persists reloads and clears only its own drafts",()=>{
  const storage={other:"value",setItem(k,v){this[k]=v;},getItem(k){return this[k];},removeItem(k){delete this[k];}};
  vi.stubGlobal("sessionStorage",storage);
  const scope={kind:"chat",room:"rooms/a.md",id:"one"};
  const key=draftKey("personal",scope);
  const draft={text:"unsent",spoken:true};
  tabDrafts().write(key,draft);
  const restored=tabDrafts();
  expect(restored.read(key)).toEqual(draft);
  for(const next of [{room:"b"},{kind:"daily-circle"},{id:"two"},{id:undefined}]) {
    expect(restored.read(draftKey("personal",{...scope,...next}))).toBeFalsy();
  }
  expect(restored.read(draftKey("work",scope))).toBeFalsy();
  restored.clear();
  expect(tabDrafts().read(key)).toBeFalsy();
  expect(storage.other).toBe("value");
});
it("keeps drafts in memory if storage is blocked",()=>{
  const store=tabDrafts();
  store.write("room",{text:"hello"});
  expect(store.read("room").text).toBe("hello");
  store.write("room",null);
  expect(store.read("room")).toBeFalsy();
});
it("keeps the request ID only for an unchanged retry",()=>{
  const payload={text:"Try",files:["a"],fresh:true};
  const pending=submission(payload);
  expect(submission({...payload},pending)).toEqual(pending);
  expect(submission({...payload,text:"Edited"},pending).requestId).not.toBe(pending.requestId);
  expect(submission({...payload,files:[]},pending).requestId).not.toBe(pending.requestId);
});
it("separates today's review from the latest evidence and pending lesson",()=>{
  const stages=[{id:"lesson",lesson:"pending"},{id:"review",due:"2027-01-02"},{id:"evidence",latest:{date:"2027-01-01"}}];
  expect(roomSteps({stages},"2027-01-01").next.id).toBe("lesson");
  expect(roomSteps({stages},"2027-01-02")).toEqual({next:stages[1],review:stages[1],last:stages[2]});
});
