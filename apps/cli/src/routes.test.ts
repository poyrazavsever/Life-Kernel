import { describe, expect, it } from "vitest";
import { addLayoutRoutes } from "./routes.js";

const example = Object.fromEntries(["companion", "course", "book", "idea", "finance", "mentorship", "lesson", "outcome"].map((name) => [name, { folder: `${name}s`, type: name, fields: ["status"] }]));

describe("addLayoutRoutes", () => {
  it("adds only what newer layouts introduced and leaves the owner's choices alone", () => {
    const vault = { routes: { reading: { folder: "reading", type: "book" }, goal: { folder: "g", type: "goal", policy: "deny", fields: ["status"] }, project: { folder: "p", type: "work-item" } } as Record<string, unknown> };
    expect(addLayoutRoutes(vault, example)).toEqual({ routes: ["companion", "course", "idea", "finance", "mentorship", "lesson"], fields: ["goal.area"] });
    expect(vault.routes.goal).toEqual({ folder: "g", type: "goal", policy: "deny", fields: ["status", "area"] });
    expect(vault.routes.project).toEqual({ folder: "p", type: "work-item" });
    expect(vault.routes).not.toHaveProperty("outcome");
    expect(addLayoutRoutes(vault, example)).toEqual({ routes: [], fields: [] });

    // A shelf the owner took away after layout 4 does not come back with layout 5.
    const later = { routes: { goal: { folder: "g", type: "goal", fields: ["status"] } } as Record<string, unknown> };
    expect(addLayoutRoutes(later, example, 4)).toEqual({ routes: ["mentorship", "lesson"], fields: [] });
  });
});
