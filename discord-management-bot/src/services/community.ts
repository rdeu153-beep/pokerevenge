import { randomInt } from "node:crypto";
import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  ModalBuilder,
  PermissionFlagsBits,
  TextInputBuilder,
  TextInputStyle,
  type ButtonInteraction,
  type ChatInputCommandInteraction,
  type Guild,
  type ModalSubmitInteraction,
} from "discord.js";
import { prisma } from "../database/client.js";
import { hasConfiguredPermission } from "../utils/permissions.js";
import { writeAudit } from "../utils/audit.js";
import { logger } from "../utils/logger.js";
import { fetchIfExists } from "../utils/discord.js";

export async function handleCommunityCommand(interaction: ChatInputCommandInteraction): Promise<boolean> {
  if (!interaction.guild) return false;
  const guild = interaction.guild;

  if (interaction.commandName === "suggest") {
    const modal = new ModalBuilder().setCustomId("suggest:create").setTitle("Enviar sugerencia")
      .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder().setCustomId("content").setLabel("¿Qué propones?")
          .setStyle(TextInputStyle.Paragraph).setMinLength(10).setMaxLength(1500).setRequired(true),
      ));
    await interaction.showModal(modal);
    return true;
  }

  if (interaction.commandName === "suggestion") {
    if (!await isStaff(interaction, PermissionFlagsBits.ManageMessages)) return true;
    await interaction.deferReply({ ephemeral: true });
    const id = interaction.options.getInteger("id", true);
    const action = interaction.options.getSubcommand();
    const status = action === "implement" ? "implemented"
      : action === "approve" ? "approved"
        : action === "reject" ? "rejected"
          : action === "review" ? "under_review" : undefined;
    const suggestion = await prisma.suggestion.findFirst({ where: { guildId: guild.id, id } });
    if (!suggestion) {
      await interaction.editReply({ content: "No se encontró esa sugerencia." });
      return true;
    }
    const note = action === "implement" || action === "review"
      ? suggestion.staffNote
      : interaction.options.getString("note");
    const updated = await prisma.suggestion.update({
      where: { id },
      data: { ...(status ? { status } : {}), ...(action === "comment" ? { staffNote: note } : action !== "implement" ? { staffNote: note } : {}) },
    });
    await updateSuggestionMessage(guild, updated.id);
    const auditAction = status ?? "comment";
    await writeAudit(guild, `suggestion.${auditAction}`, interaction.user.id, suggestion.authorId, { suggestionId: id });
    await interaction.editReply({ content: action === "comment" ? `Comentario añadido a la sugerencia #${id}.` : `Sugerencia #${id}: **${status}**.` });
    return true;
  }

  if (interaction.commandName === "giveaway") {
    const action = interaction.options.getSubcommand();
    if (action === "create") {
      if (!await isStaff(interaction, PermissionFlagsBits.ManageGuild)) return true;
      await interaction.deferReply({ ephemeral: true });
      const channel = interaction.channel;
      if (!channel?.isTextBased() || !("send" in channel) || !interaction.channelId) {
        await interaction.editReply({ content: "Publica sorteos en un canal de texto." });
        return true;
      }
      await prisma.guild.upsert({ where: { id: guild.id }, create: { id: guild.id }, update: {} });
      const minutes = interaction.options.getInteger("minutes", true);
      const giveaway = await prisma.giveaway.create({
        data: {
          guildId: guild.id,
          channelId: interaction.channelId,
          hostId: interaction.user.id,
          prize: interaction.options.getString("prize", true),
          winnerCount: interaction.options.getInteger("winners") ?? 1,
          minimumAgeDays: interaction.options.getInteger("account-age-days") ?? 0,
          minimumJoinDays: interaction.options.getInteger("server-age-days") ?? 0,
          endsAt: new Date(Date.now() + minutes * 60_000),
        },
      });
      let message: import("discord.js").Message;
      try {
        message = await channel.send({
          embeds: [giveawayEmbed(giveaway.id, giveaway.prize, giveaway.endsAt, giveaway.winnerCount, 0)],
          components: [giveawayButtons(giveaway.id)],
        });
      } catch (error) {
        await prisma.giveaway.delete({ where: { id: giveaway.id } }).catch((cleanupError: unknown) => {
          logger.error({ err: cleanupError, giveawayId: giveaway.id }, "Giveaway record rollback failed");
        });
        throw error;
      }
      await prisma.giveaway.update({ where: { id: giveaway.id }, data: { messageId: message.id } });
      await interaction.editReply({ content: `Sorteo #${giveaway.id} publicado.` });
      return true;
    }
    if (action === "list") {
      const giveaways = await prisma.giveaway.findMany({
        where: { guildId: guild.id, status: "active" },
        orderBy: { endsAt: "asc" },
        take: 20,
      });
      await interaction.reply({
        embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle("Sorteos activos")
          .setDescription(giveaways.length
            ? giveaways.map((item) => `**#${item.id}** ${item.prize} · termina <t:${Math.floor(item.endsAt.getTime() / 1000)}:R>`).join("\n").slice(0, 3900)
            : "No hay sorteos activos.")],
        ephemeral: true,
      });
      return true;
    }
    if (!await isStaff(interaction, PermissionFlagsBits.ManageGuild)) return true;
    await interaction.deferReply({ ephemeral: true });
    const id = interaction.options.getInteger("id", true);
    const giveaway = await prisma.giveaway.findFirst({ where: { id, guildId: guild.id } });
    if (!giveaway) {
      await interaction.editReply({ content: "No se encontró ese sorteo." });
      return true;
    }
    const reroll = action === "reroll";
    const result = await finishGiveaway(guild, giveaway.id, reroll);
    await interaction.editReply({
      content: result ? `Sorteo #${id}: ${result.winners.length
        ? result.winners.map((winner) => `<@${winner}>`).join(", ")
        : "sin participantes elegibles."}` : "El sorteo ya terminó.",
    });
    return true;
  }

  if (interaction.commandName === "levels") {
    if (!await isStaff(interaction, PermissionFlagsBits.ManageGuild)) return true;
    const enabled = interaction.options.getBoolean("enabled", true);
    await ensureConfig(guild.id);
    await prisma.guildConfig.update({ where: { guildId: guild.id }, data: { levelingEnabled: enabled } });
    await interaction.reply({ content: `Sistema de niveles ${enabled ? "activado" : "desactivado"}.`, ephemeral: true });
    return true;
  }

  if (interaction.commandName === "setlevel" || interaction.commandName === "resetlevel") {
    if (!await isStaff(interaction, PermissionFlagsBits.ManageGuild)) return true;
    const user = interaction.options.getUser("user", true);
    await ensureConfig(guild.id);
    if (interaction.commandName === "resetlevel") {
      await prisma.userLevel.deleteMany({ where: { guildId: guild.id, userId: user.id } });
      await interaction.reply({ content: `Progreso reiniciado para ${user}.`, ephemeral: true });
    } else {
      const level = interaction.options.getInteger("level", true);
      const xp = level * level * 100;
      await prisma.userLevel.upsert({
        where: { guildId_userId: { guildId: guild.id, userId: user.id } },
        create: { guildId: guild.id, userId: user.id, level, xp, lastMessageAt: new Date() },
        update: { level, xp },
      });
      await interaction.reply({ content: `Nivel de ${user} establecido en ${level}.`, ephemeral: true });
    }
    return true;
  }

  if (interaction.commandName === "rank" || interaction.commandName === "leaderboard") {
    const config = await prisma.guildConfig.findUnique({ where: { guildId: guild.id } });
    if (!config?.levelingEnabled) {
      await interaction.reply({ content: "El sistema de niveles está desactivado.", ephemeral: true });
      return true;
    }
    if (interaction.commandName === "leaderboard") {
      const rows = await prisma.userLevel.findMany({
        where: { guildId: guild.id },
        orderBy: [{ xp: "desc" }, { userId: "asc" }],
        take: 10,
      });
      await interaction.reply({
        embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle(`Clasificación · ${guild.name}`)
          .setDescription(rows.length
            ? rows.map((row, index) => `**${index + 1}.** <@${row.userId}> — nivel **${row.level}** · ${row.xp} XP`).join("\n")
            : "Todavía no hay participantes.")],
      });
    } else {
      const target = interaction.options.getUser("user") ?? interaction.user;
      const row = await prisma.userLevel.findUnique({ where: { guildId_userId: { guildId: guild.id, userId: target.id } } });
      await interaction.reply({
        embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle(`Nivel de ${target.username}`)
          .setThumbnail(target.displayAvatarURL())
          .addFields(
            { name: "Nivel", value: String(row?.level ?? 0), inline: true },
            { name: "XP", value: String(row?.xp ?? 0), inline: true },
          )],
      });
    }
    return true;
  }
  return false;
}

