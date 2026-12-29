// Everything that stands in the library: books, bookcases, plants, and lamps, as rows of colours for `paint`. No DOM in here.
import { sketch } from "./pixels.js";

const EDGE = "#1B1426";
const GOLD = "#E9BE5E", DARK = "#33200F";
/** Leather by book colour: cover, lit side, shaded side, ornament, and the colour of the title. */
export const COVERS = {
  red: ["#8C2A36", "#B0424A", "#651C2A", GOLD, "#FFF1D6"], blue: ["#26496F", "#3B6790", "#193350", GOLD, "#FFF1D6"], green: ["#2C5A48", "#437A62", "#1D4034", GOLD, "#FFF1D6"],
  yellow: ["#D9A03A", "#EDC063", "#AD7722", "#7A3B1E", DARK], orange: ["#A04A26", "#C4673A", "#77341A", GOLD, "#FFF1D6"], purple: ["#583A72", "#765593", "#3E2753", GOLD, "#FFF1D6"],
  pink: ["#9C405C", "#BF6079", "#742B43", "#F6D9A0", "#FFF1D6"], brown: ["#65412C", "#87603F", "#48301F", GOLD, "#FFF1D6"], cream: ["#E3CB9C", "#F4E3C0", "#BA9C6A", "#8C2A36", DARK],
  grey: ["#4A5468", "#66728A", "#343C4D", "#D5DCEB", "#FFFFFF"], ink: ["#2D3260", "#474D85", "#1E2144", GOLD, "#FFF1D6"]
};
/** The part of a spine at its top and bottom that belongs to the ornament, in pixels of the drawing. */
export const ZONE = 9;
export const PATTERNS = 6;

/** What is tooled into the leather between two lines: one drawing for each pattern, `width` across. */
const TOOLED = [
  ({ box }, accent, width, y) => { box(accent, 1, y + 1, width - 2, 1); box(accent, 1, y + 3, width - 2, 2); },
  ({ box, dot }, accent, width, y) => { box(accent, 1, y, width - 2, 1); box(accent, 1, y + 6, width - 2, 1); const c = Math.floor(width / 2) - 1; for (const [dx, dy] of [[0, 2], [-1, 3], [0, 3], [1, 3], [0, 4]]) dot(accent, c + dx, y + dy); },
  ({ box, dot }, accent, width, y) => { box(accent, 1, y, width - 2, 1); box(accent, 1, y + 6, width - 2, 1); for (let x = 3; x < width - 3; x += 3) dot(accent, x, y + 3); },
  ({ box }, accent, width, y, [, light, shade]) => { for (const at of [0, 4]) { box(light, 1, y + at, width - 2, 1); box(shade, 1, y + at + 1, width - 2, 1); } box(accent, 1, y + 3, width - 2, 1); },
  ({ box, dot }, accent, width, y) => { box(accent, 1, y, width - 2, 1); for (let x = 2; x < width - 2; x += 1) dot(accent, x, y + 2 + [0, 1, 2, 1][x % 4]); box(accent, 1, y + 6, width - 2, 1); },
  ({ box, dot }, accent, width, y) => { const c = Math.floor(width / 2) - 1; box(accent, c, y + 1, 1, 5); box(accent, c - 2, y + 3, 5, 1); for (const x of [3, width - 5]) { dot(accent, x, y + 1); dot(accent, x, y + 5); } }
];

