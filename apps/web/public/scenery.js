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

// ---- helpers for shaded things ----

/** Cut the empty rows and columns off a drawing, so that it stands exactly on what is under it. */
export function trim(rows) {
  const full = rows.map((row) => row.some(Boolean)), top = full.indexOf(true), bottom = full.lastIndexOf(true);
  const used = rows[0].map((_, x) => rows.some((row) => row[x])), left = used.indexOf(true), right = used.lastIndexOf(true);
  return rows.slice(top, bottom + 1).map((row) => row.slice(left, right + 1));
}
const made = (width, height, draw) => trim(sketch(width, height, draw));
/** A box with rounded corners. */
function round({ box }, color, x, y, wide, high, r) {
  for (let j = 0; j < high; j += 1) {
    const edge = Math.min(j, high - 1 - j), cut = edge >= r ? 0 : Math.round(r - Math.sqrt(r * r - (r - edge - 0.5) ** 2));
    box(color, x + cut, y + j, wide - 2 * cut, 1);
  }
}
/** Something turned on a lathe: half its width at every row, lit from the left. `tones` are main, light, shade, and gleam. */
function turned({ box }, [main, light, shade, gleam], cx, y, halves) {
  halves.forEach((half, j) => {
    const wide = Math.round(half) * 2, x = cx - Math.round(half), lit = Math.max(1, Math.round(wide * 0.22)), dark = Math.max(1, Math.round(wide * 0.3));
    box(main, x, y + j, wide, 1); box(light, x, y + j, lit, 1); box(shade, x + wide - dark, y + j, dark, 1);
    if (gleam && wide > 9 && j > 1 && j < halves.length - 3) box(gleam, x + Math.max(2, Math.round(wide * 0.16)), y + j, 1, 1);
  });
}
const steps = (count, at) => Array.from({ length: count }, (_, i) => at(count > 1 ? i / (count - 1) : 0));
/** A pressed-in panel of a door or a box. */
function panel({ box }, [main, light, shade], x, y, wide, high) {
  box(shade, x, y, wide, high); box(light, x + 1, y + high - 1, wide - 1, 1); box(light, x + wide - 1, y + 1, 1, high - 1);
  box(main, x + 1, y + 1, wide - 2, high - 2); box(light, x + 3, y + 3, wide - 6, 1); box(light, x + 3, y + 3, 1, high - 6); box(shade, x + 3, y + high - 4, wide - 6, 1); box(shade, x + wide - 4, y + 3, 1, high - 6);
}

const WOOD = ["#8F4E30", "#B9714A", "#5E2F1D", "#D39263"], BRASS = ["#D9A441", "#F7DD97", "#9A6A24", "#FFF3CF"], CLAY = ["#BF6038", "#DB8457", "#8E3F22", "#F0A67C"], BLUE = ["#3764B8", "#5C8BDD", "#234282", "#A9C8F5"];
const LEAF = [["#2F8059", "#58B382", "#1C5540"], ["#3A9468", "#6CC493", "#236A4C"], ["#23694B", "#469A70", "#154434"]];

/** Long leaves that bend under their weight, each with a lit upper side: `tips` are [across, up, droop]. */
function leaves({ disc }, cx, base, tips, thick = 1.6) {
  tips.forEach(([dx, dy, droop], index) => {
    const [main, light, shade] = LEAF[index % 3], length = Math.ceil(Math.hypot(dx, dy) * 1.6);
    const at = (t) => [cx + dx * t, base + dy * t * (2 - t) + droop * t * t * t, Math.max(0.6, thick * Math.sin(Math.PI * (0.12 + t * 0.86)) + 0.4)];
    for (const [color, down, part] of [[shade, thick * 0.45, 1], [main, 0, 0.92], [light, -thick * 0.35, 0.3]]) for (let step = 0; step <= length; step += 1) {
      const [x, y, wide] = at(step / length);
      if (color !== light || (step / length > 0.15 && step / length < 0.9)) disc(color, x, y + down, Math.max(0.5, wide * part));
    }
  });
}
function flower({ disc, dot }, [main, light, shade], x, y) {
  for (const [dx, dy] of [[-2, -1], [2, -1], [-1, 2], [2, 2], [0, -2]]) disc(shade, x + dx, y + dy, 1.8);
  for (const [dx, dy] of [[-2, -1], [1, -2], [-1, 1], [2, 1]]) disc(main, x + dx, y + dy, 1.4);
  dot(light, x - 2, y - 2); dot(light, x + 1, y - 2); disc("#FFC73B", x, y, 1); dot("#FFF3CF", x, y - 1);
}