export async function handleCommunityModal(interaction: ModalSubmitInteraction): Promise<boolean> {
  const guild = interaction.guild;
  if (!interaction.customId.startsWith("suggest:create") || !guild) return false;
  await interaction.deferReply({ ephemeral: true });
  const config = await prisma.guildConfig.findUnique({ where: { guildId: guild.id } });
  if (!config?.suggestionChannelId) {
    await interaction.editReply({ content: "El canal de sugerencias todavía no está configurado. Pide a un administrador que use `/setup`." });
    return true;
  }
  const channel = await fetchIfExists(guild.channels.fetch(config.suggestionChannelId));
  if (!channel?.isTextBased()) {
    await interaction.editReply({ content: "El canal configurado para sugerencias no está disponible." });
    return true;
  }
  const content = interaction.fields.getTextInputValue("content").trim();
  await prisma.guild.upsert({ where: { id: guild.id }, create: { id: guild.id }, update: {} });
  const suggestion = await prisma.suggestion.create({
    data: { guildId: guild.id, authorId: interaction.user.id, content },
  });
  let message: import("discord.js").Message | undefined;
  try {
    message = await channel.send({
      embeds: [suggestionEmbed(suggestion.id, content, "pending", 0, 0)],
      components: [suggestionButtons(suggestion.id)],
    });
    await prisma.suggestion.update({ where: { id: suggestion.id }, data: { messageId: message.id } });
  } catch (error) {
    if (message) await message.delete().catch((cleanupError: unknown) => {
      logger.error({ err: cleanupError, suggestionId: suggestion.id, messageId: message?.id }, "Suggestion message rollback failed");
    });
    await prisma.suggestion.delete({ where: { id: suggestion.id } }).catch((cleanupError: unknown) => {
      logger.error({ err: cleanupError, suggestionId: suggestion.id }, "Suggestion record rollback failed");
    });
    throw error;
  }
  await interaction.editReply({ content: `Tu sugerencia se ha enviado con el número **#${suggestion.id}**.` });
  return true;
}

