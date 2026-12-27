// Pack the companion's drawings (assets/companion/parts, one letter per pixel) into the file the web app loads.
import { readdir, readFile, writeFile } from "node:fs/promises";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const repo = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const source = join(repo, "assets/companion/parts");
const target = join(repo, "apps/web/public/parts.json");
/** Categories the user dresses, in the order the studio shows them, and whether "nothing" is a choice. */
const CATEGORIES = { hair: true, headwear: true, face: true, top: false, bottom: false, accessory: true };
const WIDTH = 48, HEIGHT = 72;

async function drawing(path) {
  const lines = (await readFile(path, "utf8")).split(/\r?\n/);
  const blank = lines.indexOf("");
  const meta = Object.fromEntries(lines.slice(0, blank).map((line) => line.split(/:\s*/, 2)));
  const rows = lines.slice(blank + 1).filter(Boolean);
  const y = Number(meta.y);
  if (!Number.isInteger(y) || y < 0 || y + rows.length > HEIGHT) throw new Error(`${path}: the drawing does not fit in ${HEIGHT} rows.`);
  const bad = rows.findIndex((row) => row.length !== WIDTH);
  if (bad >= 0) throw new Error(`${path}: row ${bad + 1} is ${rows[bad].length} pixels wide, not ${WIDTH}.`);
  return { ...meta, y, rows };
}

export async function buildCompanion() {
  const names = async (folder) => (await readdir(join(source, folder))).filter((file) => file.endsWith(".txt")).sort().map((file) => file.slice(0, -4));
  const body = {};
  for (const name of await names("body")) body[name] = await drawing(join(source, "body", `${name}.txt`));
  const categories = {};
  for (const [category, optional] of Object.entries(CATEGORIES)) {
    const parts = {};
    for (const id of await names(category)) {
      if (id.endsWith("-back")) continue;
      const { en, tr, color, clip, lift, behind, layer, y, rows } = await drawing(join(source, category, `${id}.txt`));
      parts[id] = {
        name: { en, tr }, y, rows,
        ...(color ? { color } : {}), ...(clip ? { clip: Number(clip) } : {}), ...(lift ? { lift: Number(lift) } : {}), ...(layer ? { layer } : {}),
        ...(behind ? { behind: (({ y, rows }) => ({ y, rows }))(await drawing(join(source, category, `${behind}.txt`))) } : {})
      };
    }
    categories[category] = { optional, parts };
  }
  return `${JSON.stringify({ width: WIDTH, height: HEIGHT, body, categories })}\n`;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  await writeFile(target, await buildCompanion(), "utf8");
  process.stdout.write(`Wrote ${target}\n`);
}
