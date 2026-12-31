// A folder that goes along with a message: its text files, put together as one, so a whole lesson or project can be read at once.
const SKIP_FOLDERS = new Set(["node_modules", "bin", "obj", "dist", "build", "out", "target", "vendor", "packages", "coverage", "venv", "__pycache__"]);
const SKIP_FILES = /(?:^|\/)(?:package-lock\.json|yarn\.lock|pnpm-lock\.yaml|.*\.min\.(?:js|css))$/i;
/** Files that usually hold keys or passwords never go along. */
const SECRET = /(?:^|\/)(?:id_(?:rsa|dsa|ecdsa|ed25519).*|.*\.(?:pem|key|pfx|p12|jks|keystore|env)|(?:secrets?|credentials?)(?:\.[^/]*)?)$/i;
const MOST_FILES = 200, LONGEST = 100_000, ROOM = 380_000;

/** Whether a file of the folder is worth reading: nothing hidden, built, installed, or secret. */
export function wanted(path, size) {
  const parts = path.split("/"), inside = parts.slice(1);
  return size > 0 && size <= LONGEST && !inside.some((part) => part.startsWith(".")) && !inside.slice(0, -1).some((part) => SKIP_FOLDERS.has(part.toLowerCase())) && !SKIP_FILES.test(path) && !SECRET.test(path);
}

const words = (data) => {
  if (data.includes(0)) return null;
  try { return new TextDecoder("utf-8", { fatal: true }).decode(data); } catch { return null; }
};

/**
 * One text of a folder: first the list of files, then each file under its path. `entries` are { path, file }, with the
 * folder's own name first in every path. Returns null when there is nothing to read.
 */
export async function bundle(entries) {
  const name = entries[0]?.path.split("/")[0] || "folder", kept = [];
  let room = ROOM;
  for (const { path, file } of entries.filter(({ path, file }) => wanted(path, file.size)).sort((a, b) => a.path.localeCompare(b.path))) {
    if (kept.length === MOST_FILES) break;
    if (file.size > room) continue;
    const body = words(new Uint8Array(await file.arrayBuffer()));
    if (body === null) continue;
    room -= file.size + 2 * path.length + 20;
    kept.push([path, body]);
  }
  if (!kept.length) return null;
  const left = entries.length - kept.length;
  const text = [`Folder "${name}": ${kept.length} files${left ? `, ${left} left out` : ""}.`, kept.map(([path]) => `- ${path}`).join("\n"), ...kept.map(([path, body]) => `===== ${path} =====\n${body}`)].join("\n\n");
  return { file: new File([text], `${name}.txt`, { type: "text/plain" }), name, count: kept.length, left };
}

/** Everything in a folder that was dropped on the page. */
export async function walk(entry, path = entry.name, found = []) {
  if (found.length >= 5000) return found;
  if (entry.isFile) found.push({ path, file: await new Promise((resolve, reject) => { entry.file(resolve, reject); }) });
  else if (!entry.name.startsWith(".") && !SKIP_FOLDERS.has(entry.name.toLowerCase())) {
    const reader = entry.createReader();
    for (;;) {
      const some = await new Promise((resolve, reject) => { reader.readEntries(resolve, reject); });
      if (!some.length) break;
      for (const child of some) await walk(child, `${path}/${child.name}`, found);
    }
  }
  return found;
}
