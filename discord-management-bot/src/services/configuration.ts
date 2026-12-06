import {
  ActionRowBuilder,
  ChannelType,
  EmbedBuilder,
  ModalBuilder,
  PermissionFlagsBits,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
  type ChatInputCommandInteraction,
  type Guild,
  type ModalSubmitInteraction,
  type StringSelectMenuInteraction,
} from "discord.js";
import type { Prisma } from "@prisma/client";
import { prisma } from "../database/client.js";
import { writeAudit } from "../utils/audit.js";
import { fetchIfExists } from "../utils/discord.js";

const fields = [
  ["moderatorRoleIds", "Moderator role IDs"],
  ["administratorRoleIds", "Administrator role IDs"],
  ["staffRoleIds", "Staff role IDs"],
  ["ticketStaffRoleIds", "Ticket staff role IDs"],
  ["ticketCategories", "Ticket categories"],
  ["transcriptChannelId", "Transcript channel ID"],
  ["welcomeChannelId", "Welcome channel ID"],
  ["welcomeMessage", "Welcome message"],
  ["leaveChannelId", "Leave channel ID"],
  ["leaveMessage", "Leave message"],
  ["autoRoleIds", "Automatic role IDs"],
  ["suggestionChannelId", "Suggestion channel ID"],
  ["logChannels", "Log channels"],
  ["automodSettings", "Automod settings (JSON)"],
  ["levelingEnabled", "Leveling enabled (true/false)"],
  ["xpCooldownSeconds", "XP cooldown (seconds)"],
  ["maxOpenTickets", "Maximum open tickets per member"],
  ["ticketCooldownSeconds", "Ticket cooldown (seconds)"],
] as const;

type ConfigField = typeof fields[number][0];
const validFields = new Set<string>(fields.map(([name]) => name));

function isConfigField(value: string): value is ConfigField {
  return validFields.has(value);
}

export async function showSetup(interaction: ChatInputCommandInteraction): Promise<void> {
  if (!interaction.guild) {
    await interaction.reply({ content: "Este comando solo está disponible en servidores.", ephemeral: true });
    return;
  }
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
    await interaction.reply({ content: "Necesitas el permiso Gestionar servidor.", ephemeral: true });
    return;
  }
  await interaction.deferReply({ ephemeral: true });
  await ensureConfig(interaction.guild.id);
  const menu = new StringSelectMenuBuilder()
    .setCustomId("config:select")
    .setPlaceholder("Elige qué opción quieres configurar")
    .addOptions(fields.map(([value, label]) => ({ label, value })));
  await interaction.editReply({
    embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle("Configuración del servidor")
      .setDescription("Selecciona una opción. Los IDs de roles y canales se validan antes de guardarse.")],
    components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(menu)],
  });
}

export async function chooseConfigField(interaction: StringSelectMenuInteraction): Promise<void> {
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
    await interaction.reply({ content: "Necesitas el permiso Gestionar servidor.", ephemeral: true });
    return;
  }
  const field = interaction.values[0];
  if (!field || !isConfigField(field)) {
    await interaction.reply({ content: "Opción de configuración no válida.", ephemeral: true });
    return;
  }
  const label = fields.find(([name]) => name === field)?.[1] ?? field;
  const modal = new ModalBuilder()
    .setCustomId(`config:edit:${field}`)
    .setTitle(`Configurar ${label}`.slice(0, 45))
    .addComponents(new ActionRowBuilder<TextInputBuilder>().addComponents(
      new TextInputBuilder()
        .setCustomId("value")
        .setLabel(inputLabel(field).slice(0, 45))
        .setStyle(field.endsWith("Message") ? TextInputStyle.Paragraph : TextInputStyle.Short)
        .setRequired(!["transcriptChannelId", "welcomeChannelId", "leaveChannelId", "suggestionChannelId"].includes(field))
        .setMaxLength(1500),
    ));
  await interaction.showModal(modal);
}

