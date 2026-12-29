import { expect, it, vi } from "vitest";
import { STRINGS } from "../public/strings.js";

vi.mock("../public/shared.js", () => ({}));
const { nameOf } = await import("../public/backup.js");

it("names a repository the way its owner does", () => {
  expect(nameOf("git@github.com:me/notes.git")).toBe("me/notes");
  expect(nameOf("/mnt/disk/notes")).toBe("/mnt/disk/notes");
});
it("explains every way a backup can stop, in both languages", () => {
  for (const lang of ["en", "tr"]) expect(Object.keys(STRINGS[lang].backup.problems).sort()).toEqual(["busy", "denied", "failed", "offline", "public", "too_large", "unrelated"]);
});
