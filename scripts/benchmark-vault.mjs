// Run after npm run build. Only uses synthetic notes in a disposable vault.
import { deepStrictEqual } from "node:assert";
import { readFile, mkdir, mkdtemp, writeFile, rm } from "node:fs/promises";
import { cpus, tmpdir } from "node:os";
import { join } from "node:path";
import { LifeMentor, todaySummary } from "@life-mentor/core";

const config = JSON.parse(await readFile(new URL("../life-mentor.config.example.json", import.meta.url), "utf8"));
const mode = process.argv[2] ?? "indexed";
if (!["baseline","indexed","direct"].includes(mode)) throw new Error("Choose baseline, indexed or direct.");
const rounds = Number(process.env.ROUNDS ?? 30);
const sizes = process.argv.slice(3).map(Number);
const date = "2027-01-06";
const queries = ["backend mülakat", "join sample", "topic-17", "sorgu örneği", "filter boundary", "unknown-key"];
if (!Number.isSafeInteger(rounds) || rounds < 1 || sizes.some(n => !Number.isSafeInteger(n) || n < 4)) throw new Error("Invalid benchmark dimensions.");
const now = () => new Date(date + "T12:00:00Z");
const round = x => Math.round(x * 100) / 100;
function summarize(values) {
  const sorted = [...values].sort((a,b) => a-b);
  const mean = values.reduce((a,b) => a+b, 0) / values.length;
  const percentile = p => sorted[Math.ceil(p * sorted.length)-1];
  return { p50: round(percentile(.5)), p95: round(percentile(.95)), max: round(percentile(1)),
    sd: round(Math.sqrt(values.reduce((s,n) => s + (n-mean)**2, 0) / values.length)), ms: values.map(round) };
}
const memory = () => {
  global.gc?.();
  return { rss: round(process.memoryUsage().rss / 1048576), heap: round(process.memoryUsage().heapUsed / 1048576) };
};
console.log(JSON.stringify({ node:process.version, cpu:cpus()[0]?.model, mode, rounds, queries }));
for (const size of sizes.length ? sizes : [100,1000,10000]) {
  const root = await mkdtemp(join(tmpdir(),"mentor-benchmark-"));
  try {
    const vault = { ...config.vaults[0], path: root, bundle: ["goals/interview.md","profile/example.md","sessions/decision.md"] };
    const make = indexed => new LifeMentor({ ...config, timezone:"UTC", vaults:[vault], stateDir:join(root,".state") }, { now, indexed });
    const write = async (path,type,body) => {
      const file = join(root,path);
      await mkdir(join(file,".."),{recursive:true});
      await writeFile(file,"---\ntype: "+type+"\nstatus: active\nai_access: context\nsource_date: "+date+"\nupdated: "+date+"\n---\n\n"+body+"\n");
    };
    await write("goals/interview.md","goal","# Backend mülakat\n\n## Outcome\nPass the interview");
    await write("profile/example.md","profile","# Profile\n"+"Unrelated background. ".repeat(200));
    await write("sessions/decision.md","session","# Step\nJoin sample [[goals/interview.md]]");
    await write("daily/"+date+".md","daily","# Today\n## Plan for today\nPrepare query");
    for (let i=4;i<size;i+=50) await Promise.all(Array.from({length:Math.min(50,size-i)},(_,j)=>{
      const n=i+j;
      return write("notes/"+Math.floor(n/250)+"/"+n+".md","note",
        "# Topic-"+(n%100)+"\n"+(n%50===0 ? queries[(n/50)%5] : "Reading log")+"\n"+
        "Synthetic study notes for the benchmark. ".repeat(8)+(n%10===0 ? "\n- [ ] Practice "+n+" 📅 "+date : ""));
    }));
    const {id}=vault;
    const ops = { search:(k,i)=>k.search(queries[i%queries.length],id), today:k=>todaySummary(k,id) };
    const kernel = make(mode==="indexed");
    const start = memory();
    const result = { size, start };
    for (const [name,op] of Object.entries(ops)) {
      const cold=[],warm=[];
      const measure = async (k,i,arr) => {
        const t=performance.now();
        await op(k,i);
        arr.push(performance.now()-t);
      };
      for (let i=0;i<(mode==="baseline" ? 1 : rounds);i++) await measure(make(mode==="indexed"),i,cold);
      await op(kernel,0);
      for (let i=0;i<rounds;i++) await measure(kernel,i,warm);
      result[name]={cold:summarize(cold),warm:summarize(warm)};
      console.error(size,name,"cold",result[name].cold.p95,"warm",result[name].warm.p95);
    }
    result.end = memory();
    const bytes = value => Buffer.byteLength(JSON.stringify(value));
    result.contextBytes = bytes(await kernel.contextBundle(id));
    if (mode==="indexed") {
      const direct=make(false);
      for(const query of queries) deepStrictEqual(await kernel.search(query,id),await direct.search(query,id));
      deepStrictEqual(await todaySummary(kernel,id),await todaySummary(direct,id));
      const opts={goalPath:"goals/interview.md"};
      const scoped=await kernel.contextBundle(id,opts);
      deepStrictEqual(scoped,await direct.contextBundle(id,opts));
      result.goalBytes = bytes(scoped);
      result.parity = true;
      deepStrictEqual(scoped.notes.map(n => n.path), ["goals/interview.md","sessions/decision.md"]);
      result.goalChars = scoped.totalChars;
      const broad = [];
      for (let i=0;i<rounds;i++) {
        const t = performance.now();
        await kernel.search("synthetic",id);
        broad.push(performance.now()-t);
      }
      result.broad = summarize(broad);
    }
    console.log(JSON.stringify(result));
  } finally { await rm(root,{recursive:true,force:true}); }
}
