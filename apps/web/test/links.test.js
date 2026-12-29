import { describe, expect, it, vi } from "vitest";

vi.mock("../public/shared.js", () => ({}));
const { connectCommand } = await import("../public/links.js");

describe("the command that connects a computer", () => {
  it("runs the server's own program with the code", () => {
    expect(connectCommand("https://library.example", "ABCDE-FGHJK")).toEqual({ here: false, open: false, line: "curl -fsSL https://library.example/link.mjs | node --input-type=module - connect --server https://library.example --code ABCDE-FGHJK" });
  });
  it("says when the address works only here, and when it is not encrypted", () => {
    expect(connectCommand("http://127.0.0.1:8787", "A")).toMatchObject({ here: true, open: false });
    const open = connectCommand("http://192.168.1.5:8787", "A");
    expect(open).toMatchObject({ here: false, open: true });
    expect(open.line).toMatch(/--allow-http$/);
  });
});
