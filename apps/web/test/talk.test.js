import { describe, expect, it } from "vitest";
import { doing, events } from "../public/library.js";

describe("the answer stream", () => {
  it("reads events that arrive in pieces and skips heartbeats", () => {
    const first = events('data: {"type":"text","text":"a"}\n\n:\n\ndata: {"ty');
    expect(first.events).toEqual([{ type: "text", text: "a" }]);
    expect(events(`${first.rest}pe":"end"}\n\n`)).toEqual({ rest: "", events: [{ type: "end" }] });
  });
  it("says what the companion is doing", () => {
    expect(["", "vault_search", "note_read", "write_preview", "skill_get"].map(doing)).toEqual(["thinking", "searching", "reading", "writing", "reading"]);
  });
});
