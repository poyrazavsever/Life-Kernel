import { mkdir, mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { findAgentToken, LifeMentor, listAgentTokens, loadConfig, loadEnvBeside } from "./index.js";
import { createHash } from "node:crypto";
import { aliasEnv, currentScopes, defaultConfigPath, vaultMetaDir } from "./legacy.js";

const folder = () => mkdtemp(join(tmpdir(), "life-mentor-legacy-"));

describe("installs from before the rename", () => {
  it("reads old variables, lets new ones win, and serves configs that name an old one", () => {
    const env: NodeJS.ProcessEnv = { LIFEKERNEL_PORT: "1", LIFEKERNEL_HOST: "old", LIFE_MENTOR_HOST: "new", LIFE_MENTOR_NTFY_TOPIC: "t" };
    aliasEnv(env);
    expect(env).toMatchObject({ LIFE_MENTOR_PORT: "1", LIFE_MENTOR_HOST: "new", LIFEKERNEL_NTFY_TOPIC: "t" });
  });

  it("reads an old .env without overriding the real environment", async () => {
    const dir = await folder();
    await writeFile(join(dir, ".env"), "LIFEKERNEL_API_TOKEN=file\nLIFEKERNEL_HOST=file\n");
    const env: NodeJS.ProcessEnv = { LIFE_MENTOR_HOST: "real" };
    await loadEnvBeside(join(dir, "x.json"), env);
    expect(env).toMatchObject({ LIFE_MENTOR_API_TOKEN: "file", LIFE_MENTOR_HOST: "real" });
  });

  it("finds the old config until a new one exists", async () => {
    const dir = await folder();
    expect(defaultConfigPath(dir, {})).toBe(join(dir, "life-mentor.config.json"));
    await writeFile(join(dir, "lifekernel.config.json"), "{}");
    expect(defaultConfigPath(dir, {})).toBe(join(dir, "lifekernel.config.json"));
    expect(defaultConfigPath(dir, { LIFEKERNEL_CONFIG: "/a.json" })).toBe("/a.json");
    await writeFile(join(dir, "life-mentor.config.json"), "{}");
    expect(defaultConfigPath(dir, {})).toBe(join(dir, "life-mentor.config.json"));
  });

  it("keeps the old state directory, vault marker, and saved token scopes", async () => {
    const dir = await folder();
    const vault = join(dir, "vault");
    const state = join(dir, ".lifekernel-data");
    await mkdir(join(vault, ".lifekernel"), { recursive: true });
    await mkdir(state);
    await writeFile(join(vault, ".lifekernel", "vault.json"), '{ "layoutVersion": 2 }');
    await writeFile(join(state, "tokens.json"), JSON.stringify({ tokens: [{ name: "laptop", hash: createHash("sha256").update("lk_secret").digest("hex"), scopes: ["lifekernel:read", "vault:personal:read"], createdAt: "2026-01-01" }] }));
    await writeFile(join(dir, "lifekernel.config.json"), JSON.stringify({ version: 1, vaults: [{ id: "personal", kind: "personal", path: "./vault", mode: "read-write", routes: {} }] }));

    const config = await loadConfig(defaultConfigPath(dir, {}));
    expect(config.stateDir).toBe(state);
    expect((await findAgentToken(state, "lk_secret"))?.scopes).toEqual(["life-mentor:read", "vault:personal:read"]);
    expect(await listAgentTokens(state)).toHaveLength(1);
    expect(vaultMetaDir(vault)).toBe(".lifekernel");
    await expect(new LifeMentor(config).migrate("personal", { apply: true })).resolves.toMatchObject({ changes: [{ path: ".lifekernel/vault.json" }] });
    expect(JSON.parse(await readFile(join(vault, ".lifekernel", "vault.json"), "utf8"))).toMatchObject({ layoutVersion: 3 });
  });

  it("maps old scopes once and leaves the rest alone", () => {
    expect(currentScopes(["lifekernel:read", "life-mentor:read", "vault:a:read"])).toEqual(["life-mentor:read", "vault:a:read"]);
  });
});
