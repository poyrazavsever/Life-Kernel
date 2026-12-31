// Small interface drawings in the companion's own pixels: icons and the speech cloud. Rows of colours, for `paint`.

const INK = "#1D2440", WHITE = "#FFFFFF", SHADE = "#CFE3FB";
const LETTERS = { k: INK, W: WHITE, y: "#FFC73B", Y: "#E0A21F", R: "#E8475B", D: "#B02A45" };
const drawing = (rows) => rows.map((row) => [...row].map((letter) => LETTERS[letter] ?? null));

/**
 * Draw with simple shapes on an empty grid. With `outline`, every coloured shape gets the dark edge of the companion's
 * own drawings, so a drawing should leave one pixel free around itself.
 */
export function sketch(width, height, draw, outline = INK) {
  const rows = Array.from({ length: height }, () => new Array(width).fill(null));
  const dot = (color, x, y) => { const row = rows[Math.round(y)], at = Math.round(x); if (row && at >= 0 && at < width) row[at] = color; };
  const box = (color, x, y, wide, high) => { for (let j = 0; j < high; j += 1) for (let i = 0; i < wide; i += 1) dot(color, x + i, y + j); };
  const disc = (color, cx, cy, wide, high = wide) => {
    for (let y = Math.ceil(cy - high); y <= cy + high; y += 1) for (let x = Math.ceil(cx - wide); x <= cx + wide; x += 1) if (((x - cx) / wide) ** 2 + ((y - cy) / high) ** 2 <= 1) dot(color, x, y);
  };
  const line = (color, x, y, toX, toY, thick = 1) => {
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(toX - x), Math.abs(toY - y))));
    for (let step = 0; step <= steps; step += 1) box(color, Math.round(x + ((toX - x) * step) / steps), Math.round(y + ((toY - y) * step) / steps), thick, thick);
  };
  draw({ dot, box, disc, line });
  if (!outline) return rows;
  return rows.map((row, y) => row.map((color, x) => color ?? ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => rows[y + dy]?.[x + dx]) ? outline : null)));
}