export async function handleCommunityButton(interaction: ButtonInteraction): Promise<boolean> {
  if (interaction.customId.startsWith("giveaway:enter:")) {
    const guild = interaction.guild;
    const id = Number(interaction.customId.split(":")[2]);
    if (!Number.isSafeInteger(id) || !guild) {
      await interaction.reply({ content: "Sorteo no válido.", ephemeral: true });
      return true;
    }
    await interaction.deferReply({ ephemeral: true });
    const giveaway = await prisma.giveaway.findFirst({ where: { id, guildId: guild.id, status: "active" } });
    if (!giveaway || giveaway.endsAt <= new Date()) {
      await interaction.editReply({ content: "Este sorteo ya terminó." });
      return true;
    }
    if (interaction.user.createdAt > new Date(Date.now() - giveaway.minimumAgeDays * 86400_000)) {
      await interaction.editReply({ content: "Tu cuenta no cumple la antigüedad mínima para participar." });
      return true;
    }
    const member = await guild.members.fetch(interaction.user.id);
    if (member.joinedAt && member.joinedAt > new Date(Date.now() - giveaway.minimumJoinDays * 86400_000)) {
      await interaction.editReply({ content: "No llevas suficiente tiempo en el servidor para participar." });
      return true;
    }
    await prisma.giveawayEntry.upsert({
      where: { giveawayId_userId: { giveawayId: id, userId: interaction.user.id } },
      create: { giveawayId: id, userId: interaction.user.id },
      update: {},
    });
    const count = await prisma.giveawayEntry.count({ where: { giveawayId: id } });
    await interaction.message.edit({
      embeds: [giveawayEmbed(id, giveaway.prize, giveaway.endsAt, giveaway.winnerCount, count)],
      components: [giveawayButtons(id)],
    });
    await interaction.editReply({ content: "Ya estás participando." });
    return true;
  }
  if (interaction.customId.startsWith("suggest:vote:")) {
    const guild = interaction.guild;
    const [, , idText, valueText] = interaction.customId.split(":");
    const id = Number(idText);
    const value = Number(valueText);
    if (!Number.isSafeInteger(id) || ![1, -1].includes(value) || !guild) {
      await interaction.reply({ content: "Voto no válido.", ephemeral: true });
      return true;
    }
    await interaction.deferReply({ ephemeral: true });
    const suggestion = await prisma.suggestion.findFirst({ where: { id, guildId: guild.id } });
    if (!suggestion || suggestion.status !== "pending") {
      await interaction.editReply({ content: "Esta sugerencia ya no acepta votos." });
      return true;
    }
    const priorVote = await prisma.suggestionVote.findUnique({
      where: { suggestionId_userId: { suggestionId: id, userId: interaction.user.id } },
    });
    if (priorVote?.value === value) {
      await prisma.suggestionVote.delete({ where: { id: priorVote.id } });
      await interaction.editReply({ content: "Tu voto se ha retirado." });
    } else {
      await prisma.suggestionVote.upsert({
        where: { suggestionId_userId: { suggestionId: id, userId: interaction.user.id } },
        create: { suggestionId: id, userId: interaction.user.id, value },
        update: { value },
      });
      await interaction.editReply({ content: "Voto registrado." });
    }
    await updateSuggestionMessage(guild, id);
    return true;
  }
  return false;
}

