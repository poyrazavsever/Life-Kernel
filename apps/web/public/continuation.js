import { call, el, explain, language } from "./shared.js";
import { draftKey, roomSteps, submission } from "./handoff.js";

const label = (tr,en) => language()==="tr" ? tr : en;
const action = (name,onclick) => el("button",{type:"button",onclick},name);
const conflict = () => label("Taslak başka cihazda değişti. Yerel metin korundu.","Draft changed on another device. Local text kept.");

export function lessonContext(path, overview, id) {
  const room = overview?.rooms.find(item=>item.path===path);
  const {next,last,review}=roomSteps(room,overview?.date);
  const link = (stage,name) => el("a",{href:"#/road/"+encodeURIComponent(path)+(stage?"/"+stage.id:id?"/step":"")+(id?"/"+id:"")},name);
  const score=last?.latest.score;
  return el("nav",{class:"lesson-context","aria-label":label("Oda bağlamı","Room context")},
    link(next,next?.title ?? label("Yol haritası","Roadmap")),
    last ? link(last,[label("Son kanıt","Last evidence"),score==null?label("Beyan","Report"):score+"/5",...last.latest.missed].join(" · ")) : null,
    review ? link(review,label("Tekrar","Review")+" · "+review.due) : null);
}

// One controller lives for one conversation. Never let late requests fill a different composer.
export function continuation({scope,vault,composer,store,shared,lost}) {
  const key=draftKey(vault,scope);
  const local=store.read(key);
  let pending=local?.pending, version=local?.version ?? null, active=true, syncing=false;
  const status=el("span",{role:"status"});
  const save=action(label("Taslağı eşitle","Sync draft"),()=>sync(true));
  save.title=label("Yalnızca metni kendi sunucuna kaydet","Save only text to your server");
  const load=action(label("Sunucudakini aç","Use server copy"),()=>sync(false,true));
  load.hidden=true;
  const bar=el("div",{class:"handoff"},status,shared?load:null,shared?save:null);
  if(local) composer.fill(local);
  let sending=false, epoch=0;
  function remember() {
    if(active && !sending) store.write(key,{...composer.draft(),pending,version});
  }
  function changed() {
    if(!sending && navigator.onLine!==false && pending && !composer.draft().text) pending=undefined;
    remember();
    if(!load.hidden || syncing) return;
    status.textContent=navigator.onLine===false ? label("Çevrimdışı · Taslak bu sekmede","Offline · Draft in this tab") : "";
  }
  function mismatch() {
    load.hidden=false;
    status.textContent=conflict();
  }
  async function sync(write,replace=false) {
    if(!shared || syncing || !active || sending) return;
    const draft=composer.draft(), mine=epoch;
    if(write && !draft.text.trim() && !version) return;
    syncing=save.disabled=load.disabled=true;
    try {
      const remote=await call("POST","talk/draft",{...scope,...(write?{change:{text:draft.text,expected:version}}:{})});
      if(!active || mine!==epoch || sending || (pending && !replace && !write)) return;
      const current=composer.draft();
      if(!write && (current.text || current.files.length || current.notes.length) && remote.version!==version &&
        current.text!==remote.text && (!replace || draft.text!==current.text)) return mismatch();
      version=remote.version;
      if(!write && (replace || !current.text) && current.text===draft.text) {
        composer.fill({...current,text:remote.text,spoken:false});
        pending=undefined;
      }
      load.hidden=true;
      status.textContent=version && composer.draft().text===remote.text ?
        label("Metin eşitlendi","Text synced") : write && !version ? label("Sunucu taslağı silindi","Server draft cleared") : "";
      remember();
    } catch(error) {
      if(!active || mine!==epoch || lost(error)) return;
      if(error.code==="draft_changed") mismatch();
      else status.textContent=explain(error);
    } finally { syncing=save.disabled=load.disabled=false; }
  }
  const online=()=>{ if(active) void sync(false); };
  composer.node.addEventListener("input",changed);
  globalThis.addEventListener("pagehide",remember);
  globalThis.addEventListener("online",online);
  globalThis.addEventListener("offline",changed);
  if(shared) void sync(false);
  return {
    bar,
    prepare(payload,draft) {
      const data={...payload,...(draft && version ? {draftVersion:version} : {})};
      epoch++;
      sending=true;
      pending=submission(data,pending);
      if(draft) store.write(key,{...draft,pending,version});
      return {...data,requestId:pending.requestId};
    },
    accepted(clear) {
      sending=false;
      pending=undefined;
      if (!clear) return;
      version=null;
      remember();
      status.textContent="";
    },
    failed(error) {
      sending=false;
      if(error.code==="draft_changed") { pending=undefined; mismatch(); }
      remember();
    },
    reconnect(waiting) {
      status.textContent=waiting?label("Yanıt yeniden bağlanıyor…","Reconnecting to the reply…"):"";
    },
    close() {
      remember();
      active=false;
      composer.node.removeEventListener("input",changed);
      globalThis.removeEventListener("pagehide",remember);
      globalThis.removeEventListener("online",online);
      globalThis.removeEventListener("offline",changed);
      bar.remove();
    }
  };
}
