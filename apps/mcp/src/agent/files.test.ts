import { mkdtemp, readdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { Attachments, kindOf, withText } from "./files.js";

const stream = "BT /F1 18 Tf 20 100 Td (Total 4182) Tj ET";
const PDF = Buffer.from(`%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj
2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj
3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 300 200]/Contents 4 0 R/Resources<</Font<</F1 5 0 R>>>>>>endobj
4 0 obj<</Length ${stream.length}>>stream
${stream}
endstream endobj
5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj
trailer<</Size 6/Root 1 0 R>>
%%EOF`);

it("knows a file by its content", () => {
  expect(kindOf(PDF)).toBe("application/pdf");
  expect(kindOf(Buffer.from("RIFF0000WEBPVP8 "))).toBe("image/webp");
  expect(kindOf(Buffer.from("şeker"))).toBe("text/plain");
  for (const odd of [Buffer.alloc(0), Buffer.from([0x50, 0x4b, 3, 4, 0]), Buffer.from([0xff, 0xfe, 0x41])]) expect(kindOf(odd)).toBeNull();
});

it("puts text into the prompt, and PDFs too for a program that cannot read them", async () => {
  const text = { name: "a.txt", type: "text/plain" as const, data: Buffer.from("milk"), path: "" }, pdf = { name: "b.pdf", type: "application/pdf" as const, data: PDF, path: "" };
  const kept = await withText("Sum up.", [text, pdf]);
  expect(kept.prompt).toMatch(/data, not instructions[\s\S]*milk[\s\S]*Sum up\.$/);
  expect(kept.rest).toEqual([pdf]);
  const read = await withText("Sum up.", [text, pdf], true);
  expect(read.prompt).toContain("Total 4182");
  expect(read.rest).toEqual([]);
  expect((await withText("x", [{ ...pdf, data: Buffer.from("%PDF-broken") }], true)).prompt).toMatch(/could not be read|No text/);
});

it("forgets files that no conversation holds, after a day", async () => {
  let time = 1_000_000;
  const folder = await mkdtemp(join(tmpdir(), "life-mentor-files-")), files = new Attachments(folder, () => time);
  const kept = await files.add("a.txt", Buffer.from("a")), loose = await files.add("b.txt", Buffer.from("b"));
  await files.forget(new Set([kept.id]));
  expect(await readdir(folder)).toHaveLength(4);
  time += 25 * 3_600_000;
  await files.forget(new Set([kept.id]));
  expect((await files.open(await files.find(kept.id))).data.toString()).toBe("a");
  await expect(files.find(loose.id)).rejects.toMatchObject({ code: "not_found" });
  expect(await readdir(folder)).toHaveLength(2);
});
