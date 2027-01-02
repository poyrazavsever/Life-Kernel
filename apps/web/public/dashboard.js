import { el, language, text } from "./shared.js";
import { focusPlan } from "./focus.js";
import { canListen } from "./voice.js";

const labels = {
  tr: {
    today:"Bugün", goals:"Hedefler", rooms:"Odalar", history:"Geçmiş", library:"Kütüphane", chat:"Mentörle konuş", voice:"Sesli konuş",
    map:"Harita", list:"Liste", focus:"Bugünün odağı", min:"dk", question:"Önümüzdeki üç ay içinde neyi değiştirmek veya öğrenmek istiyorsun?",
    start:"İlk görüşmeyi başlat", intro:"Bir hedef ve ayırabileceğin süreyle başlayalım.", review:"Tekrarı başlat", retry:"Yeniden dene",
    continue:"Çalışmaya devam et", plan:"Haftayı planla", discuss:"Sonraki adımı belirle", due:"Bugün yeniden uygulama zamanı.",
    left:n=>"Bu hafta "+n+" dakikan kaldı.", missing:"Haftalık süreni belirleyerek çalışmayı planla.", last:"Son deneme",
    missed:"Eksik kontrol", attempt:"Kontrol geçti", source:"Kaydı aç", noAttempt:"Henüz deneme yok", room:"Konu odası",
    newRoom:"Öğrenmek istediğin konu için bir oda aç.", goal:"Hedef", open:"Açık", retained:"Doğrulandı", passed:"Geçti",
    weekly:"Haftalık süre", planned:"Planlanan", actual:"Gerçekleşen", verified:"Doğrulanan beceriler", upcoming:"Yaklaşan tekrarlar",
    noReview:"Planlanmış tekrar yok", noSkill:"Henüz beceri eklenmedi", available:"Müsait", full:"Tüm bağlantılar", empty:"İlk hedefini görüşmede belirle.",
    overview:"Hedef haritası", calendar:"Haftalık planı aç", next:"Sıradaki adım", pick:"Hedefi seç", warning:"Plan yüklenemedi.", reload:"Yenile",
    homework:"Ödev", rubric:"Rubrik", test:"SQL testi", statement:"Beyan", unverified:"Doğrulanamadı", goalLink:"Hedef kaydı", setup:"Görüşmeyi tamamla"
  },
  en: {
    today:"Today", goals:"Goals", rooms:"Rooms", history:"History", library:"Library", chat:"Talk to mentor", voice:"Voice chat",
    map:"Map", list:"List", focus:"Today's focus", min:"min", question:"What do you want to change or learn in the next three months?",
    start:"Start first meeting", intro:"Start with one goal and the time you can set aside.", review:"Start review", retry:"Try again",
    continue:"Continue learning", plan:"Plan the week", discuss:"Choose the next step", due:"It’s time to practise again.",
    left:n=>"You have "+n+" minutes left this week.", missing:"Set your available time to plan this week.", last:"Last attempt",
    missed:"Missed check", attempt:"Checks passed", source:"Open source", noAttempt:"No attempts yet", room:"Subject room",
    newRoom:"Open a room for a subject you want to learn.", goal:"Goal", open:"Open", retained:"Verified", passed:"Passed",
    weekly:"Weekly time", planned:"Planned", actual:"Actual", verified:"Verified skills", upcoming:"Upcoming reviews",
    noReview:"No reviews scheduled", noSkill:"No skills yet", available:"Available", full:"All connections", empty:"Set your first goal in the interview.",
    overview:"Goal map", calendar:"Open weekly plan", next:"Next step", pick:"Select goal", warning:"Plan unavailable.", reload:"Refresh",
    homework:"Homework", rubric:"Rubric", test:"SQL test", statement:"Self-report", unverified:"Unverified", goalLink:"Goal record", setup:"Finish interview"
  }
};
const shapes = {
  logo:"M12 2 22 8v8l-10 6L2 16V8ZM2 8l10 6 10-6M12 14v8M7 5l10 6v6",
  search:"M19 19l-4-4M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Z",
  settings:"M3 7h4m4 0h10M3 17h10m4 0h4M11 7a2 2 0 1 1-4 0 2 2 0 1 1 4 0M17 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
  arrow:"M4 12h16m-6-6 6 6-6 6", out:"M5 19 19 5M7 5h12v12",
  voice:"M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0ZM5 10v1a7 7 0 0 0 14 0v-1M12 18v4m-3 0h6",
  chat:"M5 17 3 21l6-2h8a4 4 0 0 0 4-4V8a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v5q0 3 2 4M8 10h8m-8 4h4",
  map:"M11 5a2 2 0 1 0 4 0 2 2 0 0 0-4 0M3 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0M17 16a2 2 0 1 0 4 0 2 2 0 0 0-4 0M6 15l6-8m2 0 4 7M7 17l10-1",
  list:"M4 6h1m0 6H4m0 6h1M9 6h11M9 12h11M9 18h11",
  clock:"M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 6v6l4 2",
  check:"m5 12 4 4L19 6M21 12a9 9 0 1 1-8-9",
  repeat:"M4 10a8 8 0 0 1 14-3l2 3m0-6v6h-6m6 4a8 8 0 0 1-14 3l-2-3m0 6v-6h6",
  books:"M4 4v16M9 4v16m5-15 5 14"
};
function glyph(key) {
  const ns = "http://www.w3.org/2000/svg", svg = document.createElementNS(ns,"svg"), path = document.createElementNS(ns,"path");
  svg.setAttribute("viewBox","0 0 24 24");
  svg.setAttribute("aria-hidden","true");
  path.setAttribute("d",shapes[key]); svg.append(path);
  return svg;
}
const div = (name,...children) => el("div",{ class:name },...children);
const link = (href,...children) => el("a",{ href },...children);
const button = (onclick,...children) => el("button",{type:"button",onclick},...children);
const tool = (key,label,onclick) => el("button",{type:"button",title:label,"aria-label":label,onclick},glyph(key));
const go = href => () => { location.hash=href; };
const note = path => "#/note/"+encodeURIComponent(path);
const road = (room,step) => "#/road/"+encodeURIComponent(room.path)+(step ? "/"+step.id : "");
const pins = [[-110,-65],[103,13],[-77,95],[78,-99],[-130,20],[60,104]];

