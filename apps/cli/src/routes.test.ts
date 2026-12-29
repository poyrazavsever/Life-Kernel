import { describe, expect, it } from "vitest";
import { addLayoutRoutes } from "./routes.js";

const example = Object.fromEntries(["companion", "course", "book", "idea", "finance", "outcome"].map((name) => [name, { folder: `${name}s`, type: name, fields: ["status"] }]));

describe("addLayoutRoutes", () => {
  it("adds only what layout 4 introduced and leaves the owner's choices alone", () => {
    const vault = { routes: { reading: { folder: "reading", type: "book" }, goal: { folder: "g", type: "goal", policy: "deny", fields: ["status"] }, project: { folder: "p", type: "work-item" } } as Record<string, unknown> };
    expect(addLayoutRoutes(vault, example)).toEqual({ routes: ["companion", "course", "idea", "finance"], fields: ["goal.area"] });
    expect(vault.routes.goal).toEqual({ folder: "g", type: "goal", policy: "deny", fields: ["status", "area"] });
    expect(vault.routes.project).toEqual({ folder: "p", type: "work-item" });
    expect(vault.routes).not.toHaveProperty("outcome");
    expect(addLayoutRoutes(vault, example)).toEqual({ routes: [], fields: [] });
  });
});
