import { describe, expect, it } from "vitest";
import { bundle, wanted } from "../public/folder.js";
import { asked, matches } from "../public/library.js";

describe("what a message can call up", () => {
  it("knows a command at the start and a note after an @, and nothing else", () => {
    expect(asked("/pl", 3)).toEqual({ list: "commands", typed: "pl", from: 0 });
    expect(asked("/plan now", 9)).toBeNull();
    expect(asked("and/or", 6)).toBeNull();
    expect(asked("Look at @Goa", 12)).toEqual({ list: "notes", typed: "Goa", from: 8 });
    expect(asked("me@home.example", 7)).toBeNull();
    expect(asked("Look at @Goals please", 4)).toBeNull();
  });
  it("finds Turkish names without their accents", () => {
    expect(matches("Yakın plan", "yakin")).toBe(true);
    expect(matches("İş ve kariyer", "is")).toBe(true);
    expect(matches("Portfolyo sitesi", "site")).toBe(true);
    expect(matches("Portfolyo sitesi", "ol")).toBe(false);
  });
});

describe("a folder that goes along", () => {
  const entry = (path, body) => ({ path, file: new File([body], path.split("/").at(-1)) });
  it("leaves out what is hidden, built, installed, or secret", () => {
    for (const path of ["a/.env", "a/.git/config", "a/node_modules/x/index.js", "a/bin/Debug/x.txt", "a/obj/x.json", "a/package-lock.json", "a/server.key", "a/id_rsa", "a/secrets.json", "a/prod.env"]) expect(wanted(path, 10), path).toBe(false);
    for (const path of ["a/Program.cs", "a/src/bin.ts", "bin/Program.cs", "a/README.md"]) expect(wanted(path, 10), path).toBe(true);
    expect(wanted("a/big.txt", 5_000_000)).toBe(false);
  });
  it("puts the text files together under their paths", async () => {
    const made = await bundle([entry("lesson/b.cs", "class B {}"), entry("lesson/a.cs", "class A {}"), entry("lesson/logo.png", new Uint8Array([1, 0, 2])), entry("lesson/.env", "KEY=1")]);
    expect(made).toMatchObject({ name: "lesson", count: 2, left: 2 });
    const text = await made.file.text();
    expect(text).toMatch(/2 files, 2 left out[\s\S]*- lesson\/a\.cs\n- lesson\/b\.cs[\s\S]*===== lesson\/a\.cs =====\nclass A/);
    expect(text).not.toContain("KEY=1");
    expect(await bundle([entry("x/.env", "KEY=1")])).toBeNull();
  });
});