// ---- small things between the books ----

export const ORNAMENTS = [
  function plant() {
    return made(44, 52, (tools) => {
      leaves(tools, 21, 33, [[-17, -8, 14], [17, -8, 13], [-15, -19, 10], [15, -20, 10], [-9, -28, 4], [10, -27, 5], [0, -30, 0], [-6, -14, 3], [7, -13, 3]], 2.3);
      turned(tools, CLAY, 21, 32, [11, 11, 11, 11, 10, ...steps(11, (t) => 9.5 - t * 2.5)]); tools.box(CLAY[2], 12, 36, 18, 1); tools.box("#F4D9B8", 14, 40, 14, 1); tools.box("#F4D9B8", 14, 42, 14, 1);
      turned(tools, CLAY, 21, 48, [10, 10]);
    });
  },
  function globe() {
    return made(40, 52, (tools) => {
      const { box, disc, dot } = tools;
      disc(BRASS[2], 19, 19, 17.2); disc(BRASS[0], 18.6, 18.6, 16.6); disc("#2F6FA8", 19, 19, 14.6); disc("#3F8AC6", 18, 18, 13.2); disc("#6DB1E3", 14, 13, 6); disc("#A5D5F5", 12, 11, 2.2);
      for (const [x, y, wide, high] of [[14, 9, 5, 3], [12, 11, 8, 3], [13, 14, 6, 2], [15, 16, 3, 2], [16, 19, 5, 3], [17, 22, 4, 4], [18, 26, 2, 3], [25, 10, 5, 3], [24, 13, 7, 3], [26, 16, 4, 5], [27, 21, 2, 3]]) { box("#3E8E5B", x, y, wide, high); box("#74BE7F", x, y, wide - 1, 1); }
      dot("#3E8E5B", 9, 22); disc(BRASS[1], 7, 7, 1.6); disc(BRASS[2], 31, 31, 1.8);
      turned(tools, BRASS, 19, 36, [2, 2, 3, 2, 2]); turned(tools, WOOD, 19, 41, [5, 9, 11, 12, 12, 12]);
    });
  },
  function candle() {
    return made(34, 54, (tools) => {
      const { box, disc, dot } = tools;
      disc("#F08A24", 15, 9, 3.4, 6.4); disc("#FFC73B", 15, 10, 2.5, 5); disc("#FFF3CF", 15, 12, 1.3, 2.8); box("#3E2753", 15, 15, 1, 3);
      turned(tools, ["#F0DDB8", "#FFFAEA", "#CDB083", "#FFFFFF"], 15, 17, [4, 5, 5, ...steps(18, () => 5)]);
      box("#FFFAEA", 11, 19, 2, 8); box("#F0DDB8", 17, 19, 2, 5); dot("#CDB083", 13, 21); box("#CDB083", 13, 25, 1, 5);
      turned(tools, BRASS, 15, 38, [7, 7, 5, 4, 4, 5, 13, 13, 12, 10]); disc(BRASS[0], 29, 43, 3.6); disc(null, 29, 43, 1.6); box(BRASS[2], 27, 46, 4, 1);
    });
  },
  function hourglass() {
    return made(36, 52, (tools) => {
      const { box } = tools, glass = [...steps(5, (t) => 8 + t * 2), ...steps(6, () => 10), ...steps(6, (t) => 9.5 - t * 7.5)];
      turned(tools, ["#B8D6EE", "#E6F4FF", "#8FB3D4", "#FFFFFF"], 17, 8, [...glass, ...[...glass].reverse()]);
      steps(9, (t) => Math.max(1, 9 - Math.round(t * 7.6))).forEach((half, j) => { box("#F0B93A", 17 - half, 16 + j, half * 2, 1); box("#FFDD85", 17 - half, 16 + j, 2, 1); });
      box("#F0B93A", 16, 25, 1, 9); steps(8, (t) => 2 + t * 7).forEach((half, j) => { box("#F0B93A", 17 - Math.round(half), 33 + j, Math.round(half) * 2, 1); box("#C98F22", 17 + Math.round(half) - 3, 33 + j, 3, 1); });
      for (const x of [3, 27]) { box(WOOD[0], x, 7, 4, 36); box(WOOD[1], x, 7, 1, 36); box(WOOD[2], x + 3, 7, 1, 36); for (const y of [13, 24, 35]) { box(WOOD[1], x - 1, y, 6, 1); box(WOOD[2], x - 1, y + 1, 6, 1); } }
      turned(tools, WOOD, 17, 2, [13, 15, 15, 15, 14]); turned(tools, WOOD, 17, 43, [14, 15, 15, 15, 15]);
    });
  },
  function pile() {
    return made(56, 50, (tools) => {
      const { box, dot } = tools;
      for (const [name, x, y, wide, high] of [["red", 2, 40, 50, 8], ["cream", 6, 33, 42, 7], ["green", 3, 24, 46, 9], ["blue", 9, 17, 36, 7]]) {
        const [main, light, shade, accent] = COVERS[name];
        box(main, x, y, wide, high); box(light, x, y, wide, 1); box(shade, x, y + high - 1, wide, 1); box(EDGE, x, y + high, wide, 1);
        box("#F4E3C0", x + wide - 8, y + 2, 7, high - 4); box("#CDB083", x + wide - 8, y + 3, 7, 1); box("#CDB083", x + wide - 8, y + high - 3, 7, 1);
        for (const at of [4, 6, wide - 14]) box(accent, x + at, y, 1, high - 1); box(shade, x, y, 1, high); box(accent, x + 11, y + Math.floor(high / 2), 9, 1);
      }
      // A cup of tea, still warm.
      turned(tools, ["#E8E2D6", "#FFFFFF", "#B5AEA3"], 26, 7, [7, 7, 7, 7, 7, 7, 6, 6, 5, 5]); box("#8C4B2A", 21, 7, 10, 1); box("#E8475B", 20, 11, 13, 2); box("#E8E2D6", 33, 9, 4, 1); box("#E8E2D6", 36, 9, 1, 5); box("#B5AEA3", 33, 14, 3, 1);
      for (const [x, y] of [[23, 5], [24, 4], [24, 3], [23, 2], [28, 5], [29, 4], [29, 3]]) dot("#B9A9C4", x, y);
    });
  },
  function vase() {
    return made(42, 56, (tools) => {
      const { box, line } = tools, x = 20;
      for (const [toX, toY] of [[8, 13], [31, 12], [20, 8], [14, 20], [27, 21]]) line("#23694B", x, 32, toX, toY, 1);
      leaves(tools, x, 31, [[-15, -7, 6], [15, -8, 6], [-8, -12, 3], [9, -13, 3]], 1.8);
      const red = ["#E8475B", "#FF93A0", "#A82A40"], cream = ["#F7E6C4", "#FFFFFF", "#D3B482"];
      flower(tools, red, 8, 12); flower(tools, cream, 31, 11); flower(tools, red, 20, 6); flower(tools, cream, 14, 19); flower(tools, red, 27, 20);
      const body = [6, 6, 4, 4, 4, 5, 7, 9, 10, 11, 12, 12, 12, 12, 11, 10, 9, 8, 7, 6, 7, 7];
      turned(tools, BLUE, x, 32, body); box("#F4F9FF", x - 9, 41, 17, 1); box("#F4F9FF", x - 10, 46, 19, 1); for (let at = -8; at < 8; at += 4) { box("#F4F9FF", x + at, 43, 2, 2); }
    });
  }
];