export function createDashboard(state, host) {
  const w=labels[language()], locale=language()==="tr" ? "tr-TR" : "en-GB";
  const day = (date,opts={day:"numeric",month:"short"}) => new Date(date+"T12:00:00").toLocaleDateString(locale,opts);
  let selected, list=false, signature;
  const node = el("section",{class:"dashboard","aria-label":w.today});
  const frame = div("dash-frame");
  const status = el("p",{class:"dash-status",role:"status"});
  const tools = div("dash-tools",tool("search",text().room.find,go("#/search")),tool("books",w.library,go("#/library")),tool("settings",text().room.settings,go("#/settings")));
  const goals = button(()=>choose(),w.goals);
  const navigation = el("nav",{"aria-label":w.today},el("a",{href:"#/","aria-current":"page",onclick:()=>{ selected=undefined; render(); }},w.today),goals,link("#/rooms",w.rooms),link("#/changes",w.history));
  node.append(el("header",{},div("dash-head",link("#/",glyph("logo"),"Mentor Agent"),navigation,tools)),status,frame);
  const talk = () => go(state.agent?.home ? "#/talk/chat" : "#/meet/chat")();
  const duration = n => n==null ? "—" : n+" "+w.min;
  const current = () => focusPlan(state.overview,selected);
  function choose() {
    const dialog = el("dialog",{class:"dash-picker","aria-label":w.goals,onclose:()=>dialog.remove()});
    const data = state.overview;
    dialog.append(div("dash-line",el("h2",{},w.goals),button(()=>dialog.close(),text().room.close)));
    for (const goal of data?.goals ?? []) {
      dialog.append(div("dash-choice",button(()=>{ selected=goal.path; dialog.close(); render(); },goal.title),
        el("a",{href:note(goal.path),onclick:()=>dialog.close()},w.source,glyph("out"))));
    }
    if (!data?.goals.length) dialog.append(el("p",{},w.empty),button(()=>{ dialog.close(); host.start(); },w.start));
    document.body.append(dialog);
    dialog.showModal();
  }
  function switchView(next,focus=true) {
    list=next; render();
    if (focus) frame.querySelector('[aria-pressed="true"]')?.focus({preventScroll:true});
  }
  function visual(p) {
    const canvas=el("canvas",{"aria-hidden":"true"});
    const shown=p.stages.slice(0,pins.length);
    if (p.step && !shown.includes(p.step)) shown[shown.length-1]=p.step;
    const anchors=shown.map((stage,i)=>({x:pins[i][0],y:pins[i][1],warm:stage===p.step,stage}));
    const map=div("dash-network",canvas,anchors.map(({x,y,warm,stage},i)=>el("a",{
      href:road(stage.room,stage),class:warm?"hot":"", title:stage.title+" · "+w[stage.status],
      "aria-label":stage.title+" · "+w[stage.status],style:{left:(320+x)/6.4+"%",top:(265+y)/5.3+"%"}
    },String(i+1).padStart(2,"0"))));
    const fail = () => { if (canvas.isConnected) switchView(true, map.contains(document.activeElement)); };
    requestAnimationFrame(()=> {
      if (canvas.isConnected) void import("./neural.js").then(({drawNetwork})=>{
        if (canvas.isConnected && !drawNetwork(canvas,anchors)) fail();
      }).catch(fail);
    });
    return map;
  }
  function outline(p) {
    const items=[];
    if (p.goal) items.push(link(note(p.goal.path),el("small",{},w.goalLink),p.goal.title,glyph("out")));
    for (const room of p.rooms.filter(r=>!p.goal || r.goalPath===p.goal.path || r===p.room)) {
      items.push(link(note(room.path),el("small",{},w.room),room.title,glyph("out")));
      for (const stage of p.stages.filter(s=>s.room===room)) items.push(link(road(room,stage),el("small",{},w[stage.status]),stage.title,stage.latest?.score!=null ? stage.latest.score+"/5" : glyph("arrow")));
    }
    if (!items.length) items.push(p.focus ? link(note(p.focus.source),p.focus.text,glyph("out")) : el("p",{},w.empty));
    return div("dash-outline",items);
  }
  function stats(p) {
    const { week,skills,reviews,retained }=p;
    const scale=Math.max(week?.actual??0,week?.planned??0,week?.available??0,1);
    const meter = (label,value) => div("dash-meter",el("span",{},label),el("span",{"aria-hidden":"true"},el("i",{style:{width:(value??0)*100/scale+"%"}})),el("b",{},duration(value)));
    const heading = (icon,title) => el("h2",{},glyph(icon),title);
    const first = reviews[0];
    const upcoming = first ? link(road(first.room,first),day(first.due)," · ",first.title,glyph("out")) : el("p",{},w.noReview);
    return div("dash-stats",
      el("section",{},heading("clock",w.weekly),week ? [meter(w.planned,week.planned),meter(w.actual,week.actual)] : el("p",{},w.missing),
        state.week ? button(host.week,w.calendar,glyph("out")) : null),
      el("section",{},heading("check",w.verified),div("dash-number",el("strong",{},retained),el("span",{},"/ "+skills.length),
        div("dash-ticks",skills.slice(0,30).map(s=>el("i",{class:s.status,title:s.title+" · "+w[s.status]})))),
        skills.length ? button(()=>switchView(true),w.list,glyph("out")) : el("p",{},w.noSkill)),
      el("section",{},heading("repeat",w.upcoming),div("dash-number",el("strong",{},reviews.length),
        div("dash-days",Array.from({length:7},(_,i)=>{
          const d=new Date(p.date+"T00:00Z"); d.setUTCDate(d.getUTCDate()+i);
          const date=d.toISOString().slice(0,10);
          return el("span",{class:reviews.some(s=>s.due===date)?"marked":"",title:day(date)},d.getUTCDate());
        }))),upcoming));
  }
  function render() {
    if (!state.overview) {
      frame.replaceChildren(div("dash-failure",el("h1",{},w.warning),button(host.reload,w.reload),button(talk,w.chat),state.week?button(host.week,w.calendar):null));
      return;
    }
    const p=current(), {goal,step,room,task,week,evidence,mode}=p;
    const remaining=week?.remaining, latest=evidence?.latest;
    const heading=goal?.title || task?.title || room?.title || p.focus?.text || week?.outcome || w.question;
    const reason = mode==="review" ? w.due : mode==="retry" ? [w.missed,step.latest.missed.join(", ") || step.title].join(" · ")
      : step?.title || (goal && task?.title) || (!room && goal ? w.newRoom : "");
    const act = p.empty ? host.start : room ? go(road(room,step)) : mode==="plan" && state.week ? host.week : talk;
    const minutes = step && task?.id === step.id ? task.minutes-task.actualMinutes : step?.minutes;
    const action = el("button",{type:"button",class:"dash-cta",onclick:act},w[mode]+(step && minutes>0 ? " · "+duration(minutes) : ""),glyph("arrow"));
    const chat = div("dash-chat",button(talk,glyph("chat"),w.chat),
      state.agent?.home && (canListen() || (state.ears && canListen(true))) ? tool("voice",w.voice,host.voice) : null);
    const toggle = key=>el("button",{type:"button","aria-pressed":String(list===(key==="list")),onclick:()=>switchView(key==="list")},glyph(key),w[key]);
    const top=div("dash-line",div("dash-date",el("i"),day(p.date,{weekday:"long",day:"numeric",month:"long",year:"numeric"})),div("dash-toggle",toggle("map"),toggle("list")));
    const hero=div("dash-focus",el("small",{},p.empty ? w.start : w.focus),el("h1",{},heading),
      el("p",{},p.empty?w.intro:[remaining!=null ? w.left(remaining) : "",reason].filter(Boolean).join(" ")||w.missing),action,chat);
    const evidenceCard = div("dash-evidence",
      div("dash-caption",el("i"),latest?w.last:w.next),
      latest ? div("dash-score",latest.score===null?w.unverified:[el("strong",{},latest.score),"/5"]) : null,
      el("h2",{},evidence?.title || step?.title || room?.title || task?.title || p.focus?.text || (p.empty?w.goal:w.noAttempt)),
      el("p",{},latest ? w[latest.source]+" · "+day(latest.date) : p.empty ? w.empty : step ? duration(step.minutes) : task ? duration(task.minutes) : w.newRoom),
      evidence||room||goal||p.focus ? link(note(evidence?.room.path || room?.path || goal?.path || p.focus.source),w.source,glyph("out")) : link("#/rooms",w.rooms,glyph("out")));
    frame.replaceChildren(top,div("dash-stage"+(list?" as-list":""),hero,list?outline(p):visual(p),evidenceCard),
      div("dash-line dash-foot",goal ? link(note(goal.path),w.goalLink,glyph("out")) : el("span"),link("#/map",w.full,glyph("out"))),stats(p));
  }
  function update() {
    const key=JSON.stringify([state.vault,state.overview,state.agent?.home,state.ears]);
    if (signature===key) return;
    signature=key;
    if (!state.overview?.goals.some(g=>g.path===selected)) selected=undefined;
    render();
  }
  update();
  return {node,update,status};
}