export async function saveConfigField(interaction: ModalSubmitInteraction): Promise<void> {
  const field = interaction.customId.slice("config:edit:".length);
  const guild = interaction.guild;
  if (!isConfigField(field) || !guild) {
    await interaction.reply({ content: "No se pudo identificar la opción de configuración.", ephemeral: true });
    return;
  }
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
    await interaction.reply({ content: "Necesitas el permiso Gestionar servidor.", ephemeral: true });
    return;
  }
  await interaction.deferReply({ ephemeral: true });
  const value = interaction.fields.getTextInputValue("value").trim();
  const update = await parseValue(guild, field, value);
  if (!update.ok) {
    await interaction.editReply({ content: update.error });
    return;
  }
  await ensureConfig(guild.id);
  await prisma.guildConfig.update({
    where: { guildId: guild.id },
    data: update.data,
  });
  await writeAudit(guild, "configuration.updated", interaction.user.id, null, { field });
  await interaction.editReply({ content: "Configuración guardada." });
}

async function parseValue(
  guild: Guild,
  field: ConfigField,
  value: string,
): Promise<{ ok: true; data: Prisma.GuildConfigUpdateInput } | { ok: false; error: string }> {
  if (["moderatorRoleIds", "administratorRoleIds", "staffRoleIds", "ticketStaffRoleIds", "autoRoleIds"].includes(field)) {
    const ids = splitList(value);
    for (const id of ids) {
      const role = /^\d{17,20}$/.test(id)
        ? await fetchIfExists(guild.roles.fetch(id))
        : null;
      if (!role) {
        return { ok: false, error: `No se encontró el rol \`${id}\` en este servidor.` };
      }
      if (field === "autoRoleIds" && (!role.editable || role.id === guild.id)) {
        return { ok: false, error: `El bot no puede asignar el rol \`${role.name}\`.` };
      }
    }
    switch (field) {
      case "moderatorRoleIds": return { ok: true, data: { moderatorRoleIds: ids } };
      case "administratorRoleIds": return { ok: true, data: { administratorRoleIds: ids } };
      case "staffRoleIds": return { ok: true, data: { staffRoleIds: ids } };
      case "ticketStaffRoleIds": return { ok: true, data: { ticketStaffRoleIds: ids } };
      case "autoRoleIds": return { ok: true, data: { autoRoleIds: ids } };
    }
  }
  if (["transcriptChannelId", "welcomeChannelId", "leaveChannelId", "suggestionChannelId"].includes(field)) {
    if (!value) {
      switch (field) {
        case "transcriptChannelId": return { ok: true, data: { transcriptChannelId: null } };
        case "welcomeChannelId": return { ok: true, data: { welcomeChannelId: null } };
        case "leaveChannelId": return { ok: true, data: { leaveChannelId: null } };
        case "suggestionChannelId": return { ok: true, data: { suggestionChannelId: null } };
      }
    }
    const channel = /^\d{17,20}$/.test(value)
      ? await fetchIfExists(guild.channels.fetch(value))
      : null;
    if (!channel || (channel.type !== ChannelType.GuildText && channel.type !== ChannelType.GuildAnnouncement)) {
      return { ok: false, error: "Indica el ID de un canal de texto válido del servidor." };
    }
    switch (field) {
      case "transcriptChannelId": return { ok: true, data: { transcriptChannelId: value } };
      case "welcomeChannelId": return { ok: true, data: { welcomeChannelId: value } };
      case "leaveChannelId": return { ok: true, data: { leaveChannelId: value } };
      case "suggestionChannelId": return { ok: true, data: { suggestionChannelId: value } };
    }
  }
  if (field === "logChannels") {
    const entries = value.split(",").map((item) => item.trim()).filter(Boolean);
    const logs: Record<string, string> = {};
    for (const entry of entries) {
      const [name, id] = entry.split("=").map((part) => part.trim());
      if (!name || !id || !/^[a-z-]{2,30}$/.test(name) || !/^\d{17,20}$/.test(id)) {
        return { ok: false, error: "Formato esperado: `moderation=ID,server=ID`." };
      }
      const channel = await fetchIfExists(guild.channels.fetch(id));
      if (!channel || (channel.type !== ChannelType.GuildText && channel.type !== ChannelType.GuildAnnouncement)) {
        return { ok: false, error: `El canal ${id} no es un canal de texto válido.` };
      }
      logs[name] = id;
    }
    return { ok: true, data: { logChannels: logs } };
  }
  if (field === "ticketCategories") {
    const categories = value.split("\n").map((row) => row.trim()).filter(Boolean).map((row) => {
      const [name, ...description] = row.split("|");
      return { name: name?.trim() ?? "", description: description.join("|").trim() };
    });
    if (!categories.length || categories.length > 25
      || categories.some(({ name }) => name.length < 1 || name.length > 100)
      || new Set(categories.map(({ name }) => name.toLowerCase())).size !== categories.length) {
      return { ok: false, error: "Usa una categoría por línea, con formato `Nombre | descripción` (máximo 25)." };
    }
    return { ok: true, data: { ticketCategories: categories } };
  }
  if (field === "automodSettings") {
    try {
      const settings: unknown = JSON.parse(value);
      if (!settings || typeof settings !== "object" || Array.isArray(settings)) throw new Error("not an object");
      return { ok: true, data: { automodSettings: settings as Prisma.InputJsonObject } };
    } catch {
      return { ok: false, error: "Automod debe ser un objeto JSON válido, por ejemplo `{\"inviteLinks\":true,\"blockedWords\":[\"spam\"]}`." };
    }
  }
  if (field === "levelingEnabled") {
    if (value !== "true" && value !== "false") return { ok: false, error: "Escribe `true` o `false`." };
    return { ok: true, data: { levelingEnabled: value === "true" } };
  }
  if (["xpCooldownSeconds", "maxOpenTickets", "ticketCooldownSeconds"].includes(field)) {
    const number = Number(value);
    const min = field === "maxOpenTickets" ? 1 : 0;
    const max = field === "maxOpenTickets" ? 25 : 86400;
    if (!Number.isInteger(number) || number < min || number > max) {
      return { ok: false, error: `El valor debe ser un número entero entre ${min} y ${max}.` };
    }
    if (field === "xpCooldownSeconds") return { ok: true, data: { xpCooldownSeconds: number } };
    if (field === "maxOpenTickets") return { ok: true, data: { maxOpenTickets: number } };
    return { ok: true, data: { ticketCooldownSeconds: number } };
  }
  if (field === "welcomeMessage" || field === "leaveMessage") {
    return field === "welcomeMessage"
      ? { ok: true, data: { welcomeMessage: value || null } }
      : { ok: true, data: { leaveMessage: value || null } };
  }
  return { ok: false, error: "Opción de configuración no compatible." };
}

async function ensureConfig(guildId: string): Promise<void> {
  await prisma.guild.upsert({ where: { id: guildId }, create: { id: guildId }, update: {} });
  await prisma.guildConfig.upsert({ where: { guildId }, create: { guildId }, update: {} });
}

function splitList(value: string): string[] {
  return [...new Set(value.split(",").map((item) => item.trim()).filter(Boolean))];
}

function inputLabel(field: ConfigField): string {
  if (field.endsWith("RoleIds")) return "IDs separados por comas";
  if (field === "autoRoleIds") return "IDs de roles separados por comas";
  if (field === "ticketCategories") return "Una categoría por línea: Nombre | descripción";
  if (field === "logChannels") return "Formato: moderation=ID,server=ID";
  if (field === "automodSettings") return "JSON de configuración de automod";
  if (field.endsWith("ChannelId")) return "ID del canal (vacío para desactivar)";
  if (field.endsWith("Message")) return "Texto; variables: {user}, {username}, {server}, {membercount}, {userid}";
  return "Valor";
}