// ---- what stands on the floor or hangs on the wall ----

export const palm = () => made(92, 128, (tools) => {
  const { box } = tools;
  leaves(tools, 45, 90, [[-40, -24, 30], [40, -25, 30], [-37, -48, 26], [37, -50, 27], [-26, -70, 18], [27, -71, 18], [-10, -82, 6], [12, -80, 7], [-32, -8, 14], [32, -9, 14], [-18, -46, 8], [19, -44, 8], [1, -62, 0]], 3.6);
  turned(tools, CLAY, 45, 89, [19, 20, 20, 20, 20, 19, ...steps(26, (t) => 17 - t * 4)]);
  box(CLAY[2], 29, 95, 32, 2); box("#F4D9B8", 30, 102, 30, 1); box("#F4D9B8", 31, 109, 28, 1);
  for (let x = 32; x < 58; x += 6) { box("#F4D9B8", x, 105, 3, 1); box("#F4D9B8", x + 1, 104, 1, 3); }
  turned(tools, CLAY, 45, 121, [17, 18, 17]);
});

export const lamp = () => made(52, 136, (tools) => {
  const { box } = tools, cx = 25;
  turned(tools, BRASS, cx, 1, [2, 3, 2]);
  for (let y = 0; y < 32; y += 1) {
    const half = 12 + Math.round(y * 0.36), glow = y / 32;
    for (let x = -half; x < half; x += 1) {
      const side = (x + half) / (2 * half), fold = Math.floor(side * 12) % 2 === 0;
      box(side < 0.1 ? "#FFE9A8" : side > 0.86 ? "#D99A32" : side > 0.7 ? "#EDB648" : fold ? "#FFDF8C" : glow > 0.45 && side > 0.3 ? "#FFE9A8" : "#F9CC66", cx + x, 4 + y, 1, 1);
    }
  }
  box("#C2503F", cx - 12, 4, 24, 2); box("#E27460", cx - 12, 4, 18, 1); box("#C2503F", cx - 23, 34, 46, 3); box("#E27460", cx - 23, 34, 34, 1); for (let x = -22; x < 22; x += 3) box("#8C2A36", cx + x, 37, 1, 2);
  box("#FFF3CF", cx - 5, 37, 10, 2);
  turned(tools, BRASS, cx, 39, [3, 3, 2, ...steps(78, () => 1.6)]); box(BRASS[1], cx - 2, 42, 1, 78);
  for (const y of [58, 98]) turned(tools, BRASS, cx, y, [2, 3, 3, 2]);
  // The cord to switch it on.
  box("#F4E3C0", cx + 11, 37, 1, 15); box(BRASS[0], cx + 10, 52, 3, 4); box(BRASS[1], cx + 10, 52, 1, 3);
  turned(tools, BRASS, cx, 119, [3, 4, 6, 10, 14]); turned(tools, WOOD, cx, 124, [17, 18, 18, 18, 17]);
});