export const ICONS = {
  search: sketch(16, 16, ({ disc, line }) => { line("#B9794A", 10, 10, 13, 13, 2); disc("#F4E3C5", 6, 6, 5); disc("#8FC4F2", 6, 6, 3.4); disc(WHITE, 5, 5, 1.2); }),
  /** A written scroll: what changed. */
  changes: sketch(16, 16, ({ box }) => { box("#F4E3C5", 3, 2, 10, 12); box("#D6BD94", 3, 12, 10, 2); box("#2E9E83", 5, 4, 6, 1); box("#2E9E83", 5, 6, 4, 1); box("#E8475B", 5, 8, 6, 1); box("#E8475B", 5, 10, 3, 1); }),
  /** A door: the mentorship rooms. */
  rooms: sketch(16, 16, ({ box }) => { box("#B9794A", 3, 1, 10, 14); box("#96582F", 5, 3, 6, 4); box("#96582F", 5, 9, 6, 4); box("#FFC73B", 10, 7, 2, 2); }),
  /** Two cards, one over the other: questions to learn with. */
  cards: sketch(16, 16, ({ box }) => { box("#FFC73B", 5, 1, 9, 11); box(INK, 2, 3, 11, 12); box(WHITE, 3, 4, 9, 10); box("#E8475B", 6, 6, 3, 1); box("#E8475B", 8, 7, 1, 2); box("#E8475B", 7, 9, 1, 1); box("#E8475B", 7, 11, 1, 1); }),
  /** A sheet with ticks: an exam. */
  exam: sketch(16, 16, ({ box, line }) => { box(WHITE, 2, 1, 12, 14); for (const y of [4, 8, 12]) box("#8C95AB", 8, y, 4, 1); for (const y of [3, 7, 11]) { line("#2E9E83", 4, y + 1, 5, y + 2, 1); line("#2E9E83", 5, y + 2, 6, y, 1); } }),
  "room-software": sketch(16, 16, ({ box, line }) => { box("#525B8C", 1, 2, 14, 10); box("#1D2440", 2, 3, 12, 8); box("#8C95AB", 5, 13, 6, 1); line("#FFC73B", 4, 5, 6, 7, 1); line("#FFC73B", 6, 7, 4, 9, 1); box("#CFE3FB", 8, 9, 4, 1); }),
  "room-study": sketch(16, 16, ({ box }) => { box("#3D6FD8", 1, 3, 14, 11); box(WHITE, 2, 3, 5, 9); box(WHITE, 8, 3, 6, 9); box(INK, 7, 3, 1, 10); for (const y of [5, 7, 9]) { box("#8C95AB", 3, y, 3, 1); box("#8C95AB", 9, y, 4, 1); } }),
  "room-economy": sketch(16, 16, ({ box, line }) => { box("#2E9E83", 2, 9, 3, 5); box("#FFC73B", 6, 6, 3, 8); box("#E8475B", 10, 3, 3, 11); line("#3D6FD8", 2, 6, 8, 2, 1); }),
  "room-life": sketch(16, 16, ({ box, disc }) => { disc("#2E9E83", 5, 5, 3.6); disc("#2E9E83", 10, 5, 3.6); disc("#207562", 7.5, 3.5, 3); box("#2E9E83", 7, 6, 2, 5); box("#B9794A", 4, 11, 8, 4); }),
  "room-blank": sketch(16, 16, ({ box, line }) => { box("#F4E3C5", 2, 1, 12, 14); line("#E8475B", 5, 11, 11, 4, 2); box("#FFC73B", 4, 11, 2, 2); }),
  /** Two joined rings: other computers. */
  links: sketch(16, 16, ({ box }) => { box("#3D6FD8", 1, 5, 8, 6); box("#FFC73B", 7, 5, 8, 6); box(INK, 3, 7, 4, 2); box(INK, 9, 7, 4, 2); box("#3D6FD8", 7, 9, 2, 2); }),
  /** Three joined points: the note map. */
  map: sketch(16, 16, ({ box, line }) => { line("#8C95AB", 4, 5, 11, 4, 1); line("#8C95AB", 4, 5, 8, 12, 1); line("#8C95AB", 11, 4, 8, 12, 1); box("#E8475B", 2, 3, 5, 5); box("#FFC73B", 10, 1, 5, 5); box("#2E9E83", 6, 10, 5, 5); }),
  minus: sketch(14, 14, ({ box }) => { box(INK, 2, 6, 10, 2); }, null),
  /** Four corners: everything at once. */
  whole: sketch(14, 14, ({ box }) => { for (const [x, y] of [[1, 1], [9, 1], [1, 11], [9, 11]]) box(INK, x, y, 4, 2); for (const [x, y] of [[1, 1], [11, 1], [1, 9], [11, 9]]) box(INK, x, y, 2, 4); }, null),
  settings: sketch(16, 16, ({ box, disc }) => { box("#8C95AB", 6, 1, 4, 14); box("#8C95AB", 1, 6, 14, 4); box("#8C95AB", 3, 3, 10, 10); disc("#C9D1E0", 7.5, 7.5, 4.2); disc(INK, 7.5, 7.5, 1.9); }),
  talk: sketch(16, 16, ({ box }) => { box(WHITE, 1, 2, 14, 9); box(WHITE, 4, 11, 3, 2); box(INK, 4, 6, 2, 2); box(INK, 7, 6, 2, 2); box(INK, 10, 6, 2, 2); }),
  mic: sketch(16, 16, ({ box }) => { box("#E8475B", 6, 1, 4, 8); box("#FF9AA0", 6, 2, 1, 4); box("#8C95AB", 3, 6, 1, 4); box("#8C95AB", 12, 6, 1, 4); box("#8C95AB", 4, 10, 8, 1); box("#8C95AB", 7, 11, 2, 2); box("#8C95AB", 5, 13, 6, 1); }),
  /** A plus: something to go along. */
  attach: sketch(14, 14, ({ box }) => { box(INK, 6, 2, 2, 10); box(INK, 2, 6, 10, 2); }, null),
  /** The globe: searching the web. */
  web: sketch(16, 16, ({ disc, box }) => { disc("#8FC4F2", 7.5, 7.5, 6.2); box("#2E9E83", 3, 4, 5, 3); box("#2E9E83", 4, 7, 3, 2); box("#2E9E83", 9, 7, 4, 4); box("#2E9E83", 10, 3, 2, 2); }),
  /** A written page: a file that was sent. */
  file: sketch(16, 16, ({ box }) => { box(WHITE, 3, 1, 10, 14); box(SHADE, 10, 1, 3, 3); box("#3D6FD8", 5, 6, 6, 1); box("#3D6FD8", 5, 8, 6, 1); box("#3D6FD8", 5, 10, 4, 1); }),
  folder: sketch(16, 14, ({ box }) => { box("#E0A21F", 1, 2, 6, 3); box("#FFC73B", 1, 4, 14, 8); box("#E0A21F", 1, 10, 14, 2); }),
  /** A closed book: a note from the shelves. */
  book: sketch(16, 16, ({ box }) => { box("#2E9E83", 3, 1, 10, 13); box("#207562", 3, 1, 2, 13); box(WHITE, 5, 11, 8, 2); box("#FFC73B", 7, 4, 4, 2); }),
  /** A slash on a key: commands. */
  slash: sketch(16, 16, ({ box, line }) => { box(WHITE, 1, 1, 14, 13); box(SHADE, 1, 12, 14, 2); line(INK, 9, 3, 6, 10, 1); line(INK, 10, 3, 7, 10, 1); }),
  /** A pen over paper: something new. */
  pen: sketch(16, 16, ({ box, line }) => { box(WHITE, 2, 3, 10, 12); box(SHADE, 4, 11, 6, 1); line("#E8475B", 6, 9, 12, 3, 2); box("#FFC73B", 5, 10, 2, 2); }),
  /** Books on a board: back to the library. */
  shelf: sketch(16, 16, ({ box }) => { box("#E8475B", 2, 3, 3, 9); box("#3D6FD8", 5, 5, 3, 7); box("#FFC73B", 8, 2, 3, 10); box("#2E9E83", 11, 4, 3, 8); box("#B9794A", 1, 12, 14, 2); }),
  /** A page with a column at the left. */
  side: sketch(16, 14, ({ box }) => { box(WHITE, 1, 1, 14, 12); box("#FFC73B", 1, 1, 4, 12); box(INK, 5, 1, 1, 12); }),
  sun: sketch(16, 16, ({ disc, box }) => { disc("#FFC73B", 7.5, 7.5, 4); for (const [x, y] of [[7, 1], [7, 13], [1, 7], [13, 7]]) box("#F08A4B", x, y, 2, 2); }),
  moon: sketch(16, 16, ({ disc, box }) => { disc("#CFE3FB", 7, 7.5, 6); disc(null, 10.5, 5.5, 5); box("#FFC73B", 11, 4, 2, 2); }),
  week: sketch(16, 16, ({ box }) => { box(WHITE, 2, 3, 12, 11); box("#E8475B", 2, 3, 12, 3); box("#8C95AB", 4, 1, 2, 3); box("#8C95AB", 10, 1, 2, 3); box("#3D6FD8", 4, 8, 8, 3); }),
  month: sketch(16, 16, ({ box }) => { box(WHITE, 2, 3, 12, 11); box("#3D6FD8", 2, 3, 12, 3); box("#8C95AB", 4, 1, 2, 3); box("#8C95AB", 10, 1, 2, 3); for (const y of [8, 11]) for (const x of [4, 7, 10]) box("#8C95AB", x, y, 2, 1); }),
  flag: sketch(16, 16, ({ box }) => { box("#B9794A", 3, 1, 2, 14); box("#2E9E83", 5, 2, 8, 6); box("#207562", 5, 7, 8, 1); }),
  /** A hand that waves: getting to know each other. */
  wave: sketch(16, 16, ({ box }) => { box("#FFC79A", 4, 6, 8, 8); for (const [x, y] of [[4, 2], [6, 1], [8, 1], [10, 3]]) box("#FFC79A", x, y, 1, 6); box("#FFC79A", 1, 8, 3, 2); box("#E8A874", 5, 12, 6, 2); }),
  /** Two sheets: copy. */
  copy: sketch(16, 16, ({ box }) => { box(SHADE, 5, 1, 9, 10); box(INK, 2, 4, 10, 11); box(WHITE, 3, 5, 8, 9); }),
  check: sketch(14, 12, ({ line }) => { line("#2E9E83", 2, 5, 5, 8, 2); line("#2E9E83", 5, 8, 11, 2, 2); }),
  down: sketch(8, 4, ({ box }) => { box(INK, 0, 0, 8, 1); box(INK, 1, 1, 6, 1); box(INK, 2, 2, 4, 1); box(INK, 3, 3, 2, 1); }, null),
  menu: sketch(16, 12, ({ box }) => { box(INK, 1, 1, 14, 2); box(INK, 1, 5, 14, 2); box(INK, 1, 9, 14, 2); }, null),
  send: sketch(14, 14, ({ box }) => { box(WHITE, 6, 1, 2, 12); box(WHITE, 4, 3, 6, 2); box(WHITE, 2, 5, 3, 2); box(WHITE, 9, 5, 3, 2); }),
  stop: sketch(14, 14, ({ box }) => { box(WHITE, 3, 3, 8, 8); }),
  close: sketch(12, 12, ({ line }) => { line(INK, 1, 1, 9, 9, 2); line(INK, 9, 1, 1, 9, 2); }, null),
  left: sketch(12, 12, ({ line }) => { line(INK, 7, 1, 2, 5, 2); line(INK, 2, 5, 7, 9, 2); }, null),
  right: sketch(12, 12, ({ line }) => { line(INK, 3, 1, 8, 5, 2); line(INK, 8, 5, 3, 9, 2); }, null),
  /** A wrapped present: what is inside is a surprise. */
  surprise: drawing([
    "...kkk....kkk...",
    "..kyyyk..kyyyk..",
    "..kykyykkyykyk..",
    "...kyyyyyyyyk...",
    ".kkkkkkkkkkkkkk.",
    ".kRRRRRyyRRRRRk.",
    ".kRRRRRyyRRRRRk.",
    ".kkkkkkkkkkkkkk.",
    "..kRRRRyyRRRRk..",
    "..kRRRRyyRRRRk..",
    "..kRRRRyyRRRRk..",
    "..kRRRRyyRRRRk..",
    "..kDDDDYYDDDDk..",
    "..kkkkkkkkkkkk.."
  ]),
  /** An arrow that turns back to the start. */
  back: drawing([
    ".....k..........",
    "....kk..........",
    "...kkk..........",
    "..kkkkkkkkkk....",
    ".kkkkkkkkkkkkk..",
    "..kkkkkkkkkkkk..",
    "...kkk.....kkkk.",
    "....kk......kkk.",
    ".....k......kkk.",
    "...........kkkk.",
    "....kkkkkkkkkk..",
    "....kkkkkkkkk..."
  ]),
  alert: drawing([
    "..kkkkkkkk..",
    ".kRRRRRRRRk.",
    "kRRRRWWRRRRk",
    "kRRRRWWRRRRk",
    "kRRRRWWRRRRk",
    "kRRRRWWRRRRk",
    "kRRRRWWRRRRk",
    "kRRRRRRRRRRk",
    "kRRRRWWRRRRk",
    "kRRRRWWRRRRk",
    ".kDDDDDDDDk.",
    "..kkkkkkkk.."
  ])
};

