import { REST, Routes } from "discord.js";
import { env } from "./config/env.js";
import { commands } from "./commands/definitions.js";
import { logger } from "./utils/logger.js";

const rest = new REST({ version: "10" }).setToken(env.DISCORD_TOKEN);
const route = env.DISCORD_DEV_GUILD_ID
  ? Routes.applicationGuildCommands(env.DISCORD_CLIENT_ID, env.DISCORD_DEV_GUILD_ID)
  : Routes.applicationCommands(env.DISCORD_CLIENT_ID);

try {
  const result = await rest.put(route, { body: commands });
  logger.info({ commandCount: Array.isArray(result) ? result.length : commands.length }, "Slash commands deployed");
} catch (error) {
  logger.error({ err: error }, "Slash command deployment failed");
  process.exitCode = 1;
}
