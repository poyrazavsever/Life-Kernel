// Draws the companion: layers of one-letter-per-pixel parts on a 48 x 72 grid. No DOM in here except `paint`.

/** Letters with one fixed colour. Skin, hair, and each part's own colour are looked up from the choices. */
const FIXED = {
  k: "#1D2440", W: "#FFFFFF", G: "#C9D3E6", c: "#CFE3FB", y: "#FFC73B", Y: "#E0A21F", b: "#3D6FD8", B: "#2B52A8", R: "#E8475B", D: "#B02A45",
  t: "#2E9E83", T: "#207562", w: "#B9794A", v: "#96582F", o: "#F08A4B", O: "#CB6A30", p: "#FF9AA0", M: "#B02A45"
};
export const SKINS = {
  fair: ["#FFDDC2", "#FFA9AD", "#DFA07C"], light: ["#FFC79E", "#FF9AA0", "#D98A5F"], tan: ["#EBA878", "#F0836F", "#B8733F"],
  brown: ["#C68254", "#DC6F5C", "#8F5530"], deep: ["#9A6242", "#BF5E4E", "#6B3F28"]
};
export const HAIR_COLORS = {
  ink: ["#343A5E", "#525B8C"], brown: ["#7A4A2E", "#9C6640"], chestnut: ["#A65A32", "#C97B4A"], blonde: ["#F2C35B", "#FFDF8E"],
  ginger: ["#DE6B35", "#F2935C"], silver: ["#B4BED2", "#DDE4F0"], pink: ["#F088A0", "#FFB3C1"], blue: ["#4C86E0", "#86B2F5"], green: ["#3FA57F", "#79CDA8"], purple: ["#7D5BB8", "#A588D8"]
};
export const COLORS = {
  red: ["#E8475B", "#B02A45"], orange: ["#F08A4B", "#CB6A30"], yellow: ["#FFC73B", "#E0A21F"], green: ["#2E9E83", "#207562"], blue: ["#3D6FD8", "#2B52A8"],
  purple: ["#7A55B0", "#573A86"], pink: ["#FF9AA0", "#E06F7C"], brown: ["#B9794A", "#96582F"], cream: ["#F4E3C5", "#D6BD94"], grey: ["#8C95AB", "#697189"], ink: ["#343A5E", "#1D2440"]
};
export const CATEGORIES = ["hair", "headwear", "face", "top", "bottom", "accessory"];
/** Categories whose part takes a colour of its own; hair has its own set. */
export const COLORED = ["headwear", "top", "bottom", "accessory"];

export const DEFAULT_LOOK = {
  skin: "light", hair: "tousled", hair_color: "ink", headwear: "none", headwear_color: "red", face: "none",
  top: "hoodie", top_color: "red", bottom: "trousers", bottom_color: "ink", accessory: "scarf", accessory_color: "yellow"
};

/** A complete look from saved values: anything missing or unknown falls back to the default companion. */
export function normalizeLook(catalog, saved = {}) {
  const look = { ...DEFAULT_LOOK };
  for (const key of Object.keys(look)) {
    const value = saved[key];
    if (typeof value !== "string") continue;
    const allowed = key === "skin" ? Object.keys(SKINS) : key === "hair_color" ? Object.keys(HAIR_COLORS) : key.endsWith("_color") ? Object.keys(COLORS)
      : [...Object.keys(catalog.categories[key].parts), ...(catalog.categories[key].optional ? ["none"] : [])];
    if (allowed.includes(value)) look[key] = value;
  }
  return look;
}

/** What the companion can put on in a mentorship room, over its own look. A part that is not named stays as it is; `own` changes nothing. */
export const OUTFITS = {
  own: {},
  hoodie: { top: "hoodie", top_color: "ink", headwear: "headphones", headwear_color: "red", accessory: "none" },
  shirt: { top: "shirt-tie", top_color: "red", bottom: "trousers", bottom_color: "ink", headwear: "none", accessory: "none" },
  scholar: { top: "cardigan", top_color: "brown", face: "round-glasses", headwear: "none", accessory: "satchel", accessory_color: "brown" },
  cozy: { top: "sweater", top_color: "cream", headwear: "none", accessory: "scarf", accessory_color: "red" },
  explorer: { top: "puffer-vest", top_color: "orange", headwear: "cap", headwear_color: "green", accessory: "backpack", accessory_color: "green" }
};
/** A look with an outfit put over it. */
export const dressed = (look, outfit) => ({ ...look, ...(OUTFITS[outfit] ?? {}) });

