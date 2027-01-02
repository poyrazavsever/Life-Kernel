// The tab holds unsent work. Only the explicit save action shares text with the owner's server.
const prefix = "mentor:unsent:";
export const draftKey = (vault, {kind, room, id}) => prefix + JSON.stringify([vault,kind,room,id]);
export function tabDrafts() {
  const cache = new Map();
  return {
    read(key) {
      try { return cache.get(key) ?? JSON.parse(globalThis.sessionStorage.getItem(key)); }
      catch { return cache.get(key); }
    },
    write(key, draft) {
      const keep = draft?.text || draft?.files?.length || draft?.notes?.length || draft?.pending;
      if (keep) cache.set(key, draft); else cache.delete(key);
      try {
        if (keep) globalThis.sessionStorage.setItem(key,JSON.stringify(draft)); else globalThis.sessionStorage.removeItem(key);
      } catch { /* A private tab can still switch conversations. */ }
    },
    clear() {
      cache.clear();
      try { for (const key of Object.keys(globalThis.sessionStorage)) if (key.startsWith(prefix)) globalThis.sessionStorage.removeItem(key); }
      catch { /* Storage is disabled. */ }
    }
  };
}

export function submission(payload, pending) {
  const signature = JSON.stringify(payload);
  const requestId = pending?.signature === signature ? pending.requestId :
    crypto.randomUUID?.() ?? (Date.now()+"-"+Math.random().toString(36).slice(2));
  return { signature, requestId };
}

export function roomSteps(room, today) {
  const stages = room?.stages ?? [];
  const last = stages.filter(s=>s.latest).sort((a,b)=>b.latest.date.localeCompare(a.latest.date))[0];
  const review = stages.filter(s=>s.due).sort((a,b)=>a.due.localeCompare(b.due))[0];
  const next = review && review.due<=today ? review : stages.find(s=>s.lesson==="pending");
  return { next, last, review };
}
