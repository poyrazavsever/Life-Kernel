// Takes the film's pictures from the live demo, so the film shows the product itself: the whole room, an open book, and a
// change that waits for a yes. Usage: node capture.mjs <folder of the built demo> <folder for the pictures>
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { extname, join, normalize } from "node:path";

const [demo, out] = process.argv.slice(2);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".ttf": "font/ttf" };
const browser = [process.env.CHROME, "C:/Program Files/Google/Chrome/Application/chrome.exe", "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", "/usr/bin/google-chrome", "/usr/bin/chromium"].find((path) => path && existsSync(path));
if (!browser) throw new Error("No Chrome or Edge found. Name one with CHROME=/path/to/it.");

const wait = (ms) => new Promise((resolve) => { setTimeout(resolve, ms); });
const server = createServer((request, response) => {
  const path = normalize(decodeURIComponent(new URL(request.url, "http://x").pathname)).replace(/[\\/]$/, "/index.html");
  try { const body = readFileSync(join(demo, path)); response.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream" }).end(body); } catch { response.writeHead(404).end(); }
}).listen(0, "127.0.0.1");
await new Promise((resolve) => { server.once("listening", resolve); });
const address = `http://127.0.0.1:${server.address().port}/room/`, profile = mkdtempSync(join(tmpdir(), "film-"));
const program = spawn(browser, ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"], { stdio: ["ignore", "ignore", "pipe"] });
const port = await new Promise((resolve) => { let said = ""; program.stderr.on("data", (part) => { said += part; const found = /127\.0\.0\.1:(\d+)/.exec(said); if (found) resolve(found[1]); }); });
let page;
while (!page) { page = (await (await fetch(`http://127.0.0.1:${port}/json`)).json()).find(({ type }) => type === "page"); if (!page) await wait(100); }
const socket = new WebSocket(page.webSocketDebuggerUrl), waiting = new Map();
await new Promise((resolve) => { socket.onopen = resolve; });
let last = 0;
socket.onmessage = ({ data }) => { const { id, result } = JSON.parse(data); waiting.get(id)?.(result); waiting.delete(id); };
const send = (method, params = {}) => new Promise((resolve) => { waiting.set(last += 1, resolve); socket.send(JSON.stringify({ id: last, method, params })); });
const run = async (expression) => (await send("Runtime.evaluate", { expression: `(async () => { ${expression} })()`, awaitPromise: true, returnByValue: true })).result?.value;
const size = (width, height, scale) => send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: scale, mobile: false });
const box = (selector) => run(`const { x, y, width, height } = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect(); return { x, y, width, height };`);
const snap = async (name, clip) => writeFileSync(join(out, name), Buffer.from((await send("Page.captureScreenshot", { format: "png", ...(clip ? { clip: { ...clip, scale: 1 } } : {}) })).data, "base64"));
// The page allows no added style elements, only sheets made by script.
const style = (rules) => run(`const sheet = new CSSStyleSheet(); sheet.replaceSync(${JSON.stringify(rules)}); document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];`);
const start = async (lang, step) => {
  await send("Page.navigate", { url: address });
  await wait(700);
  await run(`localStorage.setItem("language", "${lang}"); sessionStorage.setItem("life-mentor-demo", JSON.stringify({ step: ${step}, companion: null, talks: {} }));`);
  await send("Page.navigate", { url: "about:blank" });
  await send("Page.navigate", { url: address });
  await wait(1500);
  await style(".demo-note, .hud, .map, .words, .scene .figure { display: none !important; } * { animation: none !important; } dialog::backdrop { background: none !important; } .shut { display: none !important; }");
};

await send("Page.enable");
await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
const places = {};
for (const lang of ["en", "tr"]) {
  const mine = places[lang] = {};
  await size(1920, 1080, 1);
  await start(lang, 1);
  mine.room = await run("return document.querySelector('.scene').offsetWidth;");
  mine.cases = await run("return [...document.querySelectorAll('.case')].map((one) => ({ x: one.offsetLeft, y: one.offsetTop, width: one.offsetWidth, area: one.dataset.area }));");
  await size(mine.room, 1080, 1);
  await wait(800);
  await snap(`room-${lang}.png`);

  mine.spine = await box(".case a[data-color=yellow]");
  await size(1500, 1000, 2);
  await run("location.hash = document.querySelector('.case a[data-color=yellow]').getAttribute('href');");
  await wait(900);
  await run("location.hash = document.querySelectorAll('dialog.open-book .page a[href*=note]')[1].getAttribute('href');");
  await wait(1200);
  await snap(`book-${lang}.png`, mine.book = await box("dialog.open-book .leaf"));
  await run("location.hash = '#/changes/waiting';");
  await wait(900);
  await run("document.querySelector('.pending .entry').click();");
  await style(".pending .entries > li { padding: 14px 22px 8px; border: 0 !important; background: #FFFDF6; }");
  await wait(500);
  await snap(`change-${lang}.png`, mine.change = await box(".pending .entries > li"));
  mine.accept = await box(".pending .detail .button.primary");
}
await send("Browser.close");
server.close();
writeFileSync(join(out, "places.js"), `window.PLACES = ${JSON.stringify(places)};\n`);
await wait(300);
try { rmSync(profile, { recursive: true, force: true, maxRetries: 5 }); } catch { /* the system clears its temporary folder */ }
process.exit(0);
