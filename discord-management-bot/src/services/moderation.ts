import {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  EmbedBuilder,
  PermissionFlagsBits,
  type ChatInputCommandInteraction,
  type ButtonInteraction,
  type Guild,
  type GuildMember,
  type Message,
  type TextChannel,
} from "discord.js";
import { prisma } from "../database/client.js";
import { canModerateTarget, hasConfiguredPermission } from "../utils/permissions.js";
import { writeAudit } from "../utils/audit.js";
import { fetchIfExists, sendDmIfPossible } from "../utils/discord.js";
import { logger } from "../utils/logger.js";

const idPattern = /^\d{17,20}$/;

export async function handleModerationCommand(interaction: ChatInputCommandInteraction): Promise<boolean> {
  if (!interaction.guild) return false;
  const { guild } = interaction;
  const command = interaction.commandName;

  if (command === "warnings") {
    if (!await authorize(interaction, PermissionFlagsBits.ModerateMembers, false)) return true;
    const target = interaction.options.getUser("user", true);
    const warnings = await prisma.warning.findMany({
      where: { guildId: guild.id, userId: target.id },
      orderBy: { createdAt: "desc" },
      take: 10,
    });
    const description = (warnings.length
      ? warnings.map((warning) => `**#${warning.caseId}** · <@${warning.moderatorId}> · ${formatDate(warning.createdAt)}\n${escapeInline(warning.reason)}`).join("\n\n")
      : "No hay advertencias activas.").slice(0, 3900);
    await interaction.reply({ embeds: [new EmbedBuilder().setColor(0xfee75c).setTitle(`Advertencias · ${target.tag}`).setDescription(description)], ephemeral: true });
    return true;
  }

  if (command === "modhistory") {
    if (!await authorize(interaction, PermissionFlagsBits.ModerateMembers, false)) return true;
    const target = interaction.options.getUser("user", true);
    const cases = await prisma.moderationCase.findMany({
      where: { guildId: guild.id, userId: target.id },
      orderBy: { createdAt: "desc" },
      take: 10,
    });
    const description = (cases.length
      ? cases.map((entry) => `**#${entry.id} ${entry.action}** · <@${entry.moderatorId}> · ${formatDate(entry.createdAt)}\n${escapeInline(entry.reason)}`).join("\n\n")
      : "No hay historial de moderación.").slice(0, 3900);
    await interaction.reply({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle(`Historial · ${target.tag}`).setDescription(description)], ephemeral: true });
    return true;
  }

  if (command === "case") {
    if (!await authorize(interaction, PermissionFlagsBits.ModerateMembers, false)) return true;
    const entry = await prisma.moderationCase.findFirst({
      where: { guildId: guild.id, id: interaction.options.getInteger("id", true) },
    });
    if (!entry) {
      await interaction.reply({ content: "No se encontró ese caso en este servidor.", ephemeral: true });
      return true;
    }
    await interaction.reply({
      embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle(`Caso #${entry.id} · ${entry.action}`)
        .addFields(
          { name: "Usuario", value: `<@${entry.userId}> (${entry.userId})`, inline: true },
          { name: "Moderador", value: `<@${entry.moderatorId}>`, inline: true },
          { name: "Fecha", value: formatDate(entry.createdAt), inline: true },
          { name: "Motivo", value: entry.reason },
          ...(entry.durationMs ? [{ name: "Duración", value: `${Number(entry.durationMs) / 60000} min`, inline: true }] : []),
        )],
      ephemeral: true,
    });
    return true;
  }

  if (command === "modstats") {
    if (!await authorize(interaction, PermissionFlagsBits.ModerateMembers, false)) return true;
    const [total, grouped] = await Promise.all([
      prisma.moderationCase.count({ where: { guildId: guild.id } }),
      prisma.moderationCase.groupBy({
        by: ["action"],
        where: { guildId: guild.id },
        _count: { _all: true },
        orderBy: { _count: { action: "desc" } },
      }),
    ]);
    await interaction.reply({
      embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle("Estadísticas de moderación")
        .setDescription(`Casos registrados: **${total}**\n${grouped.map((item) => `${item.action}: **${item._count._all}**`).join("\n") || "Sin actividad."}`)],
      ephemeral: true,
    });
    return true;
  }

  if (command === "warn") {
    if (!await authorize(interaction, PermissionFlagsBits.ModerateMembers)) return true;
    const target = interaction.options.getUser("user", true);
    const reason = interaction.options.getString("reason", true);
    const targetMember = await fetchIfExists(guild.members.fetch(target.id));
    if (!targetMember) {
      await interaction.reply({ content: "Ese miembro no está en el servidor.", ephemeral: true });
      return true;
    }
    if (!await validateHierarchy(interaction, targetMember)) return true;
    const entry = await prisma.$transaction(async (transaction) => {
      const created = await transaction.moderationCase.create({
        data: { guildId: guild.id, userId: target.id, moderatorId: interaction.user.id, action: "warn", reason },
      });
      await transaction.warning.create({
        data: { caseId: created.id, guildId: guild.id, userId: target.id, moderatorId: interaction.user.id, reason },
      });
      return created;
    });
    if (!await sendDmIfPossible(target, `Has recibido una advertencia en **${guild.name}**. Motivo: ${reason}`)) {
      logger.info({ guildId: guild.id, userId: target.id }, "Warning DM could not be delivered");
    }
    await writeAudit(guild, "moderation.warn", interaction.user.id, target.id, { reason, caseId: entry.id });
    await interaction.reply({ content: `Advertencia **#${entry.id}** registrada para ${target}.`, ephemeral: true });
    return true;
  }

  if (command === "clearwarn" || command === "clearwarnings") {
    if (!await authorize(interaction, PermissionFlagsBits.ModerateMembers)) return true;
    if (command === "clearwarn") {
      const caseId = interaction.options.getInteger("case", true);
      const warning = await prisma.warning.findFirst({ where: { guildId: guild.id, caseId } });
      if (!warning) {
        await interaction.reply({ content: "No se encontró esa advertencia activa.", ephemeral: true });
        return true;
      }
      await prisma.warning.delete({ where: { id: warning.id } });
      await recordCase(guild, warning.userId, interaction.user.id, "warning_removed", `Advertencia #${caseId} eliminada.`);
      await interaction.reply({ content: `Advertencia #${caseId} eliminada.`, ephemeral: true });
    } else {
      const target = interaction.options.getUser("user", true);
      await interaction.reply({
        content: `¿Seguro que quieres borrar todas las advertencias de ${target}?`,
        components: [new ActionRowBuilder<ButtonBuilder>().addComponents(
          new ButtonBuilder().setCustomId(`moderation:clearwarnings:${target.id}:${interaction.user.id}`)
            .setLabel("Confirmar").setStyle(ButtonStyle.Danger),
          new ButtonBuilder().setCustomId("moderation:cancel").setLabel("Cancelar").setStyle(ButtonStyle.Secondary),
        )],
        ephemeral: true,
      });
    }
    return true;
  }

  if (command === "timeout" || command === "untimeout" || command === "kick" || command === "ban" || command === "softban") {
    const permission = command === "timeout" || command === "untimeout"
      ? PermissionFlagsBits.ModerateMembers
      : command === "kick" ? PermissionFlagsBits.KickMembers : PermissionFlagsBits.BanMembers;
    if (!await authorize(interaction, permission)) return true;
    const target = interaction.options.getUser("user", true);
    const member = await fetchIfExists(guild.members.fetch(target.id));
    if (!member) {
      await interaction.reply({ content: "Ese miembro no está en el servidor.", ephemeral: true });
      return true;
    }
    if (!await validateHierarchy(interaction, member)) return true;

    const actionReason = interaction.options.getString("reason") ?? "Sin motivo especificado";
    const action = command;
    let durationMs: bigint | undefined;
    if (command === "timeout") {
      const minutes = interaction.options.getInteger("minutes", true);
      durationMs = BigInt(minutes * 60_000);
      await member.timeout(minutes * 60_000, `${interaction.user.tag}: ${actionReason}`);
    } else if (command === "untimeout") {
      await member.timeout(null, `${interaction.user.tag}: ${actionReason}`);
    } else if (command === "kick") {
      if (!await sendDmIfPossible(target, `Has sido expulsado de **${guild.name}**. Motivo: ${actionReason}`)) {
        logger.info({ guildId: guild.id, userId: target.id }, "Kick DM could not be delivered");
      }
      await member.kick(`${interaction.user.tag}: ${actionReason}`);
    } else {
      const deleteDays = interaction.options.getInteger("delete-days") ?? 0;
      if (!await sendDmIfPossible(target, `${command === "softban" ? "Has recibido un softban" : "Has sido baneado"} en **${guild.name}**. Motivo: ${actionReason}`)) {
        logger.info({ guildId: guild.id, userId: target.id }, "Ban DM could not be delivered");
      }
      await guild.members.ban(target.id, { deleteMessageSeconds: deleteDays * 86400, reason: `${interaction.user.tag}: ${actionReason}` });
      if (command === "softban") {
        await guild.members.unban(target.id, `Softban · ${interaction.user.tag}: ${actionReason}`);
      }
    }
    const entry = await recordCase(guild, target.id, interaction.user.id, action, actionReason, durationMs);
    await interaction.reply({ content: `${command} aplicado a ${target} (caso #${entry.id}).`, ephemeral: true });
    return true;
  }

  if (command === "nick" || command === "role") {
    const permission = command === "nick" ? PermissionFlagsBits.ManageNicknames : PermissionFlagsBits.ManageRoles;
    if (!await authorize(interaction, permission)) return true;
    const target = interaction.options.getUser("user", true);
    const member = await fetchIfExists(guild.members.fetch(target.id));
    if (!member) {
      await interaction.reply({ content: "Ese miembro no está en el servidor.", ephemeral: true });
      return true;
    }
    if (!await validateHierarchy(interaction, member)) return true;
    const actor = await guild.members.fetch(interaction.user.id);
    const bot = await guild.members.fetchMe();
    let actionReason: string;
    if (command === "nick") {
      const nickname = interaction.options.getString("nickname", true);
      await member.setNickname(nickname.toLowerCase() === "clear" ? null : nickname, `Cambios de ${interaction.user.tag}`);
      actionReason = `Apodo cambiado a: ${nickname}`;
    } else {
      const selectedRole = interaction.options.getRole("role", true);
      const role = await fetchIfExists(guild.roles.fetch(selectedRole.id));
      if (!role) {
        await interaction.reply({ content: "Ese rol ya no está disponible en el servidor.", ephemeral: true });
        return true;
      }
      const action = interaction.options.getString("action", true);
      if (role.managed || role.id === guild.id
        || role.position >= bot.roles.highest.position
        || (!actor.permissions.has(PermissionFlagsBits.Administrator) && role.position >= actor.roles.highest.position)) {
        await interaction.reply({ content: "No puedes modificar ese rol por su jerarquía o porque es administrado.", ephemeral: true });
        return true;
      }
      if (action === "add") await member.roles.add(role, `Asignado por ${interaction.user.tag}`);
      else await member.roles.remove(role, `Retirado por ${interaction.user.tag}`);
      actionReason = `${action === "add" ? "Rol añadido" : "Rol retirado"}: ${role.name}`;
    }
    const entry = await recordCase(guild, target.id, interaction.user.id, command, actionReason);
    await interaction.reply({ content: `Acción aplicada a ${target} (caso #${entry.id}).`, ephemeral: true });
    return true;
  }

  if (command === "unban") {
    if (!await authorize(interaction, PermissionFlagsBits.BanMembers)) return true;
    const userId = interaction.options.getString("user-id", true);
    const reason = interaction.options.getString("reason", true);
    if (!idPattern.test(userId)) {
      await interaction.reply({ content: "El ID de usuario no tiene un formato válido.", ephemeral: true });
      return true;
    }
    await guild.members.unban(userId, `${interaction.user.tag}: ${reason}`);
    const entry = await recordCase(guild, userId, interaction.user.id, "unban", reason);
    await interaction.reply({ content: `Usuario desbaneado (caso #${entry.id}).`, ephemeral: true });
    return true;
  }

  if (command === "purge") {
    if (!await authorize(interaction, PermissionFlagsBits.ManageMessages)) return true;
    if (!interaction.channel?.isTextBased() || !("bulkDelete" in interaction.channel)) {
      await interaction.reply({ content: "Este canal no permite borrar mensajes en lote.", ephemeral: true });
      return true;
    }
    const amount = interaction.options.getInteger("amount", true);
    const target = interaction.options.getUser("user");
    const channel = interaction.channel;
    await interaction.reply({
      content: `¿Confirmas borrar hasta ${amount} mensaje(s)${target ? ` de ${target}` : ""} en <#${channel.id}>?`,
      components: [new ActionRowBuilder<ButtonBuilder>().addComponents(
        new ButtonBuilder()
          .setCustomId(`moderation:purge:${amount}:${target?.id ?? "-"}:${channel.id}:${interaction.user.id}`)
          .setLabel("Confirmar borrado")
          .setStyle(ButtonStyle.Danger),
        new ButtonBuilder().setCustomId("moderation:cancel").setLabel("Cancelar").setStyle(ButtonStyle.Secondary),
      )],
      ephemeral: true,
    });
    return true;
  }

  if (command === "slowmode" || command === "lock" || command === "unlock") {
    if (!await authorize(interaction, PermissionFlagsBits.ManageChannels)) return true;
    if (!interaction.channel?.isTextBased() || !("permissionOverwrites" in interaction.channel)) {
      await interaction.reply({ content: "Este comando requiere un canal de texto del servidor.", ephemeral: true });
      return true;
    }
    const channel = interaction.channel as TextChannel;
    if (command === "slowmode") {
      const seconds = interaction.options.getInteger("seconds", true);
      await channel.setRateLimitPerUser(seconds, `Configurado por ${interaction.user.tag}`);
      await interaction.reply({ content: `Slowmode configurado a ${seconds} segundo(s).`, ephemeral: true });
    } else {
      const everyone = guild.roles.everyone;
      await channel.permissionOverwrites.edit(everyone, {
        SendMessages: command === "lock" ? false : null,
        AddReactions: command === "lock" ? false : null,
      });
      await interaction.reply({ content: command === "lock" ? "Canal bloqueado." : "Canal desbloqueado.", ephemeral: true });
    }
    await recordCase(guild, guild.id, interaction.user.id, command, `Canal #${channel.name}`);
    return true;
  }
  return false;
}