/** Frames per movement. `head` moves the head down, `look` the face to [right, down], `wave` lifts the right arm at that slope; arms and legs are shortened from the elbow and knee; `ms` is how long a frame stays. */
export const ANIMATIONS = {
  idle: [{ ms: 700 }, { ms: 700, head: 1 }, { ms: 700 }, { ms: 700, head: 1 }, { ms: 140, face: "face-blink" }, { ms: 500 }, { ms: 700, head: 1 }],
  walk: [{ ms: 150, legLeft: 2, armRight: 1 }, { ms: 110, head: 1 }, { ms: 150, legRight: 2, armLeft: 1 }, { ms: 110, head: 1 }],
  think: [{ ms: 900, look: [1, -1] }, { ms: 700, look: [1, -1], head: 1 }, { ms: 140, face: "face-blink", look: [1, -1] }, { ms: 800, look: [-1, -1] }, { ms: 700, look: [-1, -1], head: 1 }],
  wave: [{ ms: 170, wave: 0.3 }, { ms: 170, wave: 0.75, face: "face-talk-small" }],
  read: [{ ms: 900, face: "face-down", held: "book" }, { ms: 900, face: "face-down", held: "book", head: 1 }, { ms: 220, face: "face-down", held: "book-turn", head: 1 }, { ms: 900, face: "face-down", held: "book" }, { ms: 140, face: "face-blink", held: "book" }],
  talk: [{ ms: 130, face: "face-talk-small" }, { ms: 150, face: "face-talk-wide", armRight: 1 }, { ms: 110 }, { ms: 140, face: "face-talk-small", head: 1 }, { ms: 160, face: "face-talk-wide", head: 1, armLeft: 1 }, { ms: 240 }]
};

const SHOULDER = 46, ELBOW = 48, HAND_END = 59, ARM_WIDTH = 15, KNEE = 61;

function grid(catalog, sprite, color) {
  const rows = Array.from({ length: catalog.height }, () => new Array(catalog.width).fill(null));
  sprite?.rows.forEach((row, y) => [...row].forEach((letter, x) => { if (letter !== ".") rows[sprite.y + y][x] = color(letter); }));
  return rows;
}

/** Pull the rows below `cut` up by `count` in some columns, so a limb gets shorter without coming off the body. */
function shorten(rows, left, right, cut, end, count) {
  if (!count) return;
  for (let y = cut; y < end; y += 1) for (let x = left; x < right; x += 1) rows[y][x] = y + count < end ? rows[y + count][x] : null;
}

/** Lift the right arm from the shoulder: it is turned upside down, and leans out by `slope`. Returns the arm and takes it off its layer. */
function lift(rows, slope) {
  const left = rows[0].length - ARM_WIDTH, arm = rows.map((row) => new Array(row.length).fill(null));
  for (let y = SHOULDER; y < HAND_END; y += 1) for (let x = left - 1; x < rows[0].length; x += 1) {
    const color = rows[y][x], up = y - SHOULDER, across = x + 1 + Math.round(up * slope);
    if (color && across < rows[0].length) arm[SHOULDER - up][across] = color;
    if (x >= left) rows[y][x] = null;
  }
  return arm;
}

/** Put hair under a hat: nothing shows above the brim, and hair wider than the brim comes out from under it at a slope. */
function tuck(head, hair, hat, brim) {
  const before = hair.map((row) => [...row]);
  const left = Math.min(...hat.map((row) => row.findIndex(Boolean)).filter((x) => x >= 0));
  const right = Math.max(...hat.map((row) => row.findLastIndex(Boolean)));
  hair.forEach((row, y) => {
    if (y < brim) { head[y].fill(null); row.fill(null); return; }
    const spare = (y - brim) * 2 - 2;
    for (let x = 0; x < row.length; x += 1) if (x < left - spare || x > right + spare) row[x] = null;
  });
  // A cut edge gets the outline back.
  const cut = (x, y) => Boolean(before[y]?.[x]) && !hair[y][x];
  const edges = [];
  hair.forEach((row, y) => row.forEach((color, x) => { if (color && (cut(x - 1, y) || cut(x + 1, y) || cut(x, y - 1))) edges.push([x, y]); }));
  for (const [x, y] of edges) hair[y][x] = FIXED.k;
}

