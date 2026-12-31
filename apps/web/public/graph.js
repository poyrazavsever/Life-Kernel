// The note map without a screen: which books are joined, and where each one floats. No DOM in here.
import { bind, spread } from "./library.js";

/** Books and the links between them. The days of a month are one book, as on the shelf, and a pair counts once. */
export function graph(books, links) {
  const nodes = bind(books).map((item) => ({ key: item.key, item, near: [] })), at = new Map(), edges = [], seen = new Set();
  nodes.forEach(({ key, item }, index) => { at.set(key, index); for (const day of item.days ?? []) at.set(day.path, index); });
  for (const [from, to] of links) {
    const a = at.get(from), b = at.get(to);
    if (a === undefined || b === undefined || a === b) continue;
    const pair = a < b ? `${a} ${b}` : `${b} ${a}`;
    if (seen.has(pair)) continue;
    seen.add(pair);
    edges.push([a, b]);
    nodes[a].near.push(b);
    nodes[b].near.push(a);
  }
  return { nodes, edges, find: (key) => at.get(key) };
}

const REACH = 170, REST = 74, STEPS = 320;

/**
 * Let the books find their places: every book pushes the ones around it away, and a link pulls two together. Only
 * books close by push, so a step stays quick with thousands of them. The same library always gives the same map.
 */
export function float({ nodes, edges }) {
  const size = nodes.length, x = new Float64Array(size), y = new Float64Array(size), vx = new Float64Array(size), vy = new Float64Array(size);
  const areas = [...new Set(nodes.map(({ item }) => item.area))], wide = 34 * Math.sqrt(size);
  nodes.forEach(({ key, item }, index) => {
    const around = 2 * Math.PI * areas.indexOf(item.area) / areas.length, turn = index * 2.39996 + spread(key) / 9973, far = 20 * Math.sqrt(index % 97);
    x[index] = Math.cos(around) * wide * 0.6 + Math.cos(turn) * far;
    y[index] = Math.sin(around) * wide * 0.6 + Math.sin(turn) * far;
  });
  let done = 0;
  const cellOf = (value) => Math.floor(value / REACH);
  function step() {
    const heat = (1 - done / STEPS) ** 1.5, cells = new Map();
    for (let index = 0; index < size; index += 1) {
      const cell = `${cellOf(x[index])},${cellOf(y[index])}`, inside = cells.get(cell);
      if (inside) inside.push(index); else cells.set(cell, [index]);
    }
    for (const [cell, inside] of cells) {
      const [column, row] = cell.split(",").map(Number);
      // Each pair of cells once: this one, and four of its eight neighbours.
      for (const [right, down] of [[0, 0], [1, 0], [-1, 1], [0, 1], [1, 1]]) {
        const others = right || down ? cells.get(`${column + right},${row + down}`) : inside;
        if (!others) continue;
        for (let i = 0; i < inside.length; i += 1) for (let j = others === inside ? i + 1 : 0; j < others.length; j += 1) {
          const a = inside[i], b = others[j];
          let dx = x[a] - x[b], dy = y[a] - y[b], square = dx * dx + dy * dy;
          if (square > REACH * REACH) continue;
          if (square < 1) { dx = 1 + (a % 3); dy = 1 - (b % 3); square = dx * dx + dy * dy; }
          const push = heat * 1500 / Math.max(square, 60);
          const length = Math.sqrt(square), px = dx / length * push, py = dy / length * push;
          vx[a] += px; vy[a] += py; vx[b] -= px; vy[b] -= py;
        }
      }
    }
    for (const [a, b] of edges) {
      const dx = x[b] - x[a], dy = y[b] - y[a], length = Math.hypot(dx, dy) || 1, na = nodes[a].near.length, nb = nodes[b].near.length;
      const pull = heat * 0.5 * (length - REST) / length / Math.min(na, nb), share = nb / (na + nb);
      vx[a] += dx * pull * share; vy[a] += dy * pull * share; vx[b] -= dx * pull * (1 - share); vy[b] -= dy * pull * (1 - share);
    }
    for (let index = 0; index < size; index += 1) {
      vx[index] = (vx[index] - x[index] * 0.012 * heat) * 0.6;
      vy[index] = (vy[index] - y[index] * 0.012 * heat) * 0.6;
      x[index] += vx[index]; y[index] += vy[index];
    }
    done += 1;
  }
  return {
    x, y, settled: () => done >= STEPS,
    /** Work for about `ms`, or until everything is in its place. */
    run(ms = Infinity, now = () => performance.now()) { const until = now() + ms; do { if (done >= STEPS) return; step(); } while (now() < until); }
  };
}