export async function handleModerationButton(interaction: ButtonInteraction): Promise<boolean> {
  if (!interaction.customId.startsWith("moderation:")) return false;
  if (interaction.customId === "moderation:cancel") {
    await interaction.update({ content: "Acción cancelada.", components: [] });
    return true;
  }
  if (interaction.customId.startsWith("moderation:purge:")) {
    const [, , amountText, targetId, channelId, actorId] = interaction.customId.split(":");
    const guild = interaction.guild;
    const amount = Number(amountText);
    if (!guild || !Number.isInteger(amount) || amount < 1 || amount > 100
      || !targetId || !channelId || actorId !== interaction.user.id || interaction.channelId !== channelId) {
      await interaction.reply({ content: "Esta confirmación no te pertenece o ya no es válida.", ephemeral: true });
      return true;
    }
    const actor = await guild.members.fetch(interaction.user.id);
    const config = await prisma.guildConfig.findUnique({ where: { guildId: guild.id } });
    if (!actor.permissions.has(PermissionFlagsBits.ManageMessages)
      && (!config || !hasConfiguredPermission(actor, config, PermissionFlagsBits.ManageMessages))) {
      await interaction.reply({ content: "No tienes permiso para borrar mensajes.", ephemeral: true });
      return true;
    }
    const bot = await guild.members.fetchMe();
    if (!bot.permissions.has(PermissionFlagsBits.ManageMessages)) {
      await interaction.reply({ content: "Al bot le falta el permiso Gestionar mensajes.", ephemeral: true });
      return true;
    }
    const channel = interaction.channel;
    if (!channel?.isTextBased() || !("bulkDelete" in channel)) {
      await interaction.reply({ content: "Este canal ya no permite borrar mensajes en lote.", ephemeral: true });
      return true;
    }
    await interaction.deferUpdate();
    const target = targetId === "-" ? null : targetId;
    const textChannel = channel as TextChannel;
    const deletedCount = await purgeMessages(textChannel, amount, target);
    await recordCase(
      guild,
      target ?? guild.id,
      interaction.user.id,
      "purge",
      `${deletedCount} mensajes eliminados en #${textChannel.name}.`,
    );
    await interaction.editReply({ content: `Se eliminaron ${deletedCount} mensaje(s).`, components: [] });
    return true;
  }
  const [, action, targetId, actorId] = interaction.customId.split(":");
  const guild = interaction.guild;
  if (action !== "clearwarnings" || !guild || actorId !== interaction.user.id || !targetId) {
    await interaction.reply({ content: "Esta confirmación no te pertenece o ya no es válida.", ephemeral: true });
    return true;
  }
  const actor = await guild.members.fetch(interaction.user.id);
  const config = await prisma.guildConfig.findUnique({ where: { guildId: guild.id } });
  if (!actor.permissions.has(PermissionFlagsBits.ModerateMembers)
    && (!config || !hasConfiguredPermission(actor, config, PermissionFlagsBits.ModerateMembers))) {
    await interaction.reply({ content: "No tienes permisos para borrar advertencias.", ephemeral: true });
    return true;
  }
  const removed = await prisma.warning.deleteMany({ where: { guildId: guild.id, userId: targetId } });
  await recordCase(
    guild,
    targetId,
    interaction.user.id,
    "warnings_cleared",
    `${removed.count} advertencia(s) eliminada(s).`,
  );
  await interaction.update({
    content: `Se eliminaron ${removed.count} advertencia(s) de <@${targetId}>.`,
    components: [],
  });
  return true;
}