/** One frame as rows of colours; null is transparent. */
export function compose(catalog, wanted, frame = {}) {
  const look = normalizeLook(catalog, wanted);
  const { width, height, body, categories } = catalog;
  const part = (category) => categories[category].parts[look[category]];
  const [skin, blush, freckle] = SKINS[look.skin], [hair, shine] = HAIR_COLORS[look.hair_color];
  const colors = (category) => {
    const [main, shade] = COLORS[look[`${category}_color`]] ?? [];
    return (letter) => ({ s: skin, h: hair, H: shine, f: freckle, r: main, d: shade })[letter] ?? FIXED[letter];
  };
  const own = (letter) => letter === "p" ? blush : letter === "d" ? FIXED.M : colors("none")(letter);
  const draw = (sprite, color) => grid(catalog, sprite, color);

  const torso = draw(body.body, own), bottom = draw(part("bottom"), colors("bottom")), top = draw(part("top"), colors("top"));
  const knee = part("bottom").lift ?? KNEE;
  for (const layer of [torso, top]) {
    shorten(layer, 0, ARM_WIDTH, ELBOW, HAND_END, frame.armLeft);
    shorten(layer, width - ARM_WIDTH, width, ELBOW, HAND_END, frame.armRight);
  }
  for (const layer of [torso, bottom]) {
    shorten(layer, 0, width / 2, knee, height, frame.legLeft);
    shorten(layer, width / 2, width, knee, height, frame.legRight);
  }

  const arms = frame.wave === undefined ? [] : [torso, top].map((layer) => [lift(layer, frame.wave), 0]);
  const headwear = part("headwear"), accessory = part("accessory");
  const head = draw(body.head, own), hairLayer = draw(part("hair"), own), hat = draw(headwear, colors("headwear"));
  if (headwear?.clip) tuck(head, hairLayer, hat, headwear.clip);
  const down = frame.head ?? 0, [glance, below] = frame.look ?? [0, 0];
  const layers = [
    [draw(accessory?.behind, colors("accessory")), 0], [torso, 0], [bottom, 0], [top, 0],
    ...(accessory?.layer === "front" ? [] : [[draw(accessory, colors("accessory")), 0]]),
    [head, down], [draw(body[frame.face ?? "face"], own), down + below, glance], [draw(part("face"), own), down], [hairLayer, down], [hat, down],
    ...(accessory?.layer === "front" ? [[draw(accessory, colors("accessory")), 0]] : []),
    [draw(body[frame.held], own), 0], ...arms
  ];
  const result = Array.from({ length: height }, () => new Array(width).fill(null));
  for (const [layer, offset, aside = 0] of layers) {
    for (let y = Math.max(0, -offset); y < height - Math.max(0, offset); y += 1) for (let x = 0; x < width; x += 1) if (layer[y][x]) result[y + offset][x + aside] = layer[y][x];
  }
  // A leaning arm opens its outline between two rows; ink closes it again.
  const open = [];
  for (const [arm] of arms) arm.forEach((row, y) => row.forEach((color, x) => {
    if (color && color !== FIXED.k) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (x + dx < width && !result[y + dy][x + dx]) open.push([x + dx, y + dy]);
  }));
  for (const [x, y] of open) result[y][x] = FIXED.k;
  return result;
}

/** Paint a frame on a canvas at one canvas pixel per drawn pixel; CSS scales it up. */
export function paint(canvas, rows, { x = 0, y = 0, width = rows[0].length, height = rows.length } = {}) {
  if (canvas.width !== width || canvas.height !== height) { canvas.width = width; canvas.height = height; }
  const context = canvas.getContext("2d");
  context.clearRect(0, 0, width, height);
  for (let row = 0; row < height; row += 1) for (let column = 0; column < width; column += 1) {
    const color = rows[row + y]?.[column + x];
    if (color) { context.fillStyle = color; context.fillRect(column, row, 1, 1); }
  }
}
