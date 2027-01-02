import { expect, test } from "vitest";
import { focusPlan } from "../public/focus.js";
import { series, plot } from "../public/neural.js";

const empty = {date:"2027-01-04", goals:[], rooms:[], week:null};
const retry = {id:"sql", lesson:"done", status:"open", latest:{date:"2027-01-03",score:4,missed:["join"]}};
const review = {id:"past",status:"passed",due:empty.date};
const data = {...empty, goals:[{path:"work"},{path:"travel"}], rooms:[
  {path:"db",goalPath:"work",stages:[retry]}, {path:"english",goalPath:"travel",stages:[review]}
]};
test("a fresh vault starts an interview even without a renderer",()=>{

  expect(focusPlan(empty).mode).toBe("start");
});
test("charts group time by calendar day and count scheduled reviews across years",()=>{
  const events = [{date:"2027-01-01",minutes:20},{date:"2027-01-01",minutes:25},{date:"2027-01-08"}];
  const days = series("2026-12-31",events);
  expect(days.map(d=>d.total)).toEqual([0,45,0,0,0,0,0]);
  expect(series("2027-01-04",events)[4].total).toBe(1);
  expect(plot([0,0]).path).not.toMatch(/NaN|Infinity/);
});
test("a due review takes priority until a specific goal is selected",()=>{
  expect(focusPlan(data)).toMatchObject({mode:"review",room:{path:"english"},retained:0});
  expect(focusPlan(data,"work")).toMatchObject({mode:"retry",step:retry,retained:0});
});
test("self reports do not count as failed checks and only retention counts as verified",()=>{
  const stages = [{...retry, latest:{score:null}}, {...review,due:null,status:"retained"}];
  expect(focusPlan({...empty, rooms:[{path:"db",stages}]})).toMatchObject({mode:"continue",retained:1});
});
test("a standalone weekly action does not inherit another goal",()=>{
  const task={id:"walk",minutes:15,actualMinutes:0};
  expect(focusPlan({...empty, goals:data.goals, week:{actions:[task]}})).toMatchObject({mode:"plan",task,goal:undefined});
});