async function purgeMessages(channel: TextChannel, amount: number, targetId: string | null): Promise<number> {
  const selected: Message[] = [];
  let before: string | undefined;
  for (let pageNumber = 0; pageNumber < 100 && selected.length < amount; pageNumber += 1) {
    const page = await channel.messages.fetch({ limit: 100, ...(before ? { before } : {}) });
    if (!page.size) break;
    const candidates = targetId
      ? page.filter((message) => message.author.id === targetId).values()
      : page.values();
    for (const message of candidates) {
      selected.push(message);
      if (selected.length >= amount) break;
    }
    before = page.last()?.id;
    if (!before || page.size < 100) break;
  }
  if (!selected.length) return 0;
  return (await channel.bulkDelete(selected, true)).size;
}

async function authorize(
  interaction: ChatInputCommandInteraction,
  permission: bigint,
  requireBotPermission = true,
): Promise<boolean> {
  if (!interaction.guild) return false;
  const actor = await interaction.guild.members.fetch(interaction.user.id);
  const config = await prisma.guildConfig.findUnique({ where: { guildId: interaction.guild.id } });
  if (!actor.permissions.has(permission) && (!config || !hasConfiguredPermission(actor, config, permission))) {
    await interaction.reply({ content: "No tienes permisos para ejecutar este comando.", ephemeral: true });
    return false;
  }
  const bot = requireBotPermission ? await interaction.guild.members.fetchMe() : null;
  if (bot && !bot.permissions.has(permission)) {
    await interaction.reply({ content: "Al bot le falta el permiso necesario para realizar esta acción.", ephemeral: true });
    return false;
  }
  return true;
}

