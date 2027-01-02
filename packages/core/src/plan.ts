import { z } from "zod";
import type { LifeMentor, WriteContext, WriteRequest } from "./index.js";
import { readFrontmatter } from "./frontmatter.js";
import { readSection } from "./sections.js";
import { noteTitle } from "./notes.js";

export const PlanSchema = z.strictObject({
  requestId: z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._-]{7,127}$/),
  vaultId: z.string().min(1),
  sourceDate: z.iso.date(),
  kind: z.enum(["goal", "decision", "statement", "observation"]),
  title: z.string().trim().min(1).max(180).regex(/^[^\r\n]+$/).optional(),
  text: z.string().trim().min(1).max(2400),
  goalPath: z.string().min(1).max(500).regex(/^[^\r\n[\]|#]+\.md$/).optional(),
  expectedSha256: z.string().regex(/^[a-f0-9]{64}$/).optional(),
  lang: z.enum(["tr", "en"]).optional()
});

export const PlanApproval = z.strictObject({ approved: z.boolean().optional(), confirmedChange: z.boolean().optional() });

export class ExistingGoal extends Error {
  constructor(readonly path: string, readonly hash: string) {
    super("This goal already exists. Review its current outcome first.");
  }
}

/** Keep the intent separate from the transport. No client-supplied route, Markdown section or writer. */
export async function savePlan(kernel: LifeMentor, input: unknown, context: WriteContext, options: {
  apply?: boolean;
  approval?: z.infer<typeof PlanApproval>;
  write?: (request: WriteRequest) => Promise<unknown>;
} = {}): Promise<unknown> {
  const { requestId, vaultId, sourceDate, kind, title, text, goalPath, expectedSha256, lang } = PlanSchema.parse(input);
  const vault = kernel.config.vaults.find((item) => item.id === vaultId);
  if (!vault) throw new Error(`Unknown vault: ${vaultId}`);
  const route = kind === "statement" || kind === "observation" ? "session" : kind;
  if (vault.routes[route]?.type !== route) throw new Error(`Missing plan route: ${route}`);
  const update = kind === "goal" && !!goalPath;
  if (update !== !!expectedSha256) throw new Error("Only a goal replacement requires expectedSha256.");
  if (update ? title : !title) throw new Error("Supply a title only for a new note.");
  const goal = goalPath ? await kernel.readNote(vaultId, goalPath) : undefined;
  if (goal && (goal.path !== goalPath || readFrontmatter(goal.content)?.type !== "goal")) throw new Error("Use the exact path of a readable goal.");
  const client = (context.client?.name || context.client?.id || "MCP").replace(/[^\p{L}\p{N} ._@-]/gu, " ").trim().slice(0, 120) || "MCP";
  const link = goal && !update ? ` · [[${goal.path}]]` : "";
  // Quote every line so chat headings and checkboxes cannot become sections or open tasks.
  const quote = text.split(/\r\n?|\n/).map(line => `> ${line}`).join("\n");
  const entry = `${quote}\n\n${kind} · ${sourceDate} · ${client} · \`${requestId}\`${link}`;
  const heading = { goal: "Outcome", decision: "Decision", statement: "User statement", observation: "Mentor observation" }[kind];
  const sections = { goal: "\n\n## Why it matters\n\n## How I will know\n\n## Linked projects and areas", decision: "\n\n## Why\n\n## Alternatives considered\n\n## Revisit when", statement: "", observation: "" };
  const request: WriteRequest = {
    vaultId, requestId, route, sourceDate, source: `plan:${kind}`,
    ...(update ? { operation: "update_section", section: "Outcome", targetPath: goalPath, expectedSha256, body: entry }
      : { operation: "create", title, body: `## ${heading}\n\n${entry}${sections[kind]}` })
  };
  if (request.body!.length > 3300) throw new Error("Shorten the entry so it can be previewed in full.");
  try {
    // Never preview an approved retry first. Its old hash is stale by definition.
    if (options.apply && (!update || options.approval?.confirmedChange)) {
      if (options.approval?.approved) request.approved = true;
      return await (options.write ? options.write(request) : kernel.applyWrite(request, context));
    }
    const preview = await kernel.previewWrite(request);
    if (!update || !goal) return preview;
    const name = noteTitle(goal.content, goal.path);
    return { ...preview, previous: readSection(goal.content, "Outcome"), question: lang === "tr"
      ? `“${name}” hedefinin mevcut sonucunu bu yeni sonuçla değiştirelim mi?`
      : `Replace the current outcome of “${name}” with this new outcome?` };
  } catch (error) {
    if (!(error instanceof ExistingGoal) || update || kind !== "goal") throw error;
    const replacement = { goalPath: error.path, expectedSha256: error.hash };
    const proposed = await savePlan(kernel, { ...PlanSchema.parse(input), title: undefined, ...replacement }, context);
    return { ...proposed as object, replacement };
  }
}