const LEATHER = ["#3B6E5C", "#5A947E", "#264C40"];
export const door = () => made(92, 134, (tools) => {
  const { box, disc } = tools;
  // The frame, with a cornice on top.
  box(WOOD[0], 6, 8, 80, 124); box(WOOD[1], 6, 8, 2, 124); box(WOOD[2], 11, 12, 2, 120); box(WOOD[2], 84, 8, 2, 124); box(WOOD[1], 80, 12, 1, 120);
  box(WOOD[1], 2, 2, 88, 2); box(WOOD[0], 2, 4, 88, 4); box(WOOD[2], 4, 8, 84, 2); box(EDGE, 13, 13, 66, 119);
  const [main, light, shade] = LEATHER;
  box(main, 14, 14, 64, 116); box(light, 14, 14, 64, 1); box(light, 14, 14, 1, 116); box(shade, 76, 14, 2, 116);
  // An arched window with a view of the sky.
  disc(shade, 45.5, 38, 24.5, 20); box(shade, 21, 38, 50, 20); disc(WOOD[1], 45.5, 38, 22.5, 18); box(WOOD[1], 23, 38, 46, 18); disc("#A9CDF0", 45.5, 38, 19.5, 15.4); box("#A9CDF0", 26, 38, 40, 15);
  disc("#DDEEFF", 38, 33, 9, 7); for (let at = 0; at < 9; at += 1) { box("#DDEEFF", 55 - at, 38 + at, 4, 1); box("#DDEEFF", 62 - at, 40 + at, 2, 1); }
  box("#6FA56F", 26, 50, 40, 3); box("#4E8757", 26, 52, 40, 1); box(WOOD[1], 45, 22, 2, 32); box(WOOD[1], 25, 39, 42, 2); box(WOOD[2], 47, 23, 1, 30); box(WOOD[2], 26, 41, 40, 1); box(WOOD[2], 23, 54, 46, 2);
  // Letter box, panels, handle, and a plate where shoes would scuff.
  turned(tools, BRASS, 46, 62, [9, 9, 9, 9]); box(EDGE, 39, 63, 14, 1);
  panel(tools, LEATHER, 21, 71, 22, 44); panel(tools, LEATHER, 49, 71, 22, 44);
  box(BRASS[2], 72, 74, 5, 16); box(BRASS[0], 72, 74, 4, 15); box(BRASS[1], 72, 74, 1, 15); disc(BRASS[2], 74.5, 79.5, 3.4); disc(BRASS[0], 74, 79, 2.8); disc(BRASS[3], 73, 78, 1); box(EDGE, 74, 85, 1, 2);
  box(BRASS[0], 16, 120, 60, 8); box(BRASS[1], 16, 120, 60, 1); box(BRASS[2], 16, 127, 60, 1); for (const x of [18, 73]) box(BRASS[2], x, 123, 1, 1);
  for (const y of [24, 104]) { box(BRASS[0], 13, y, 3, 8); box(BRASS[1], 13, y, 1, 8); }
  box("#A9A2B4", 4, 130, 84, 3); box("#D6D0DE", 4, 130, 84, 1);
});

