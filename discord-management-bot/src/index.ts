import {
  Client,
  Events,
  GatewayIntentBits,
  Partials,
  type Interaction,
} from "discord.js";
import { env } from "./config/env.js";
import { prisma } from "./database/client.js";
import { registerEvents } from "./events/handlers.js";
import { handleCommunityButton, handleCommunityCommand, handleCommunityModal, finishDueGiveaways } from "./services/community.js";
import { chooseConfigField, saveConfigField, showSetup } from "./services/configuration.js";
import { handleModerationButton, handleModerationCommand } from "./services/moderation.js";
import {
  beginTicket,
  createTicket,
  handleTicketButton,
  handleTicketCommand,
  postTicketPanel,
  recoverStaleTicketReservations,
} from "./services/tickets.js";
import { handleUtilityCommand } from "./services/utility.js";
import { logger } from "./utils/logger.js";

export const client = new Client({
  intents: [
    GatewayIntentBits.Guilds,
    GatewayIntentBits.GuildMembers,
    GatewayIntentBits.GuildMessages,
    GatewayIntentBits.MessageContent,
    GatewayIntentBits.GuildModeration,
    GatewayIntentBits.GuildVoiceStates,
  ],
  partials: [Partials.Channel, Partials.Message, Partials.GuildMember],
});

let giveawayTimer: NodeJS.Timeout | undefined;
let shuttingDown = false;
const commandCooldowns = new Map<string, number>();
let lastCooldownCleanup = Date.now();

registerEvents(client);
client.on(Events.InteractionCreate, (interaction) => {
  void handleInteraction(interaction).catch(async (error: unknown) => {
    logger.error({ err: error, interactionId: interaction.id, userId: interaction.user.id }, "Interaction failed");
    const message = "Se produjo un error al procesar la solicitud. El error se ha registrado.";
    try {
      if (interaction.isRepliable()) {
        if (interaction.deferred || interaction.replied) await interaction.followUp({ content: message, ephemeral: true });
        else await interaction.reply({ content: message, ephemeral: true });
      }
    } catch (replyError) {
      logger.error({ err: replyError, interactionId: interaction.id }, "Could not report interaction failure");
    }
  });
});

client.once(Events.ClientReady, (readyClient) => {
  logger.info({ bot: readyClient.user.tag, guilds: readyClient.guilds.cache.size }, "Discord client ready");
  void recoverStaleTicketReservations(readyClient).then((count) => {
    if (count) logger.warn({ count }, "Removed stale ticket reservations");
  }).catch((error: unknown) => {
    logger.error({ err: error }, "Ticket reservation recovery failed");
  });
  giveawayTimer = setInterval(() => {
    for (const guild of readyClient.guilds.cache.values()) {
      void finishDueGiveaways(guild).catch((error: unknown) => {
        logger.error({ err: error, guildId: guild.id }, "Giveaway recovery tick failed");
      });
    }
  }, 15_000);
  giveawayTimer.unref();
});

process.on("unhandledRejection", (reason) => {
  logger.error({ err: reason }, "Unhandled promise rejection");
});
process.on("uncaughtException", (error) => {
  logger.fatal({ err: error }, "Uncaught exception; shutting down");
  void shutdown(1);
});
process.once("SIGINT", () => void shutdown(0));
process.once("SIGTERM", () => void shutdown(0));

async function handleInteraction(interaction: Interaction): Promise<void> {
  if (interaction.isChatInputCommand()) {
    const now = Date.now();
    const cooldownKey = `${interaction.guildId ?? "dm"}:${interaction.user.id}:${interaction.commandName}`;
    const lastUsed = commandCooldowns.get(cooldownKey) ?? 0;
    if (now - lastUsed < 1500) {
      await interaction.reply({ content: "Espera un momento antes de volver a usar ese comando.", ephemeral: true });
      return;
    }
    commandCooldowns.set(cooldownKey, now);
    if (now - lastCooldownCleanup > 60_000) {
      lastCooldownCleanup = now;
      for (const [key, timestamp] of commandCooldowns) {
        if (now - timestamp > 60_000) commandCooldowns.delete(key);
      }
    }
    if (interaction.commandName === "setup") return showSetup(interaction);
    if (interaction.commandName === "ticket-panel") return postTicketPanel(interaction);
    if (interaction.commandName === "ticket") {
      return handleTicketCommand(interaction, interaction.options.getSubcommand());
    }
    if (await handleModerationCommand(interaction)) return;
    if (await handleCommunityCommand(interaction)) return;
    if (await handleUtilityCommand(interaction)) return;
    await interaction.reply({ content: "Comando no implementado.", ephemeral: true });
    return;
  }
  if (interaction.isStringSelectMenu()) {
    if (interaction.customId === "config:select") return chooseConfigField(interaction);
    if (interaction.customId === "ticket:create-category") return beginTicket(interaction);
    return;
  }
  if (interaction.isModalSubmit()) {
    if (interaction.customId.startsWith("config:edit:")) return saveConfigField(interaction);
    if (interaction.customId.startsWith("ticket:create:")) return createTicket(interaction);
    if (await handleCommunityModal(interaction)) return;
    return;
  }
  if (interaction.isButton()) {
    if (interaction.customId.startsWith("ticket:")) return handleTicketButton(interaction);
    if (await handleModerationButton(interaction)) return;
    await handleCommunityButton(interaction);
  }
}

async function shutdown(exitCode: number): Promise<void> {
  if (shuttingDown) return;
  shuttingDown = true;
  if (giveawayTimer) clearInterval(giveawayTimer);
  logger.info("Shutting down gracefully");
  client.destroy();
  await prisma.$disconnect().catch((error: unknown) => {
    logger.error({ err: error }, "Database disconnect failed");
    exitCode = 1;
  });
  process.exit(exitCode);
}

async function start(): Promise<void> {
  await prisma.$connect();
  await client.login(env.DISCORD_TOKEN);
}

void start().catch((error: unknown) => {
  logger.fatal({ err: error }, "Startup failed");
  void shutdown(1);
});