export async function awardMessageXp(
  guild: Guild,
  userId: string,
  channelId: string,
): Promise<void> {
  const config = await prisma.guildConfig.findUnique({ where: { guildId: guild.id } });
  if (!config?.levelingEnabled) return;
  const result = await prisma.$transaction(async (transaction) => {
    const lockKey = `xp:${guild.id}:${userId}`;
    await transaction.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
    const existing = await transaction.userLevel.findUnique({
      where: { guildId_userId: { guildId: guild.id, userId } },
    });
    const now = new Date();
    if (existing?.lastMessageAt
      && now.getTime() - existing.lastMessageAt.getTime() < config.xpCooldownSeconds * 1000) return null;
    const previousLevel = existing?.level ?? 0;
    const xp = (existing?.xp ?? 0) + randomInt(15, 26);
    const level = Math.floor(Math.sqrt(xp / 100));
    await transaction.userLevel.upsert({
      where: { guildId_userId: { guildId: guild.id, userId } },
      create: { guildId: guild.id, userId, xp, level, lastMessageAt: now },
      update: { xp, level, lastMessageAt: now },
    });
    return { level, previousLevel };
  });
  if (result && result.level > result.previousLevel) {
    const channel = await fetchIfExists(guild.channels.fetch(channelId));
    if (channel?.isTextBased()) {
      await channel.send(`¡<@${userId}> ha subido al nivel **${result.level}**!`).catch((error: unknown) => {
        logger.warn({ err: error, guildId: guild.id, channelId }, "Could not post level-up announcement");
      });
    }
    await applyLevelReward(guild, userId, result.level, config.levelRewards);
  }
}

export async function finishDueGiveaways(guild: Guild): Promise<void> {
  const due = await prisma.giveaway.findMany({
    where: { guildId: guild.id, status: "active", endsAt: { lte: new Date() } },
    take: 50,
  });
  for (const giveaway of due) await finishGiveaway(guild, giveaway.id, false);
}

export async function finishGiveaway(
  guild: Guild,
  id: number,
  reroll: boolean,
): Promise<{ winners: string[] } | null> {
  const giveaway = await prisma.giveaway.findFirst({ where: { id, guildId: guild.id } });
  if (!giveaway || (reroll ? giveaway.status !== "ended" : giveaway.status !== "active")) return null;
  const claim = await prisma.giveaway.updateMany({
    where: { id, status: giveaway.status },
    data: { status: "ending" },
  });
  if (claim.count !== 1) return null;
  let winners: string[];
  try {
    const entries = await prisma.giveawayEntry.findMany({ where: { giveawayId: id }, select: { userId: true } });
    const previousWinners = new Set(giveaway.winners);
    const pool = entries.map((entry) => entry.userId).filter((userId) => !previousWinners.has(userId));
    winners = [];
    while (pool.length && winners.length < giveaway.winnerCount) {
      winners.push(pool.splice(randomInt(pool.length), 1)[0]!);
    }
    await prisma.giveaway.update({
      where: { id },
      data: { status: "ended", winners: [...giveaway.winners, ...winners] },
    });
  } catch (error) {
    await prisma.giveaway.update({ where: { id }, data: { status: giveaway.status } });
    throw error;
  }
  const channel = await fetchIfExists(guild.channels.fetch(giveaway.channelId));
  if (channel?.isTextBased()) {
    await channel.send({
      content: winners.length
        ? `Sorteo **#${id}** terminado. Ganador(es): ${winners.map((winner) => `<@${winner}>`).join(", ")} · Premio: **${giveaway.prize}**`
        : `Sorteo **#${id}** terminado sin participantes elegibles.`,
    });
  }
  if (!reroll) {
    const originalChannel = giveaway.messageId ? await fetchIfExists(guild.channels.fetch(giveaway.channelId)) : null;
    if (originalChannel?.isTextBased() && giveaway.messageId) {
      const message = await fetchIfExists(originalChannel.messages.fetch(giveaway.messageId));
      if (message) await message.edit({ components: [] });
    }
  }
  return { winners };
}

