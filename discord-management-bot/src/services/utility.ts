import {
  EmbedBuilder,
  PermissionFlagsBits,
  type ChatInputCommandInteraction,
} from "discord.js";
import { prisma } from "../database/client.js";
import { isConfiguredStaff } from "../utils/permissions.js";
import { writeAudit } from "../utils/audit.js";
import { logger } from "../utils/logger.js";
import { fetchIfExists } from "../utils/discord.js";

export async function handleUtilityCommand(interaction: ChatInputCommandInteraction): Promise<boolean> {
  if (!interaction.guild) return false;
  const guild = interaction.guild;

  if (interaction.commandName === "serverinfo") {
    const owner = await guild.fetchOwner();
    const channels = guild.channels.cache;
    await interaction.reply({
      embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle(guild.name)
        .setThumbnail(guild.iconURL())
        .addFields(
          { name: "ID", value: guild.id, inline: true },
          { name: "Propietario", value: `${owner.user.tag}`, inline: true },
          { name: "Miembros", value: String(guild.memberCount), inline: true },
          { name: "Canales", value: String(channels.size), inline: true },
          { name: "Roles", value: String(guild.roles.cache.size), inline: true },
          { name: "Creado", value: `<t:${Math.floor(guild.createdTimestamp / 1000)}:D>`, inline: true },
        ).setTimestamp()],
    });
    return true;
  }

  if (interaction.commandName === "userinfo") {
    const user = interaction.options.getUser("user") ?? interaction.user;
    const member = await fetchIfExists(guild.members.fetch(user.id));
    const roleList = member?.roles.cache
      .filter((role) => role.id !== guild.id)
      .sort((a, b) => b.position - a.position)
      .first(15)
      .map((role) => `<@&${role.id}>`).join(", ");
    await interaction.reply({
      embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle(`Usuario · ${user.tag}`)
        .setThumbnail(user.displayAvatarURL({ size: 512 }))
        .addFields(
          { name: "ID", value: user.id, inline: true },
          { name: "Cuenta creada", value: `<t:${Math.floor(user.createdTimestamp / 1000)}:F>`, inline: true },
          { name: "Se unió", value: member?.joinedAt ? `<t:${Math.floor(member.joinedAt.getTime() / 1000)}:F>` : "No es miembro", inline: true },
          { name: "Roles", value: roleList || "Ninguno" },
        )],
    });
    return true;
  }

  if (interaction.commandName === "avatar") {
    const user = interaction.options.getUser("user") ?? interaction.user;
    await interaction.reply({
      embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle(`Avatar · ${user.tag}`)
        .setImage(user.displayAvatarURL({ size: 1024 }))],
    });
    return true;
  }

  if (interaction.commandName === "roleinfo") {
    const selectedRole = interaction.options.getRole("role", true);
    const role = await fetchIfExists(guild.roles.fetch(selectedRole.id));
    if (!role) {
      await interaction.reply({ content: "Ese rol ya no está disponible en el servidor.", ephemeral: true });
      return true;
    }
    await interaction.reply({
      embeds: [new EmbedBuilder().setColor(role.color || 0x5865f2).setTitle(`Rol · ${role.name}`)
        .addFields(
          { name: "ID", value: role.id, inline: true },
          { name: "Posición", value: String(role.position), inline: true },
          { name: "Miembros en caché", value: String(role.members.size), inline: true },
          { name: "Mencionable", value: role.mentionable ? "Sí" : "No", inline: true },
          { name: "Administrado por integración", value: role.managed ? "Sí" : "No", inline: true },
          { name: "Creado", value: `<t:${Math.floor(role.createdTimestamp / 1000)}:D>`, inline: true },
        )],
    });
    return true;
  }

  if (interaction.commandName === "channelinfo") {
    const selectedChannel = interaction.options.getChannel("channel") ?? interaction.channel;
    const channel = selectedChannel ? await fetchIfExists(guild.channels.fetch(selectedChannel.id)) : null;
    if (!channel || !("name" in channel)) {
      await interaction.reply({ content: "No se pudo obtener el canal.", ephemeral: true });
      return true;
    }
    await interaction.reply({
      embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle(`Canal · ${channel.name}`)
        .addFields(
          { name: "ID", value: channel.id, inline: true },
          { name: "Tipo", value: String(channel.type), inline: true },
          { name: "Creado", value: channel.createdTimestamp
            ? `<t:${Math.floor(channel.createdTimestamp / 1000)}:D>`
            : "Desconocido", inline: true },
        )],
    });
    return true;
  }

  if (interaction.commandName === "botinfo") {
    let databaseStatus = "Disponible";
    try {
      await prisma.$queryRaw`SELECT 1`;
    } catch (error) {
      logger.warn({ err: error }, "Database health check failed");
      databaseStatus = "No disponible";
    }
    const uptime = interaction.client.uptime ? Math.floor(interaction.client.uptime / 1000) : 0;
    await interaction.reply({
      embeds: [new EmbedBuilder().setColor(databaseStatus === "Disponible" ? 0x57f287 : 0xed4245)
        .setTitle("Estado del bot")
        .setThumbnail(interaction.client.user?.displayAvatarURL() ?? null)
        .addFields(
          { name: "Uptime", value: `${Math.floor(uptime / 86400)}d ${Math.floor((uptime % 86400) / 3600)}h ${Math.floor((uptime % 3600) / 60)}m`, inline: true },
          { name: "Ping", value: `${interaction.client.ws.ping} ms`, inline: true },
          { name: "Base de datos", value: databaseStatus, inline: true },
          { name: "Memoria RSS", value: `${Math.round(process.memoryUsage().rss / 1024 / 1024)} MB`, inline: true },
          { name: "Servidores", value: String(interaction.client.guilds.cache.size), inline: true },
        )],
    });
    return true;
  }

  if (interaction.commandName === "staffnote-add" || interaction.commandName === "staffnotes") {
    const actor = await guild.members.fetch(interaction.user.id);
    const config = await prisma.guildConfig.findUnique({ where: { guildId: guild.id } });
    if (!actor.permissions.has(PermissionFlagsBits.ManageGuild)
      && (!config || !isConfiguredStaff(actor, config))) {
      await interaction.reply({ content: "Solo el equipo autorizado puede gestionar notas de staff.", ephemeral: true });
      return true;
    }
    const target = interaction.options.getUser("user", true);
    const targetMember = await fetchIfExists(guild.members.fetch(target.id));
    const configuredStaff = Boolean(targetMember && config && isConfiguredStaff(targetMember, config));
    if (!configuredStaff) {
      await interaction.reply({ content: "El usuario debe ser miembro de un rol de staff configurado.", ephemeral: true });
      return true;
    }
    if (interaction.commandName === "staffnote-add") {
      const note = interaction.options.getString("note", true);
      await prisma.guild.upsert({ where: { id: guild.id }, create: { id: guild.id }, update: {} });
      const created = await prisma.staffNote.create({
        data: { guildId: guild.id, staffUserId: target.id, authorId: interaction.user.id, note },
      });
      await writeAudit(guild, "staff.note_added", interaction.user.id, target.id, { noteId: created.id });
      await interaction.reply({ content: `Nota privada añadida para ${target}.`, ephemeral: true });
    } else {
      const notes = await prisma.staffNote.findMany({
        where: { guildId: guild.id, staffUserId: target.id },
        orderBy: { createdAt: "desc" },
        take: 10,
      });
      await interaction.reply({
        embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle(`Notas de staff · ${target.tag}`)
          .setDescription(notes.length
            ? notes.map((note) => `**${note.createdAt.toLocaleDateString()}** · <@${note.authorId}>\n${note.note}`).join("\n\n").slice(0, 3900)
            : "No hay notas.")],
        ephemeral: true,
      });
    }
    return true;
  }

  if (["staff", "staffinfo", "staffstats", "staff-leave", "staff-return", "staffnote-remove"].includes(interaction.commandName)) {
    const actor = await guild.members.fetch(interaction.user.id);
    const config = await prisma.guildConfig.findUnique({ where: { guildId: guild.id } });
    const allowed = actor.permissions.has(PermissionFlagsBits.ManageGuild)
      || Boolean(config && isConfiguredStaff(actor, config));
    if (!allowed) {
      await interaction.reply({ content: "Solo el equipo autorizado puede usar este comando.", ephemeral: true });
      return true;
    }

    if (interaction.commandName === "staff-leave" || interaction.commandName === "staff-return") {
      const state = interaction.commandName === "staff-leave" ? "leave" : "return";
      await prisma.guild.upsert({ where: { id: guild.id }, create: { id: guild.id }, update: {} });
      await prisma.staffActivity.create({
        data: {
          guildId: guild.id,
          userId: interaction.user.id,
          activity: `availability.${state}`,
          reference: interaction.options.getString("reason"),
        },
      });
      await interaction.reply({ content: state === "leave" ? "Tu estado ahora es: de permiso." : "Tu estado ahora es: disponible.", ephemeral: true });
      return true;
    }

    if (interaction.commandName === "staffnote-remove") {
      const note = await prisma.staffNote.findFirst({
        where: { id: interaction.options.getInteger("id", true), guildId: guild.id },
      });
      if (!note) {
        await interaction.reply({ content: "No se encontró esa nota.", ephemeral: true });
        return true;
      }
      await prisma.staffNote.delete({ where: { id: note.id } });
      await writeAudit(guild, "staff.note_removed", interaction.user.id, note.staffUserId, { noteId: note.id });
      await interaction.reply({ content: `Nota #${note.id} eliminada.`, ephemeral: true });
      return true;
    }

    const target = interaction.options.getUser("user");
    if (interaction.commandName === "staffinfo") {
      const user = target ?? interaction.user;
      const targetMember = await fetchIfExists(guild.members.fetch(user.id));
      if (!targetMember || !config || !isConfiguredStaff(targetMember, config)) {
        await interaction.reply({ content: "El usuario no pertenece al staff configurado.", ephemeral: true });
        return true;
      }
      const [notes, activities, cases, claimedTickets] = await Promise.all([
        prisma.staffNote.count({ where: { guildId: guild.id, staffUserId: user.id } }),
        prisma.staffActivity.findMany({
          where: { guildId: guild.id, userId: user.id, activity: { startsWith: "availability." } },
          orderBy: { createdAt: "desc" },
          take: 1,
        }),
        prisma.moderationCase.count({ where: { guildId: guild.id, moderatorId: user.id } }),
        prisma.ticket.count({ where: { guildId: guild.id, claimedById: user.id } }),
      ]);
      const status = activities[0]?.activity === "availability.leave" ? "De permiso" : "Disponible";
      await interaction.reply({
        embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle(`Staff · ${user.tag}`)
          .addFields(
            { name: "Estado", value: status, inline: true },
            { name: "Casos de moderación", value: String(cases), inline: true },
            { name: "Tickets reclamados", value: String(claimedTickets), inline: true },
            { name: "Notas privadas", value: String(notes), inline: true },
          )],
        ephemeral: true,
      });
      return true;
    }

    if (interaction.commandName === "staffstats") {
      const [moderators, ticketClaims] = await Promise.all([
        prisma.moderationCase.groupBy({
          by: ["moderatorId"],
          where: { guildId: guild.id },
          _count: { _all: true },
          orderBy: { _count: { moderatorId: "desc" } },
          take: 10,
        }),
        prisma.staffActivity.groupBy({
          by: ["userId"],
          where: { guildId: guild.id, activity: "ticket.claim" },
          _count: { _all: true },
          orderBy: { _count: { userId: "desc" } },
          take: 10,
        }),
      ]);
      await interaction.reply({
        embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle("Actividad del equipo")
          .addFields(
            { name: "Moderación", value: moderators.map((item) => `<@${item.moderatorId}> · ${item._count._all}`).join("\n") || "Sin actividad" },
            { name: "Tickets reclamados", value: ticketClaims.map((item) => `<@${item.userId}> · ${item._count._all}`).join("\n") || "Sin actividad" },
          )],
        ephemeral: true,
      });
      return true;
    }

    const [moderators, openTickets, onLeave] = await Promise.all([
      config?.moderatorRoleIds.length
        ? guild.roles.cache.filter((role) => config.moderatorRoleIds.includes(role.id))
        : Promise.resolve(null),
      prisma.ticket.count({ where: { guildId: guild.id, status: "open" } }),
      prisma.staffActivity.findMany({
        where: { guildId: guild.id, activity: { startsWith: "availability." } },
        orderBy: { createdAt: "desc" },
        distinct: ["userId"],
      }),
    ]);
    const away = new Set(onLeave.filter((item) => item.activity === "availability.leave").map((item) => item.userId));
    const staffRoles = config?.staffRoleIds ?? [];
    const roleMentions = [...staffRoles, ...(config?.moderatorRoleIds ?? []), ...(config?.administratorRoleIds ?? [])]
      .map((roleId) => guild.roles.cache.get(roleId))
      .filter((role): role is NonNullable<typeof role> => Boolean(role));
    const description = roleMentions.length
      ? roleMentions.map((role) => `${role.name}: ${role.members.size} miembros`).join("\n")
      : moderators ? moderators.map((role) => `${role.name}: ${role.members.size} miembros`).join("\n") : "Configura los roles del equipo con `/setup`.";
    await interaction.reply({
      embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle("Panel de staff")
        .setDescription(`${description}\n\nTickets abiertos: **${openTickets}**\nStaff de permiso: **${away.size}**`)],
      ephemeral: true,
    });
    return true;
  }
  return false;
}
