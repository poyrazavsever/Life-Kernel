// The film's sound, made by code: a light plucked tune, and an effect for what lands, turns, or is clicked on screen.
// Usage: node sound.mjs <file.wav>
import { writeFileSync } from "node:fs";
import { paper } from "../../apps/web/public/sound.js";

const RATE = 48_000, LENGTH = 42, BEAT = 60 / 112;
let seed = 7;
const random = () => { seed = (seed * 16_807) % 2_147_483_647; return seed / 2_147_483_647; };
const left = new Float32Array(RATE * LENGTH), right = new Float32Array(RATE * LENGTH);
function put(sound, at, volume, side = 0) {
  const start = Math.round(at * RATE);
  for (let i = 0; i < sound.length && start + i < left.length; i += 1) { left[start + i] += sound[i] * volume * Math.min(1, 1 - side); right[start + i] += sound[i] * volume * Math.min(1, 1 + side); }
}

/** A plucked string: a burst of noise that goes round a loop and loses its edge each time. */
const strings = new Map();
function pluck(note, seconds = 0.9, bright = 0.5) {
  const key = `${note} ${seconds} ${bright}`;
  if (strings.has(key)) return strings.get(key);
  const hertz = 440 * 2 ** ((note - 69) / 12), period = RATE / hertz - 0.5, size = Math.floor(period), part = period - size, loop = new Float32Array(size + 1), sound = new Float32Array(RATE * seconds);
  let soft = 0;
  for (let i = 0; i <= size; i += 1) { soft += (random() * 2 - 1 - soft) * bright; loop[i] = soft; }
  const fall = 0.001 ** (1 / (seconds * hertz));
  let from = 0, before = 0;
  for (let i = 0; i < sound.length; i += 1) {
    const now = loop[from], next = loop[(from + 1) % loop.length], mean = (now + next) / 2;
    sound[i] = now * Math.min(1, i / 60) * Math.min(1, (sound.length - i) / 2400);
    loop[from] = fall * (mean * (1 - part) + before * part);
    before = mean;
    from = (from + 1) % loop.length;
  }
  let top = 0;
  for (const value of sound) top = Math.max(top, Math.abs(value));
  for (let i = 0; i < sound.length; i += 1) sound[i] /= top;
  strings.set(key, sound);
  return sound;
}

// Four bars that come round: C, A minor, F, G. A bass on one and three, broken chords, and a small tune over every second round.
const CHORDS = [[48, 64, 67, 72], [45, 64, 69, 72], [41, 65, 69, 72], [43, 62, 67, 71]];
const TUNE = [[0, 79], [1, 76], [1.5, 79], [2, 84], [3, 79], [4, 81], [5, 76], [5.5, 72], [6, 76], [8, 77], [9, 81], [9.5, 79], [10, 77], [11, 76], [12, 74], [13, 79], [14, 83], [15, 79]];
const bars = Math.floor((LENGTH - 2) / (4 * BEAT));
for (let bar = 0; bar < bars; bar += 1) {
  const [bass, ...chord] = CHORDS[bar % 4], start = bar * 4 * BEAT, full = bar >= 3;
  put(pluck(bass, 1.1, 0.25), start, 0.34); if (full) put(pluck(bass + 7, 1, 0.25), start + 2 * BEAT, 0.24);
  for (let half = 0; half < 8; half += 1) if (full ? half !== 0 : half % 2) put(pluck(chord[[0, 1, 2, 1, 0, 2, 1, 2][half]], 0.6, 0.4), start + half * BEAT / 2 + (half % 2 ? 0.012 : 0), 0.13 + 0.03 * random(), half % 2 ? 0.35 : -0.35);
  if (bar >= 4 && bar % 8 >= 4 && bar % 4 === 0) for (const [beat, note] of TUNE) if (start + beat * BEAT < bars * 4 * BEAT) put(pluck(note, 0.8, 0.6), start + beat * BEAT, 0.17, 0.12);
}
// The last chord, as the name stands there.
for (const [i, note] of [48, 55, 64, 72, 76].entries()) put(pluck(note, 2.2, 0.4), bars * 4 * BEAT + i * 0.05, 0.22, (i - 2) * 0.12);
for (const side of [left, right]) for (let i = 0; i < RATE * 1.2; i += 1) side[side.length - 1 - i] *= i / (RATE * 1.2);

const thud = (hertz, seconds) => { let soft = 0; return Float32Array.from({ length: RATE * seconds }, (_, i) => { soft += (random() * 2 - 1 - soft) * 0.12; const time = i / RATE; return (Math.sin(2 * Math.PI * hertz * time * (1 - time)) * 0.6 + soft * 1.6) * Math.min(1, i / 40) * Math.exp(-time * 26); }); };
const pop = () => { let phase = 0; return Float32Array.from({ length: RATE * 0.09 }, (_, i) => { const time = i / RATE; phase += (2 * Math.PI * (330 + 2600 * time)) / RATE; return Math.sin(phase) * Math.min(1, i / 60) * Math.exp(-time * 55); }); };
const page = () => paper(RATE, 0.62, { rush: [1.6, 0.22], creases: 14, pat: 1.6 }, random), brush = () => paper(RATE, 0.045, { rush: [0.9, 0.008], creases: 1, pat: 0 }, random);
const CUES = { pop: [0.75, 1.5, 2.25, 14.4, 15.1, 15.8, 16.5, 17.2, 17.9, 22.5, 23.3], book: [4.5, 4.64, 4.78, 4.92, 5.55, 5.7, 5.85, 6, 6.15, 6.3, 13.95, 30.35, 38.1], page: [30.7, 36.9], click: [36.02] };
for (const at of CUES.pop) put(pop(), at + 0.03, 0.16);
CUES.book.forEach((at, i) => put(thud(120 + 9 * (i % 4), 0.2), at + 0.03, 0.42));
for (const at of CUES.page) put(page(), at, 0.8);
for (const at of CUES.click) { put(thud(900, 0.03), at + 0.03, 0.3); put(thud(700, 0.03), at + 0.12, 0.18); }
// A soft brush for every written word.
for (const [from, words] of [[20.45, 8], [24.75, 10]]) for (let word = 0; word < words; word += 1) put(brush(), from + word * 0.14, 0.35 + 0.2 * random());

let top = 0;
for (let i = 0; i < left.length; i += 1) { left[i] = Math.tanh(left[i] * 2.4); right[i] = Math.tanh(right[i] * 2.4); top = Math.max(top, Math.abs(left[i]), Math.abs(right[i])); }
const data = Buffer.alloc(44 + left.length * 4), gain = 0.84 / top;
data.write("RIFF"); data.writeUInt32LE(data.length - 8, 4); data.write("WAVEfmt ", 8); data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(2, 22); data.writeUInt32LE(RATE, 24); data.writeUInt32LE(RATE * 4, 28); data.writeUInt16LE(4, 32); data.writeUInt16LE(16, 34); data.write("data", 36); data.writeUInt32LE(left.length * 4, 40);
for (let i = 0; i < left.length; i += 1) { data.writeInt16LE(Math.round(left[i] * gain * 32_767), 44 + i * 4); data.writeInt16LE(Math.round(right[i] * gain * 32_767), 46 + i * 4); }
writeFileSync(process.argv[2], data);