/** The back of one book. Volumes have raised ribs, and wide books a frame around the title. */
export function spine({ width, height, color, pattern, volume = false }) {
  const cover = COVERS[color] ?? COVERS.brown, [main, light, shade, accent] = cover;
  return sketch(width, height, (tools) => {
    const { box, dot } = tools;
    box(EDGE, 0, 1, width, height - 1); box(EDGE, 1, 0, width - 2, 1);
    box(main, 1, 1, width - 2, height - 1);
    const kind = volume ? 3 : pattern % PATTERNS;
    if (width >= 27) { box(accent, 3, ZONE + 3, 1, height - 2 * ZONE - 6); box(accent, width - 6, ZONE + 3, 1, height - 2 * ZONE - 6); }
    box(light, 1, 1, 1, height - 1); box(light, 2, 1, width - 4, 1);
    box(shade, width - 3, 1, 2, height - 1); box(shade, 1, height - 1, width - 2, 1);
    TOOLED[kind](tools, accent, width, 2, cover);
    TOOLED[kind](tools, accent, width, height - ZONE, cover);
    // Worn corners.
    dot(light, 1, height - 2); dot(shade, width - 2, 1);
  }, null);
}

/** The books that are not written yet: dim shapes at the back of a shelf, `width` wide in all. */
export function shadows(width, height, seed) {
  const tones = ["#3D2A42", "#372539", "#443049"];
  let next = seed + 1;
  const random = (most) => { next = (next * 73 + 41) % 9973; return next % most; };
  return sketch(width, height, ({ box }) => {
    for (let x = 0; x < width;) {
      const wide = Math.min(width - x, 8 + random(9)), top = 4 + random(16), tone = tones[random(3)];
      box(tone, x, top, wide - 1, height - top); box("#4F3954", x, top, wide - 1, 1); box("#2C1C2F", x + 1, top + 5, wide - 3, 1); box("#2C1C2F", x + 1, height - 6, wide - 3, 1);
      x += wide;
    }
  }, null);
}

// ---- small things between the books ----

const LEAF = ["#2E7D5B", "#3F9A6E", "#1F5C45"];
function leaves({ disc }, cx, base, tips, thick = 1.6) {
  tips.forEach(([dx, dy, droop], index) => {
    const length = Math.ceil(Math.hypot(dx, dy) * 1.4);
    for (let step = 0; step <= length; step += 1) { const t = step / length; disc(LEAF[index % 3], cx + dx * t, base + dy * t * (2 - t) + droop * t * t * t, Math.max(0.6, thick * Math.sin(Math.PI * (0.15 + t * 0.85)) + 0.3)); }
  });
}
export const ORNAMENTS = [
  function plant() { return sketch(26, 38, (tools) => { leaves(tools, 13, 24, [[-9, -12, 6], [9, -11, 6], [-5, -20, 2], [6, -19, 3], [0, -21, 0], [-10, -4, 5], [10, -4, 5]]); tools.box("#C9683F", 7, 25, 12, 3); tools.box("#A94F2C", 8, 28, 10, 9); tools.box("#C9683F", 8, 28, 3, 9); }); },
  function globe() { return sketch(26, 34, ({ box, disc, dot }) => { disc("#4D8FC4", 13, 13, 9.6); disc("#74B2DE", 10, 10, 4); box("#5BA36F", 8, 7, 6, 4); box("#5BA36F", 12, 11, 4, 6); box("#5BA36F", 17, 9, 4, 3); dot("#5BA36F", 7, 15); box("#B9794A", 12, 23, 3, 5); box("#96582F", 7, 28, 13, 3); box("#B9794A", 9, 27, 9, 2); }); },
  function candle() { return sketch(18, 36, ({ box, disc, dot }) => { disc("#FFC73B", 9, 6, 2.6, 4); disc("#FFF3CF", 9, 7, 1.2, 2); box("#F4E3C5", 6, 12, 6, 15); box("#D6BD94", 10, 12, 2, 15); dot("#FFFDF6", 6, 14); box("#E9BE5E", 3, 27, 12, 3); box("#B98A2E", 5, 30, 8, 3); }); },
  function hourglass() { return sketch(22, 36, ({ box, disc }) => { box("#B9794A", 3, 3, 16, 3); box("#B9794A", 3, 31, 16, 3); disc("#CFE3FB", 11, 12, 5.4, 6); disc("#CFE3FB", 11, 25, 5.4, 6); box("#FFC73B", 8, 11, 7, 4); box("#FFC73B", 11, 15, 1, 10); disc("#FFC73B", 11, 28, 4.6, 2.6); box("#96582F", 4, 6, 2, 25); box("#96582F", 17, 6, 2, 25); }); },
  function pile() { return sketch(34, 28, ({ box }) => { [["#8C2A36", 2, 21, 30], ["#E3CB9C", 4, 15, 26], ["#2C5A48", 3, 9, 27], ["#26496F", 7, 3, 21]].forEach(([color, x, y, wide]) => { box(color, x, y, wide, 5); box("#F4E3C0", x + wide - 6, y + 1, 5, 3); box("#E9BE5E", x + 3, y, 1, 5); box("#E9BE5E", x + 5, y, 1, 5); }); }); },
  function vase() { return sketch(22, 38, (tools) => { leaves(tools, 11, 20, [[-6, -12, 2], [6, -13, 2], [0, -16, 0]], 1); for (const [x, y] of [[5, 7], [17, 6], [11, 4]]) { tools.disc("#E8475B", x, y, 2.4); tools.dot("#FFC73B", x, y); } tools.disc("#3D6FD8", 11, 28, 6.4, 7); tools.box("#3D6FD8", 8, 19, 6, 5); tools.box("#CFE3FB", 5, 27, 12, 1); tools.box("#CFE3FB", 6, 30, 10, 1); }); }
];

