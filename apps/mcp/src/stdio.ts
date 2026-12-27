import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { defaultConfigPath, LifeMentor, loadConfig, loadEnvBeside, parseVaultGrants } from "@life-mentor/core";
import { createLifeMentorMcp } from "./server.js";

const configPath = defaultConfigPath(process.cwd());
await loadEnvBeside(configPath);
const full = new LifeMentor(await loadConfig(configPath));
// LIFE_MENTOR_VAULTS (for example "startup:write,personal:read") limits what this client can see and change.
const grants = process.env.LIFE_MENTOR_VAULTS ? parseVaultGrants(process.env.LIFE_MENTOR_VAULTS, full.config.vaults.map((vault) => vault.id)) : null;
const server = createLifeMentorMcp(grants ? full.restrictTo(grants) : full);
await server.connect(new StdioServerTransport());