export const armchair = () => made(98, 88, (tools) => {
  const { box, disc } = tools, [main, light, shade, gleam, deep] = ["#A3323F", "#C44F58", "#7A2230", "#DE7A7C", "#561623"], put = (...at) => round(tools, ...at);
  // Legs first, then the back, the seat, and the arms in front.
  for (const x of [10, 80]) { box(WOOD[0], x, 74, 7, 7); box(WOOD[0], x + 1, 81, 5, 4); box(WOOD[1], x + 1, 74, 1, 10); box(WOOD[2], x + 5, 74, 1, 10); }
  put(shade, 13, 2, 71, 62, 16); put(main, 14, 3, 67, 60, 15); put(light, 19, 5, 56, 3, 1); box(gleam, 26, 5, 30, 1); box(light, 16, 17, 2, 26);
  // Deep buttons with folds between them.
  for (const [row, y] of [[0, 15], [1, 25], [0, 35]]) for (let x = 27 + row * 7; x < 74; x += 14) {
    disc(shade, x, y, 2.4); disc(deep, x, y, 1.3); box(gleam, x - 1, y - 1, 1, 1);
    for (let at = 3; at < 6; at += 1) for (const side of [-1, 1]) { box(shade, x + side * at, y + at - 1, 1, 1); if (y > 16) box(shade, x + side * at, y - at + 1, 1, 1); }
  }
  put(deep, 18, 46, 61, 10, 3); put(shade, 18, 48, 61, 16, 5); put(light, 19, 48, 59, 13, 5); put(main, 20, 52, 57, 9, 3); box(gleam, 25, 49, 38, 1);
  box(main, 18, 63, 61, 11); box(shade, 18, 63, 61, 2); box(deep, 18, 72, 61, 2); for (let x = 21; x < 78; x += 5) box(BRASS[0], x, 70, 1, 1);
  // A cushion somebody left behind.
  put("#C98F22", 38, 29, 25, 21, 5); put("#F0B93A", 38, 28, 24, 20, 5); box("#FFDD85", 42, 29, 14, 1); for (const at of [33, 38, 43]) { box("#FFF3CF", 41, at, 18, 1); box("#C2503F", 41, at + 1, 18, 1); }
  for (const x of [3, 74]) {
    put(shade, x, 36, 20, 39, 8); put(main, x, 36, 18, 38, 8); disc(light, x + 9.5, 45, 8.6, 8.2); disc(main, x + 10, 45.5, 6.6, 6.2); disc(shade, x + 10, 45.5, 3.6); disc(main, x + 9.5, 45, 2.4); box(gleam, x + 5, 37, 8, 1); box(light, x + 1, 47, 1, 24);
    box(deep, x + 2, 73, 15, 1); for (const y of [56, 60, 64, 68]) { box(BRASS[0], x + 3, y, 1, 1); box(BRASS[0], x + 15, y, 1, 1); }
  }
});
/** A desk with a computer, a lamp, and a cup, for the homework. */
export const desk = () => made(130, 96, (tools) => {
  const { box, disc, line } = tools;
  // The screen with a program on it.
  box("#2B3048", 30, 2, 58, 40); box("#4A5272", 30, 2, 58, 1); box("#4A5272", 30, 2, 1, 40); box("#1B2242", 33, 5, 52, 33);
  [["#FFC73B", 0, 9], ["#8FC4F2", 11, 16], ["#58B382", 4, 14], ["#F7E6C4", 20, 18], ["#8FC4F2", 8, 10], ["#FF93A0", 20, 12], ["#58B382", 8, 24], ["#F7E6C4", 4, 7], ["#FFC73B", 0, 5]].forEach(([color, at, long], index) => box(color, 36 + at, 8 + [0, 0, 4, 4, 8, 8, 12, 16, 20][index], long, 2));
  box("#FFFDF6", 42, 28, 3, 3); box("#3A415E", 53, 42, 12, 7); box("#2B3048", 46, 48, 26, 3); box("#4A5272", 46, 48, 26, 1);
  // A small lamp at the left, and a cup and papers at the right.
  box(BRASS[0], 8, 48, 14, 3); box(BRASS[1], 8, 48, 14, 1); line(BRASS[0], 15, 48, 10, 32, 2); line(BRASS[0], 10, 32, 18, 22, 2); disc("#C2503F", 20, 21, 6, 4.4); disc("#E27460", 19, 20, 4, 2.6); box("#FFE9A8", 16, 25, 9, 1);
  box(BLUE[0], 98, 40, 10, 11); box(BLUE[1], 98, 40, 2, 11); box(BLUE[2], 106, 40, 2, 11); box(BLUE[0], 108, 43, 3, 1); box(BLUE[0], 110, 43, 1, 5); box(BLUE[0], 108, 47, 3, 1); box("#5E2F1D", 99, 40, 8, 1);
  box("#FFFDF6", 76, 48, 18, 1); box("#D3DEF0", 75, 49, 20, 1); box("#FFFDF6", 77, 50, 18, 1);
  // The top, drawers at the right, and a leg at the left.
  box(WOOD[0], 2, 51, 124, 7); box(WOOD[3], 2, 51, 124, 1); box(WOOD[1], 2, 52, 124, 1); box(WOOD[2], 2, 57, 124, 1);
  box(EDGE, 18, 58, 66, 26); box("#3A2230", 18, 58, 66, 3);
  box(WOOD[0], 6, 58, 12, 34); box(WOOD[1], 6, 58, 2, 34); box(WOOD[2], 16, 58, 2, 34);
  box(WOOD[0], 84, 58, 38, 34); box(WOOD[1], 84, 58, 2, 34); box(WOOD[2], 120, 58, 2, 34);
  for (const y of [61, 71, 81]) { panel(tools, WOOD, 88, y, 30, 9); box(BRASS[0], 100, y + 4, 6, 2); box(BRASS[1], 100, y + 4, 6, 1); }
});
/** A round rug, seen almost from the side. */
export const rug = () => made(126, 16, ({ disc, box }) => {
  disc("#6B1E2C", 62, 8.4, 60, 6.4); disc("#9C3040", 62, 7.8, 60, 6.2); disc("#E3CB9C", 62, 7.6, 55, 4.8); disc("#2F5E7E", 62, 7.5, 52, 4); disc("#3F7898", 62, 7.2, 47, 2.8);
  for (let x = 22; x < 106; x += 10) { box("#E3CB9C", x, 7, 3, 1); box("#E3CB9C", x + 1, 6, 1, 3); }
});

