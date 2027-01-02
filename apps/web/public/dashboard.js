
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
  down:"m6 9 6 6 6-6", plus:"M5 12h14M12 5v14", minus:"M5 12h14", back:"M20 12H4m6-6-6 6 6 6",
  file:"M5 3h9l5 5v13H5ZM14 3v6h5M9 13h6m-6 4h4",
  bell:"M5 11a7 7 0 0 1 14 0q0 4 2 6H3q2-2 2-6m5 9q2 2 4 0",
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
const pins = [[35,27],[63,40],[43,49],[56,18],[43,13],[53,36]];

export function createDashboard(state, host) {
  const w=labels[language()], locale=language()==="tr" ? "tr-TR" : "en-GB";
  const day = (date,opts={day:"numeric",month:"short"}) => new Date(date+"T12:00:00").toLocaleDateString(locale,opts);
  let selected, list=false, signature, charts;
  const node = el("section",{class:"dashboard","aria-label":w.today});
  const frame = div("dash-frame");
  const status = el("p",{class:"dash-status",role:"status"});
  const tr = language()==="tr";
  const copy = (a,b) => tr ? a : b;
  let zoom=1;
  const brand=el("a",{href:"#/","aria-label":"Mentor Agent",onclick:()=>{selected=undefined;switchView(false,false);}},
    el("img",{src:"mentor-mark.svg",alt:"",width:40,height:40}));
  const goals=button(choose,w.goals,glyph("down"));
  const rooms=link("#/rooms",w.rooms,glyph("down"));
  const navigation=el("nav",{},el("a",{href:"#/map","aria-label":w.full},glyph("map"),el("span",{},w.full)),el("a",{href:"#/","aria-current":"page",onclick:()=>{selected=undefined;render();}},w.today),
    goals,rooms,link("#/changes",w.history),tool("search",text().room.find,go("#/search")));
  const alerts=tool("bell",w.upcoming,()=>frame.querySelector(".dash-reviews")?.focus());
  const tools=div("dash-tools",tool("settings",text().room.settings,go("#/settings")),tool("file",w.library,go("#/library")),alerts);
  node.append(el("header",{},brand,navigation,tools),status,frame);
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
    const scan=el("img",{src:"mentor-scan.webp",alt:"",draggable:"false",onerror:()=>{
      if(scan.isConnected) switchView(true,false);
    }});
    const shown=p.stages.slice(0,pins.length);
    if (p.step && !shown.includes(p.step)) shown[1]=p.step;
    const pinsView=shown.map((stage,i)=>{
      const [x,y]=pins[i], title=stage.title+" · "+w[stage.status];
      return el("a",{href:road(stage.room,stage),class:stage===p.step?"hot":"",title,"aria-label":title,
        style:{left:x+"%",top:y+"%"}},el("i"),i<2 ? el("span",{},stage.title) : null);
    });
    const map=div("dash-network",scan,pinsView);
    const plus=tool("plus",copy("Yakınlaştır","Zoom in"),()=>scale(.1));
    const minus=tool("minus",copy("Uzaklaştır","Zoom out"),()=>scale(-.1));
    const rail=div("dash-zoom",el("i"),plus,minus);
    function scale(delta) {
      zoom=Math.max(.8,Math.min(1.3,Math.round((zoom+delta)*10)/10));
      map.style.transform="scale("+zoom+")";
      rail.style.setProperty("--level",(1.3-zoom)*200+"%");
      plus.disabled=zoom>=1.3;
      minus.disabled=zoom<=.8;
    }
    scale(0);
    return div("dash-visual",map,rail);
  }
  function outline(p) {
    const items=[];
    if (p.goal) items.push(link(note(p.goal.path),el("small",{},w.goalLink),p.goal.title,glyph("out")));
    for (const room of p.rooms.filter(r=>!p.goal || r.goalPath===p.goal.path || r===p.room)) {
      items.push(link(note(room.path),el("small",{},w.room),room.title,glyph("out")));
      for (const stage of p.stages.filter(s=>s.room===room)) items.push(link(road(room,stage),el("small",{},w[stage.status]),stage.title,stage.latest?.score!=null ? el("b",{},stage.latest.score+"/5") : glyph("arrow")));
    }
    if (!items.length) items.push(p.focus ? link(note(p.focus.source),p.focus.text,glyph("out")) : el("p",{},w.empty));
    return div("dash-outline",items);
  }
  function chart(days, unit="") {
    const ns="http://www.w3.org/2000/svg";
    const svg=document.createElementNS(ns,"svg");
    svg.setAttribute("viewBox","0 0 300 80");
    svg.setAttribute("preserveAspectRatio","none");
    svg.setAttribute("aria-hidden","true");
    const add=(tag,attrs)=>{
      const shape=document.createElementNS(ns,tag);
      for(const [key,value] of Object.entries(attrs)) shape.setAttribute(key,value);
      svg.append(shape);
    };
    const {points,path}=charts.plot(days.map(d=>d.total));
    add("path",{d:path});
    points.forEach(([cx,cy],i)=>{
      if(days[i].total) add("line",{x1:cx,x2:cx,y1:cy,y2:78});
      add("circle",{cx,cy,r:days[i].total ? 4 : 2,class:days[i].total?"on":""});
    });
    return div("dash-chart",svg,div("dash-axis",days.map(d=>{
      const label=day(d.date)+" · "+d.total+unit;
      return el("span",{title:label,"aria-label":label},Number(d.date.slice(-2)));
    })));
  }
  function stats(p) {
    const {week,skills,reviews,retained}=p;
    const metric=(title,n)=>div("dash-metric",el("small",{},title),div("",el("strong",{},n??"—"),n==null?"":w.min));
    const days=charts?.series(p.date,reviews.map(r=>({date:r.due})));
    const rows=skills.slice().sort((a,b)=>Number(b===p.step)-Number(a===p.step)).slice(0,3);
    const max=Math.max(1,...rows.map(s=>s.minutes));
    const stages=rows.map(stage=>el("a",{href:road(stage.room,stage),class:stage===p.step?"now":""},
      div("dash-track",el("i",{style:{width:100*stage.minutes/max+"%"}},duration(stage.minutes))),
      div("dash-detail",el("span",{},stage.title),el("small",{},stage.room.title," · ",w[stage.status],stage.latest?.score!=null?" · "+stage.latest.score+"/5":""))));
    const first=reviews[0];
    return div("dash-stats",
      el("section",{},div("dash-line",el("h2",{},w.weekly),state.week?tool("out",w.calendar,host.week):null),
        week?.blocks?.length ? (charts ? chart(charts.series(week.start,week.blocks)," "+w.min) : null) : el("p",{},w.missing),
        div("dash-line",metric(w.available,week?.available),metric(w.planned,week?.planned),metric(w.actual,week?.actual))),
      el("section",{},div("dash-line",el("h2",{},w.verified," · ",retained," / ",skills.length),tool("list",w.overview,()=>switchView(true))),
        rows.length?div("dash-stages",stages):link("#/rooms",w.newRoom,glyph("out"))),
      el("section",{class:"dash-reviews",tabindex:"-1"},div("dash-line",el("h2",{},w.upcoming),glyph("repeat")),
        div("dash-count",el("strong",{},reviews.length),first?link(road(first.room,first),day(first.due)," · ",first.title):w.noReview),
        days ? chart(days) : null));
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
    goals.replaceChildren(el("small",{},w.goal),el("span",{},goal?.title||w.goals),glyph("down"));
    rooms.replaceChildren(el("small",{},w.rooms),el("span",{},room?.title||w.rooms),glyph("down"));
    alerts.classList.toggle("due",p.reviews.some(r=>r.due<=p.date));
    const toggle = key=>el("button",{type:"button","aria-pressed":String(list===(key==="list")),onclick:()=>switchView(key==="list")},w[key]);
    const title=div("dash-title",tool("back",w.goals,choose),div("",el("h1",{title:heading},heading),
      el("small",{},day(p.date,{weekday:"long",day:"numeric",month:"long",year:"numeric"}))));
    const top=div("dash-line dash-top",title,div("dash-toggle",toggle("list"),toggle("map")));
    const budget=div("dash-budget",el("small",{},copy("Haftalık kalan","Time left this week")),
      div("dash-value",el("strong",{},remaining??"—"),w.min),
      remaining>0?div("dash-ruler",Array.from({length:5},(_,i)=>el("span",{},Math.round(remaining*(5-i)/6)))):null);
    const source=evidence?.room.path||room?.path||goal?.path||p.focus?.source;
    const evidenceCard=div("dash-evidence",
      source?tool("out",w.source,go(note(source))):null,
      div("dash-line",el("h2",{},latest?w.last:w.next),el("b",{},latest ? latest.score===null?w.unverified:latest.score+"/5" : "")),
      el("p",{},evidence?.title||step?.title||room?.title||task?.title||(p.empty?w.empty:w.newRoom)),
      latest?div("dash-line",el("small",{},w[latest.source]),day(latest.date)):null,
      source?link(note(source),w.source,glyph("out")):link("#/rooms",w.rooms,glyph("out")));
    const focus=div("dash-focus",div("dash-line",el("h2",{},w.focus),goal?el("a",{href:note(goal.path),"aria-label":w.goalLink,title:w.goalLink},glyph("out")):null),
      el("p",{},p.empty?w.intro:reason||p.focus?.text||w.missing));
    const track=div("dash-progress",action,el("i", {style:{"--progress":(task?.minutes?Math.min(100,100*task.actualMinutes/task.minutes):0)+"%"}}));
    const footer=div("dash-controls",state.week?button(host.week,w.weekly,glyph("down")):el("span"),track,chat);
    frame.replaceChildren(div("dash-stage"+(list?" as-list":""),top,list?outline(p):visual(p),budget,focus,evidenceCard,footer),stats(p));
  }
  function update() {
    const key=JSON.stringify([state.vault,state.overview,state.agent?.home,state.ears]);
    if (signature===key) return;
    signature=key;
    if (!state.overview?.goals.some(g=>g.path===selected)) selected=undefined;
    render();
  }
  update();
  void import("./neural.js").then(module=>{
    charts=module;
    if (node.isConnected && state.overview) frame.querySelector(".dash-stats")?.replaceWith(stats(current()));
  }).catch(()=>{ if (node.isConnected) switchView(true,false); });
  return {node,update,status};
}