/** How far the tail of a cloud reaches past its body, in pixels of the drawing. */
export const TAIL = 6;
/** How high above the bottom of the cloud a tail to the left starts: level with the mouth of the companion beside it. */
const MOUTH = 21;
/** Where the middle of the puffs lies, how far apart they are, and how far each one swells outward. */
const EDGE = 7, APART = 15, PUFFS = [6, 4.4, 5.6, 4.8];

/**
 * A speech cloud whose body is `width` x `height`: puffs along the edge, an outline, and a stepped tail that
 * points `down` or `left` to whoever is talking; `at` is where a tail down starts. The grid is larger than the body by the tail on that side.
 */
export function cloud(width, height, tail = "down", at = Math.floor(width / 2)) {
  const left = tail === "left" ? TAIL : 0, columns = width + left, rows = height + (tail === "down" ? TAIL : 0);
  const filled = Array.from({ length: rows }, () => new Array(columns).fill(false));
  const fill = (x, y) => { if (y >= 0 && y < rows && x >= 0 && x < columns) filled[y][x] = true; };

  for (let y = EDGE - 3; y < height - EDGE + 3; y += 1) for (let x = EDGE - 3; x < width - EDGE + 3; x += 1) {
    // The corners are left to the puffs, which round them off.
    if ((x < EDGE || x >= width - EDGE) && (y < EDGE || y >= height - EDGE)) continue;
    fill(x + left, y);
  }
  const spots = (length) => {
    const span = length - 1 - EDGE * 2, count = Math.max(1, Math.round(span / APART));
    return Array.from({ length: count + 1 }, (_, index) => EDGE + (span * index) / count);
  };
  const puff = (cx, cy, wide, high) => {
    for (let y = Math.floor(cy - high); y <= cy + high; y += 1) for (let x = Math.floor(cx - wide); x <= cx + wide; x += 1) {
      if (((x - cx) / wide) ** 2 + ((y - cy) / high) ** 2 <= 1) fill(x + left, y);
    }
  };
  // Round corners, and between them wide flat puffs that overlap their neighbours.
  const right = width - 1 - EDGE, bottom = height - 1 - EDGE, long = APART * 0.6;
  for (const x of [EDGE, right]) for (const y of [EDGE, bottom]) puff(x, y, EDGE - 1, EDGE - 1);
  spots(width).slice(1, -1).forEach((x, index) => { puff(x, EDGE, long, PUFFS[index % PUFFS.length]); puff(x, bottom, long, PUFFS[(index + 1) % PUFFS.length]); });
  spots(height).slice(1, -1).forEach((y, index) => { puff(EDGE, y, PUFFS[index % PUFFS.length], long); puff(right, y, PUFFS[(index + 2) % PUFFS.length], long); });
  // The tail gets one step narrower with every pixel and ends one pixel short of the grid, where its outline goes.
  const reach = TAIL + 3;
  for (let step = 0; step < reach; step += 1) for (let across = 0; across < Math.ceil((reach - step) * 0.8); across += 1) {
    if (tail === "down") fill(at - 3 + across, height - 4 + step);
    else fill(left + 3 - step, Math.max(EDGE, height - MOUTH) + across);
  }

  return filled.map((row, y) => row.map((inside, x) => {
    if (inside) return y < height && filled[y + 1]?.[x] === false ? SHADE : WHITE;
    return [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => filled[y + dy]?.[x + dx]) ? INK : null;
  }));
}
