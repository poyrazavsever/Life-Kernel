// The sound of paper, made on the spot, so there is no recording to load.
let context, on = (() => { try { return localStorage.getItem("sound") !== "off"; } catch { return true; } })();

export const soundOn = () => on;
export function setSound(value) {
  on = value;
  try { localStorage.setItem("sound", value ? "on" : "off"); } catch { /* private mode: the choice lasts until reload */ }
}

/**
 * Paper as samples from -1 to 1. A sheet has no tone: its sound is a soft rush of air, small creases that give way one by
 * one, and a pat where it lands. `rush` is [loudness, seconds until loudest], `creases` how many, `pat` the loudness of the landing.
 */
export function paper(rate, seconds, { rush: [loud, peak], creases, pat }, random = Math.random) {
  const length = Math.ceil(rate * seconds), data = new Float32Array(length), lands = seconds - 0.13;
  const follow = (hertz) => 1 - Math.exp((-2 * Math.PI * hertz) / rate);
  // The rush: noise without its hiss and without its rumble, which opens up and dies away.
  const low = follow(420), body = follow(90);
  let soft = 0, softer = 0, deep = 0, flutter = 0.5, aim = 0.5;
  for (let at = 0; at < length; at += 1) {
    const time = at / rate, noise = random() * 2 - 1, lift = time < peak ? Math.sin((time / peak) * Math.PI / 2) ** 2 : Math.exp(-(time - peak) * 11);
    const open = follow(900 + 1500 * lift);
    soft += (noise - soft) * open; softer += (soft - softer) * open; deep += (softer - deep) * low;
    // The sheet flutters a little, never evenly.
    if (at % Math.ceil(rate / 70) === 0) aim = 0.55 + 0.45 * random();
    flutter += (aim - flutter) * body;
    data[at] = (softer - deep) * lift * flutter * loud;
  }
  for (let crease = 0; crease < creases; crease += 1) {
    const start = Math.floor(rate * (0.02 + (lands - 0.02) * Math.sqrt(random()))), last = Math.floor(rate * (0.002 + 0.005 * random())), strength = loud * 0.3 * random() ** 2, dull = follow(1400 + 1800 * random());
    let tick = 0;
    for (let at = 0; at < last && start + at < length; at += 1) { tick += ((random() * 2 - 1) - tick) * dull; data[start + at] += tick * strength * (1 - at / last); }
  }
  let thud = 0, round = 0;
  for (let at = Math.floor(rate * lands); at < length; at += 1) {
    const time = at / rate - lands;
    thud += ((random() * 2 - 1) - thud) * follow(260); round += (thud - round) * follow(260);
    data[at] += round * pat * Math.min(1, time / 0.004) * Math.exp(-time * 42);
  }
  const fade = Math.floor(rate * 0.02);
  for (let at = 0; at < fade; at += 1) data[length - 1 - at] *= at / fade;
  return data;
}
function sound(seconds, shape) {
  if (!on || !globalThis.AudioContext) return;
  try {
    context ??= new globalThis.AudioContext();
    void context.resume();
    const samples = paper(context.sampleRate, seconds, shape), buffer = context.createBuffer(1, samples.length, context.sampleRate), source = context.createBufferSource();
    buffer.copyToChannel(samples, 0);
    source.buffer = buffer;
    source.connect(context.destination);
    source.start();
  } catch { /* a browser without sound turns pages silently */ }
}
/** A page lifts, brushes past, and lands. No two turns sound the same. */
export const pageTurn = () => sound(0.62, { rush: [0.55 + 0.15 * Math.random(), 0.2 + 0.07 * Math.random()], creases: 14, pat: 1.1 });
/** A book comes off the shelf, or goes back. */
export const bookMoves = () => sound(0.34, { rush: [0.28, 0.09], creases: 3, pat: 2.4 });