/** A picture frame with a bevel and a pale mount around `draw`, which gets the size of what is inside. */
function framed(width, height, [main, light, shade], draw) {
  return made(width + 2, height + 2, (tools) => {
    const { box } = tools;
    box(shade, 1, 1, width, height); box(light, 1, 1, width - 1, height - 1); box(main, 3, 3, width - 4, height - 4); box(shade, 4, 4, width - 6, height - 6); box("#F7EFDC", 5, 5, width - 8, height - 8); box("#CDBE9F", 5, 5, width - 8, 1);
    // The painting is made on its own, so nothing of it runs over the frame.
    const inside = [width - 14, height - 14];
    sketch(...inside, (own) => draw(own, 0, 0, ...inside), null).forEach((row, y) => row.forEach((color, x) => { if (color) tools.dot(color, x + 8, y + 8); }));
  });
}
/** Pictures and a clock for the wall between two bookcases. */
export const PICTURES = [
  () => framed(62, 48, BRASS, ({ box, disc, dot }, x, y, wide, high) => {
    ["#F7B58B", "#F5A27E", "#EE8E78", "#DD7A7C"].forEach((color, at) => box(color, x, y + at * 5, wide, 5)); disc("#FFE9A8", x + 32, y + 13, 5.4); disc("#FFFAEA", x + 31, y + 12, 3);
    for (let at = 0; at < wide; at += 1) { const far = 6 + Math.round(3 * Math.sin(at / 5) + 2 * Math.sin(at / 2.3)), near = 3 + Math.round(3 * Math.sin(at / 7 + 2)); box("#8A5C9E", x + at, y + 21 - far, 1, far); box("#5A3B78", x + at, y + 21 - near, 1, near); }
    box("#6E5AA8", x, y + 21, wide, high - 21); box("#54438A", x, y + 28, wide, high - 28);
    for (const [at, down, long] of [[28, 22, 9], [30, 24, 6], [27, 26, 11], [31, 29, 5], [6, 25, 6], [40, 27, 5]]) box("#FFD9A0", x + at, y + down, long, 1);
    for (const [at, up] of [[9, 7], [11, 6], [13, 7], [18, 4], [20, 3], [22, 4]]) dot("#5A3B78", x + at, y + up);
  }),
  () => framed(48, 60, WOOD, ({ box, disc, dot }, x, y, wide, high) => {
    box("#BFE0F5", x, y, wide, high); box("#DDF0FB", x, y + 14, wide, 12); disc("#FFFFFF", x + 7, y + 8, 5, 2.4); disc("#FFFFFF", x + 11, y + 6, 4, 2.4);
    disc("#8CC48A", x + 26, y + 46, 24, 16); disc("#5FA568", x + 8, y + 49, 22, 14); box("#5FA568", x, y + high - 6, wide, 6);
    box("#6B3F28", x + 16, y + 20, 3, 18); box("#93603F", x + 16, y + 20, 1, 18); box("#6B3F28", x + 13, y + 24, 3, 1); box("#6B3F28", x + 19, y + 22, 3, 1);
    for (const [color, dx, dy, r] of [["#22563F", 17, 17, 10], ["#22563F", 10, 20, 6], ["#22563F", 25, 20, 6], ["#2F7A57", 16, 15, 9], ["#2F7A57", 9, 18, 5], ["#2F7A57", 23, 18, 5], ["#58B382", 13, 11, 4.4], ["#58B382", 21, 14, 3]]) disc(color, x + dx, y + dy, r, r * 0.86);
    for (const [dx, dy] of [[11, 17], [19, 9], [24, 19], [16, 20], [8, 20]]) dot("#E8475B", x + dx, y + dy);
    for (const [dx, dy] of [[5, 41], [10, 43], [26, 42], [30, 44]]) dot("#FFFFFF", x + dx, y + dy);
  }),
  () => made(54, 84, (tools) => {
    const { box, disc, line } = tools, c = 26;
    for (let at = 0; at < 9; at += 1) { box(WOOD[0], c - 6 - at * 2, 2 + at, 12 + at * 4, 1); box(WOOD[1], c - 6 - at * 2, 2 + at, 3, 1); }
    box(WOOD[2], 3, 11, 46, 2); box(WOOD[0], 5, 13, 42, 60); box(WOOD[1], 5, 13, 2, 60); box(WOOD[2], 44, 13, 3, 60);
    disc(WOOD[2], c, 31, 18.4); disc(BRASS[0], c, 31, 17.4); disc(BRASS[1], c - 0.6, 30.4, 16.4); disc("#FFF8E6", c, 31, 14.6); disc("#EBDDBD", c + 1, 32, 14); disc("#FFF8E6", c - 0.5, 30.5, 13.6);
    for (let hour = 0; hour < 12; hour += 1) { const turn = (hour * Math.PI) / 6, long = hour % 3 === 0; box(long ? "#8C2A36" : "#6B4A2E", Math.round(c + Math.sin(turn) * 11.6), Math.round(31 - Math.cos(turn) * 11.6), long ? 2 : 1, long ? 2 : 1); }
    line(EDGE, c, 31, c - 5, 26, 2); line(EDGE, c, 31, c + 6, 23, 1); disc("#C2503F", c + 0.5, 31.5, 1.6);
    // The pendulum behind its glass.
    box(WOOD[2], 13, 52, 26, 19); box("#2B1A2C", 14, 53, 24, 17); box("#4A3350", 15, 53, 3, 17); box(BRASS[0], 28, 53, 1, 9); disc(BRASS[2], 29, 64, 4.4); disc(BRASS[0], 28.6, 63.6, 3.8); disc(BRASS[3], 27, 62, 1.2);
    box(WOOD[1], 3, 73, 46, 2); box(WOOD[0], 5, 75, 42, 3); box(WOOD[2], 9, 78, 34, 2); turned(tools, WOOD, c, 80, [4, 3]);
  })
];

