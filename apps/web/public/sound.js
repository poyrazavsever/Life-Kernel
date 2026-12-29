// The sound of paper, made on the spot, so there is no recording to load.
let context, on = (() => { try { return localStorage.getItem("sound") !== "off"; } catch { return true; } })();

export const soundOn = () => on;
export function setSound(value) {
  on = value;
  try { localStorage.setItem("sound", value ? "on" : "off"); } catch { /* private mode: the choice lasts until reload */ }
}

/** One sweep of filtered noise: `from` and `to` are its pitch, `length` its seconds, `loud` its volume. */
function sweep(at, from, to, length, loud) {
  const noise = context.createBuffer(1, Math.ceil(context.sampleRate * length), context.sampleRate), data = noise.getChannelData(0);
  for (let index = 0; index < data.length; index += 1) data[index] = (Math.random() * 2 - 1) * (0.55 + 0.45 * Math.random());
  const source = context.createBufferSource(), filter = context.createBiquadFilter(), volume = context.createGain();
  source.buffer = noise;
  filter.type = "bandpass"; filter.Q.value = 0.8;
  filter.frequency.setValueAtTime(from, at); filter.frequency.exponentialRampToValueAtTime(to, at + length);
  volume.gain.setValueAtTime(0.0001, at); volume.gain.exponentialRampToValueAtTime(loud, at + length * 0.35); volume.gain.exponentialRampToValueAtTime(0.0001, at + length);
  source.connect(filter).connect(volume).connect(context.destination);
  source.start(at);
}
function ready() {
  if (!on || !globalThis.AudioContext) return false;
  try { context ??= new globalThis.AudioContext(); void context.resume(); return true; } catch { return false; }
}
/** A page lifts, brushes past, and lands. */
export function pageTurn() {
  if (!ready()) return;
  const now = context.currentTime + 0.01;
  sweep(now, 1400, 5200, 0.22, 0.16); sweep(now + 0.17, 4200, 1500, 0.2, 0.12); sweep(now + 0.34, 500, 220, 0.08, 0.16);
}
/** A book comes off the shelf, or goes back. */
export function bookMoves() {
  if (!ready()) return;
  const now = context.currentTime + 0.01;
  sweep(now, 900, 1900, 0.13, 0.08); sweep(now + 0.1, 320, 160, 0.1, 0.2);
}