// ---- what stands on the floor or hangs on the wall ----

export const palm = () => sketch(56, 84, (tools) => {
  leaves(tools, 28, 60, [[-24, -18, 18], [24, -18, 18], [-22, -34, 16], [22, -35, 16], [-14, -48, 10], [14, -49, 10], [-4, -54, 3], [6, -53, 4], [-25, -4, 10], [25, -5, 10]], 2.6);
  tools.box("#C9683F", 17, 60, 22, 4); tools.box("#A94F2C", 19, 64, 18, 17); tools.box("#C9683F", 19, 64, 5, 17); tools.box("#823A1F", 33, 64, 4, 17);
});
export const lamp = () => sketch(34, 92, ({ box, disc }) => {
  for (let y = 0; y < 18; y += 1) box(y > 14 ? "#E0A21F" : "#FFD978", 9 - Math.floor(y / 3), 3 + y, 16 + 2 * Math.floor(y / 3), 1);
  box("#FFF3CF", 11, 5, 4, 13); box("#5A3B2A", 16, 21, 2, 62); box("#87603F", 16, 21, 1, 62); disc("#5A3B2A", 17, 86, 10, 3); box("#87603F", 9, 84, 16, 1);
});
export const door = () => sketch(54, 88, ({ box, disc }) => {
  box("#4A2A22", 2, 6, 50, 82); disc("#4A2A22", 27, 14, 24, 12); box("#8A4B2E", 6, 14, 42, 74); disc("#8A4B2E", 27, 17, 20, 10);
  for (const x of [16, 27, 38]) box("#6B3823", x, 9, 1, 79);
  for (const y of [26, 68]) { box("#2D3260", 6, y, 42, 4); for (const x of [10, 26, 42]) box("#66728A", x, y + 1, 2, 2); }
  disc("#E9BE5E", 41, 50, 2.6); box("#E9BE5E", 23, 34, 9, 12); box("#8C2A36", 25, 36, 5, 8);
});
export const armchair = () => sketch(56, 50, ({ box, disc }) => {
  disc("#8C2A36", 28, 14, 18, 12); box("#8C2A36", 10, 14, 36, 22); box("#B0424A", 13, 6, 26, 3); box("#651C2A", 14, 22, 28, 2);
  box("#B0424A", 13, 26, 30, 8); disc("#B0424A", 8, 24, 6, 6); disc("#B0424A", 48, 24, 6, 6); box("#8C2A36", 3, 26, 11, 16); box("#8C2A36", 42, 26, 11, 16); box("#651C2A", 14, 34, 28, 8);
  box("#4A2A22", 6, 43, 4, 5); box("#4A2A22", 46, 43, 4, 5); for (const x of [20, 28, 36]) box("#651C2A", x, 13, 2, 2);
});
/** Pictures for the wall between two bookcases. */
export const PICTURES = [
  () => sketch(34, 28, ({ box, disc }) => { box("#E9BE5E", 1, 1, 32, 26); box("#F2A07E", 4, 4, 26, 20); disc("#FFE08A", 22, 11, 3.6); box("#7A55B0", 4, 17, 26, 7); disc("#583A72", 11, 18, 7, 5); box("#3E2753", 4, 21, 26, 3); }),
  () => sketch(26, 34, ({ box, disc }) => { box("#B9794A", 1, 1, 24, 32); box("#CFE3FB", 4, 4, 18, 26); box("#2E9E83", 4, 22, 18, 8); box("#96582F", 12, 14, 2, 10); disc("#2C5A48", 13, 13, 6, 5); }),
  () => sketch(30, 30, ({ box, disc, line }) => { disc("#B9794A", 14.5, 14.5, 13); disc("#FFF3CF", 14.5, 14.5, 10); line(EDGE, 14, 14, 14, 7, 1); line(EDGE, 14, 14, 19, 17, 1); for (const [x, y] of [[14, 5], [14, 23], [5, 14], [23, 14]]) box("#8C2A36", x, y, 1, 1); })
];