async function validateHierarchy(
  interaction: ChatInputCommandInteraction,
  target: GuildMember,
): Promise<boolean> {
  const guild = interaction.guild;
  if (!guild) return false;
  const actor = await guild.members.fetch(interaction.user.id);
  if (!canModerateTarget(guild, actor, target)) {
    await interaction.reply({ content: "No puedes moderar a ese miembro por su jerarquía o tus permisos.", ephemeral: true });
    return false;
  }
  const bot = await guild.members.fetchMe();
  if (target.roles.highest.comparePositionTo(bot.roles.highest) >= 0) {
    await interaction.reply({ content: "El rol del miembro está por encima o al nivel del rol del bot.", ephemeral: true });
    return false;
  }
  return true;
}

async function recordCase(
  guild: Guild,
  userId: string,
  moderatorId: string,
  action: string,
  reason: string,
  durationMs?: bigint,
) {
  await prisma.guild.upsert({ where: { id: guild.id }, create: { id: guild.id }, update: {} });
  const entry = await prisma.moderationCase.create({
    data: { guildId: guild.id, userId, moderatorId, action, reason, ...(durationMs ? { durationMs } : {}) },
  });
  await writeAudit(guild, `moderation.${action}`, moderatorId, userId, { reason, caseId: entry.id });
  return entry;
}

function formatDate(value: Date): string {
  return `<t:${Math.floor(value.getTime() / 1000)}:f>`;
}

function escapeInline(value: string): string {
  return value.replace(/[`*_~|]/g, "\\$&").slice(0, 500);
}