/** The window by the door, with the sky of the hour. `way` is how far the sun or the moon has come, from 0 to 1. */
export const WINDOW = { width: 104, height: 74 };
const SKIES = {
  day: { sky: ["#8FC4F2", "#A6D1F5", "#BFDFF8", "#D8ECFB"], cloud: ["#FFFFFF", "#DCEBF8"], sun: ["#FFC73B", "#FFE9A8"], hills: ["#8FC79A", "#5FA873", "#3E8658", "#2C6A47"] },
  dawn: { sky: ["#B7A6D6", "#DDB1CC", "#F6BFB4", "#FFDDB8"], cloud: ["#FFF0E4", "#F2BDB4"], sun: ["#FFB347", "#FFE9A8"], hills: ["#A794B8", "#6F8E8A", "#42705F", "#2F574B"] },
  dusk: { sky: ["#6A5298", "#A5608F", "#E27E78", "#F9B27A"], cloud: ["#F6A38C", "#B9688C"], sun: ["#E8475B", "#FFB08A"], hills: ["#7D5A8C", "#55537A", "#374A5E", "#26394A"] },
  night: { sky: ["#141A38", "#1B2448", "#243058", "#2E3D69"], cloud: ["#3A4977", "#2E3B66"], sun: ["#F4E3C5", "#FFFDF6"], hills: ["#2B3A63", "#223055", "#1B2747", "#141D38"] }
};
export function windowView(phase, way) {
  const { sky, cloud, sun, hills } = SKIES[phase];
  return sketch(WINDOW.width, WINDOW.height, (tools) => {
    const { box, disc, dot } = tools, left = 14, top = 9, wide = 76, high = 52;
    sky.forEach((color, at) => box(color, left, top + at * 12, wide, 16));
    if (phase === "night") for (const [x, y] of [[6, 5], [15, 14], [23, 4], [34, 9], [44, 3], [52, 13], [61, 6], [70, 11], [10, 22], [30, 20], [66, 21]]) dot("#F7FAFF", left + x, top + y);
    const along = Math.max(0, Math.min(1, way)), x = left + 7 + along * (wide - 16), y = top + 28 - Math.sin(along * Math.PI) * 19;
    disc(sun[0], x, y, 5.6); disc(sun[1], x - 1, y - 1, 3.4); if (phase === "night") { disc(sky[1], x + 3, y - 1, 4.6); }
    for (const [cx, cy, size] of [[left + 18, top + 13, 1], [left + 56, top + 20, 0.8]]) { disc(cloud[1], cx, cy + 1, 9 * size, 2.6 * size); disc(cloud[0], cx, cy, 8 * size, 2 * size); disc(cloud[0], cx - 2, cy - 2, 4 * size, 3 * size); disc(cloud[0], cx + 3, cy - 1, 3 * size, 2 * size); }
    for (let at = 0; at < wide; at += 1) {
      for (const [color, rise] of [[hills[0], 17 + 4 * Math.sin(at / 11 + 1)], [hills[1], 11 + 4 * Math.sin(at / 9 + 4)], [hills[2], 5 + 2 * Math.sin(at / 13)]]) { const up = Math.round(rise); box(color, left + at, top + high - up, 1, up); }
    }
    for (const [at, up, r] of [[10, 13, 4], [16, 10, 3], [62, 13, 4.6], [55, 9, 3]]) { box("#4A2A22", left + at, top + high - up, 1, 6); disc(hills[3], left + at, top + high - up - 2, r); disc(hills[2], left + at - 1, top + high - up - 3, r * 0.6); }
    // The frame: a cross in front of the view, lit from the left.
    for (const [bx, by, bw, bh] of [[left - 4, top - 4, wide + 8, 4], [left - 4, top + high, wide + 8, 4], [left - 4, top - 4, 4, high + 8], [left + wide, top - 4, 4, high + 8], [left + 36, top, 4, high], [left, top + 24, wide, 3]]) box("#F0E2C8", bx, by, bw, bh);
    box("#FFFBF0", left - 4, top - 4, wide + 8, 1); box("#FFFBF0", left - 4, top - 4, 1, high + 8); box("#FFFBF0", left + 36, top, 1, high); box("#B99F78", left, top - 1, wide, 1); box("#B99F78", left - 1, top, 1, high); box("#B99F78", left + 39, top, 1, high); box("#B99F78", left, top + 26, wide, 1); box("#B99F78", left + wide + 3, top - 4, 1, high + 8);
    box(BRASS[0], left + 33, top + 23, 3, 5); box(BRASS[1], left + 33, top + 23, 1, 4);
    // Curtains, drawn back, on a rod.
    for (const side of [0, 1]) for (let row = 0; row < 60; row += 1) {
      const full = Math.round(row < 40 ? 21 - 9 * Math.sin((row / 40) * (Math.PI / 2)) : 12 + (row - 40) * 0.25);
      for (let at = 0; at < full; at += 1) { const px = side ? 101 - at : 2 + at, fold = (at + Math.floor(row / 18)) % 5; box(fold === 0 ? "#8E3448" : fold === 1 ? "#D9697A" : "#B94A5E", px, 6 + row, 1, 1); }
      if (row === 39 || row === 40 || row === 41) box(row === 39 ? BRASS[1] : BRASS[0], side ? 101 - full : 2, 6 + row, full + 1, 1);
    }
    box(WOOD[0], 2, 3, 100, 3); box(WOOD[1], 2, 3, 100, 1); disc(BRASS[0], 2.5, 4, 2.5); disc(BRASS[0], 101, 4, 2.5); for (const at of [6, 11, 16, 21, 82, 87, 92, 97]) box(BRASS[1], at, 3, 1, 4);
    box(WOOD[1], 6, 65, 92, 2); box(WOOD[0], 6, 67, 92, 4); box(WOOD[2], 8, 71, 88, 2);
  });
}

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