// ---- repeated surfaces ----

const grain = (seed) => { let next = seed; return () => { next = (next * 73 + 41) % 9973; return next; }; };
/** Wood seen along a post: `width` across, a lit edge on the left. */
export const post = (width) => sketch(width, 48, ({ box }) => {
  const random = grain(7);
  box("#7C4229", 0, 0, width, 48); box("#A35F3A", 1, 0, 2, 48); box("#54291F", width - 2, 0, 2, 48); box(EDGE, 0, 0, 1, 48); box(EDGE, width - 1, 0, 1, 48);
  for (let at = 0; at < 9; at += 1) box("#66341F", 3 + (random() % Math.max(1, width - 6)), random() % 40, 1, 4 + (random() % 5));
}, null);
/** The board books stand on, seen from the front. */
export const board = () => sketch(64, 7, ({ box }) => {
  const random = grain(3);
  box("#8F4E30", 0, 0, 64, 7); box("#B9714A", 0, 0, 64, 1); box("#54291F", 0, 5, 64, 1); box(EDGE, 0, 6, 64, 1);
  for (let at = 0; at < 9; at += 1) box("#73391F", random() % 56, 2 + (random() % 3), 4 + (random() % 6), 1);
}, null);
export const planks = () => sketch(96, 48, ({ box }) => {
  const random = grain(11);
  for (let row = 0; row < 4; row += 1) {
    box(["#A4623C", "#9A5936", "#AB6A42", "#955433"][row], 0, row * 12, 96, 12); box("#C07C50", 0, row * 12, 96, 1); box("#6E3A23", 0, row * 12 + 11, 96, 1);
    const seam = (row * 37 + 13) % 90; box("#6E3A23", seam, row * 12, 1, 12); box("#C07C50", seam + 1, row * 12 + 1, 1, 10);
    for (let at = 0; at < 4; at += 1) box("#874B2D", random() % 86, row * 12 + 3 + (random() % 6), 5 + (random() % 8), 1);
  }
}, null);
/** Wallpaper: a small motif in every other place. Only the motif is drawn; the wall's colour follows the light. */
export const paper = () => sketch(24, 24, ({ dot }) => {
  for (const [cx, cy] of [[6, 6], [18, 18]]) for (const [dx, dy] of [[0, -2], [0, 2], [-2, 0], [2, 0], [0, 0]]) dot("#FFFFFF", cx + dx, cy + dy);
}, null);