async function updateSuggestionMessage(guild: Guild, id: number): Promise<void> {
  const suggestion = await prisma.suggestion.findFirst({ where: { id, guildId: guild.id } });
  if (!suggestion?.messageId) return;
  const [upvotes, downvotes] = await Promise.all([
    prisma.suggestionVote.count({ where: { suggestionId: id, value: 1 } }),
    prisma.suggestionVote.count({ where: { suggestionId: id, value: -1 } }),
  ]);
  const suggestionChannelId = (await prisma.guildConfig.findUnique({ where: { guildId: guild.id } }))?.suggestionChannelId;
  if (!suggestionChannelId) return;
  const channel = await fetchIfExists(guild.channels.fetch(suggestionChannelId));
  if (!channel?.isTextBased()) return;
  const message = await fetchIfExists(channel.messages.fetch(suggestion.messageId));
  if (message) {
    await message.edit({
      embeds: [suggestionEmbed(id, suggestion.content, suggestion.status, upvotes, downvotes, suggestion.staffNote)],
      components: suggestion.status === "pending" ? [suggestionButtons(id)] : [],
    });
  }
}

function suggestionEmbed(
  id: number,
  content: string,
  status: string,
  upvotes: number,
  downvotes: number,
  staffNote?: string | null,
): EmbedBuilder {
  return new EmbedBuilder().setColor(status === "approved" ? 0x57f287 : status === "rejected" ? 0xed4245 : 0x5865f2)
    .setTitle(`Sugerencia #${id} · ${status}`)
    .setDescription(content)
    .addFields(
      { name: "A favor", value: String(upvotes), inline: true },
      { name: "En contra", value: String(downvotes), inline: true },
      ...(staffNote ? [{ name: "Respuesta del staff", value: staffNote }] : []),
    )
    .setTimestamp();
}

function suggestionButtons(id: number): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`suggest:vote:${id}:1`).setLabel("A favor").setEmoji("👍").setStyle(ButtonStyle.Success),
    new ButtonBuilder().setCustomId(`suggest:vote:${id}:-1`).setLabel("En contra").setEmoji("👎").setStyle(ButtonStyle.Danger),
  );
}

function giveawayEmbed(id: number, prize: string, endsAt: Date, winners: number, entries: number): EmbedBuilder {
  return new EmbedBuilder().setColor(0xfee75c).setTitle(`🎉 Sorteo #${id} · ${prize}`)
    .setDescription(`Pulsa el botón para participar.\nGanadores: **${winners}**\nParticipantes: **${entries}**\nTermina <t:${Math.floor(endsAt.getTime() / 1000)}:R>`)
    .setTimestamp(endsAt);
}

function giveawayButtons(id: number): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`giveaway:enter:${id}`).setLabel("Participar").setStyle(ButtonStyle.Primary),
  );
}

async function isStaff(
  interaction: ChatInputCommandInteraction,
  permission: bigint,
): Promise<boolean> {
  if (!interaction.guild) return false;
  const member = await interaction.guild.members.fetch(interaction.user.id);
  const config = await prisma.guildConfig.findUnique({ where: { guildId: interaction.guild.id } });
  if (!member.permissions.has(permission) && (!config || !hasConfiguredPermission(member, config, permission))) {
    await interaction.reply({ content: "No tienes permisos para esto.", ephemeral: true });
    return false;
  }
  return true;
}

async function ensureConfig(guildId: string): Promise<void> {
  await prisma.guild.upsert({ where: { id: guildId }, create: { id: guildId }, update: {} });
  await prisma.guildConfig.upsert({ where: { guildId }, create: { guildId }, update: {} });
}

async function applyLevelReward(guild: Guild, userId: string, level: number, value: unknown): Promise<void> {
  if (!Array.isArray(value)) return;
  const rewards = value.filter((item): item is { level: number; roleId: string } =>
    typeof item === "object" && item !== null
    && "level" in item && typeof item.level === "number"
    && "roleId" in item && typeof item.roleId === "string" && item.level === level);
  const member = await fetchIfExists(guild.members.fetch(userId));
  if (!member) return;
  for (const reward of rewards) {
    const role = await fetchIfExists(guild.roles.fetch(reward.roleId));
    if (role && role.editable) await member.roles.add(role, `Reached level ${level}`);
  }
}
