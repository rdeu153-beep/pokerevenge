import {
  EmbedBuilder,
  PermissionFlagsBits,
  type Client,
  type Guild,
  type GuildMember,
  type Message,
  type PartialGuildMember,
} from "discord.js";
import { prisma } from "../database/client.js";
import type { GuildConfig } from "@prisma/client";
import { awardMessageXp } from "../services/community.js";
import { isConfiguredStaff } from "../utils/permissions.js";
import { writeAudit } from "../utils/audit.js";
import { fetchIfExists } from "../utils/discord.js";
import { logger } from "../utils/logger.js";

type AutomodSettings = {
  inviteLinks?: boolean;
  antiSpam?: boolean;
  antiMentionSpam?: boolean;
  antiMassMention?: boolean;
  repeatedMessages?: boolean;
  raidDetection?: boolean;
  suspiciousAccounts?: boolean;
  raidThreshold?: number;
  minimumAccountAgeDays?: number;
  blockedWords?: string[];
  bypassRoleIds?: string[];
  maxMentions?: number;
  action?: "delete" | "timeout" | "log";
  timeoutMinutes?: number;
};

const recentMessages = new Map<string, number[]>();
const repeatedContent = new Map<string, { content: string; count: number; at: number }>();
const joinActivity = new Map<string, number[]>();
const automodCooldown = new Map<string, number>();
const configCache = new Map<string, { config: GuildConfig | null; expiresAt: number }>();
let lastMemoryCleanup = Date.now();

export function registerEvents(client: Client): void {
  client.on("guildMemberAdd", (member) => runEvent("member join", () => onMemberJoin(member)));
  client.on("guildMemberRemove", (member) => runEvent("member leave", () => onMemberLeave(member)));
  client.on("messageCreate", (message) => runEvent("message create", () => onMessage(message)));
  client.on("messageUpdate", (_oldMessage, newMessage) => runEvent("message update", async () => {
    if (!newMessage.guild || !newMessage.author || newMessage.author.bot) return;
    await logEvent(newMessage.guild, "message-edit", "Mensaje editado", [
      { name: "Autor", value: `<@${newMessage.author.id}>`, inline: true },
      { name: "Canal", value: `<#${newMessage.channelId}>`, inline: true },
      { name: "ID", value: newMessage.id, inline: true },
    ]);
  }));
  client.on("messageDelete", (message) => runEvent("message delete", async () => {
    if (!message.guild || message.author?.bot) return;
    await logEvent(message.guild, "message-delete", "Mensaje eliminado", [
      { name: "Autor", value: message.author ? `<@${message.author.id}>` : "Desconocido", inline: true },
      { name: "Canal", value: `<#${message.channelId}>`, inline: true },
      { name: "ID", value: message.id, inline: true },
    ]);
  }));
  client.on("guildMemberUpdate", (oldMember, newMember) => runEvent("member update", () => onMemberUpdate(oldMember, newMember)));
  client.on("voiceStateUpdate", (oldState, newState) => runEvent("voice state update", async () => {
    const guild = newState.guild;
    const member = newState.member ?? oldState.member;
    if (!member) return;
    const action = !oldState.channelId && newState.channelId ? "joined"
      : oldState.channelId && !newState.channelId ? "left"
        : oldState.channelId !== newState.channelId ? "switched" : "updated";
    await logEvent(guild, "voice", `Voice channel ${action}`, [
      { name: "Member", value: `<@${member.id}>`, inline: true },
      { name: "From", value: oldState.channelId ? `<#${oldState.channelId}>` : "—", inline: true },
      { name: "To", value: newState.channelId ? `<#${newState.channelId}>` : "—", inline: true },
    ]);
  }));
  client.on("channelCreate", (channel) => runEvent("channel create", async () => {
    if (channel.isDMBased()) return;
    await logEvent(channel.guild, "channels", "Canal creado", [
      { name: "Canal", value: `<#${channel.id}>`, inline: true },
      { name: "Tipo", value: String(channel.type), inline: true },
    ]);
  }));
  client.on("channelDelete", (channel) => runEvent("channel delete", async () => {
    if (channel.isDMBased()) return;
    await logEvent(channel.guild, "channels", "Canal eliminado", [
      { name: "Nombre", value: channel.name, inline: true },
      { name: "ID", value: channel.id, inline: true },
    ]);
  }));
  client.on("guildBanAdd", (ban) => runEvent("member ban", () =>
    logEvent(ban.guild, "member-bans", "Usuario baneado", [
      { name: "Usuario", value: `${ban.user.tag} (${ban.user.id})` },
      { name: "Motivo", value: ban.reason ?? "No indicado" },
    ])));
  client.on("guildBanRemove", (ban) => runEvent("member unban", () =>
    logEvent(ban.guild, "member-bans", "Usuario desbaneado", [
      { name: "Usuario", value: `${ban.user.tag} (${ban.user.id})` },
    ])));
}

async function onMessage(message: Message): Promise<void> {
  if (!message.guild || message.author.bot || message.webhookId) return;
  const isAutomodViolation = await applyAutomod(message);
  await Promise.all([
    isAutomodViolation ? Promise.resolve() : awardMessageXp(message.guild, message.author.id, message.channelId),
    logTicketMessage(message),
    logEvent(message.guild, "messages", "Mensaje enviado", [
      { name: "Autor", value: `<@${message.author.id}>`, inline: true },
      { name: "Canal", value: `<#${message.channelId}>`, inline: true },
      { name: "Longitud", value: String(message.content.length), inline: true },
    ]),
  ]);
}

async function applyAutomod(message: Message): Promise<boolean> {
  if (!message.guild || !message.member) return false;
  const config = await getGuildConfig(message.guild.id);
  if (!config) return false;
  const settings = parseAutomod(config.automodSettings);
  if (message.member.permissions.has(PermissionFlagsBits.Administrator)
    || isConfiguredStaff(message.member, config)
    || message.member.roles.cache.some((role) => settings.bypassRoleIds?.includes(role.id))) return false;

  const now = Date.now();
  const key = `${message.guild.id}:${message.author.id}`;
  let violation: string | null = null;
  const normalized = message.content.toLowerCase();
  if (settings.blockedWords?.some((word) => matchesBlockedWord(normalized, word))) {
    violation = "blocked_word";
  } else if (settings.inviteLinks && /(?:discord\.gg\/|discord(?:app)?\.com\/invite\/)[\w-]+/i.test(message.content)) {
    violation = "invite_link";
  } else if (settings.antiMentionSpam && message.mentions.users.size >= (settings.maxMentions ?? 5)) {
    violation = "mention_spam";
  } else if (settings.antiMassMention && (message.mentions.everyone || message.mentions.roles.size >= 3)) {
    violation = "mass_mention";
  } else if (settings.antiSpam) {
    const timestamps = (recentMessages.get(key) ?? []).filter((timestamp) => now - timestamp < 8000);
    timestamps.push(now);
    recentMessages.set(key, timestamps);
    if (timestamps.length >= 6) violation = "flood";
  }
  if (!violation && settings.repeatedMessages && message.content.length > 0) {
    const recent = repeatedContent.get(key);
    if (recent && recent.content === normalized && now - recent.at < 30_000) {
      recent.count += 1;
      recent.at = now;
      if (recent.count >= 3) violation = "repeated_message";
    } else {
      repeatedContent.set(key, { content: normalized, count: 1, at: now });
    }
  }
  if (now - lastMemoryCleanup > 60_000) {
    lastMemoryCleanup = now;
    for (const [entryKey, timestamps] of recentMessages) {
      const active = timestamps.filter((timestamp) => now - timestamp < 60_000);
      if (active.length) recentMessages.set(entryKey, active);
      else recentMessages.delete(entryKey);
    }
    for (const [entryKey, entry] of repeatedContent) {
      if (now - entry.at > 60_000) repeatedContent.delete(entryKey);
    }
    for (const [entryKey, timestamp] of automodCooldown) {
      if (now - timestamp > 60_000) automodCooldown.delete(entryKey);
    }
  }
  if (!violation) return false;
  const lastAction = automodCooldown.get(key) ?? 0;
  if (now - lastAction < 15_000) {
    if (settings.action !== "log") await deleteAutomodMessage(message);
    return true;
  }
  automodCooldown.set(key, now);
  await enforceAutomod(message, violation, settings);
  return true;
}

async function deleteAutomodMessage(message: Message): Promise<void> {
  await message.delete().catch((error: unknown) => {
    logger.warn({ err: error, guildId: message.guildId, messageId: message.id }, "Automod could not delete message");
  });
}

async function enforceAutomod(
  message: Message,
  violation: string,
  settings: AutomodSettings,
): Promise<void> {
  if (!message.guild || !message.member) return;
  const action = settings.action ?? "delete";
  if (action !== "log") await deleteAutomodMessage(message);
  if (action === "timeout" && message.member.moderatable) {
    await message.member.timeout((settings.timeoutMinutes ?? 10) * 60_000, `Automod: ${violation}`);
  }
  await prisma.guild.upsert({ where: { id: message.guild.id }, create: { id: message.guild.id }, update: {} });
  const entry = await prisma.moderationCase.create({
    data: {
      guildId: message.guild.id,
      userId: message.author.id,
      moderatorId: message.client.user?.id ?? "system",
      action: `automod_${violation}`,
      reason: `Automated rule: ${violation}`,
      metadata: { channelId: message.channelId, action },
    },
  });
  await writeAudit(message.guild, `automod.${violation}`, null, message.author.id, {
    caseId: entry.id,
    channelId: message.channelId,
    action,
  });
}

async function onMemberJoin(member: GuildMember): Promise<void> {
  const config = await getGuildConfig(member.guild.id);
  if (!config) return;
  const settings = parseAutomod(config.automodSettings);
  const now = Date.now();
  const joins = (joinActivity.get(member.guild.id) ?? []).filter((timestamp) => now - timestamp < 15_000);
  joins.push(now);
  joinActivity.set(member.guild.id, joins);
  for (const [guildId, timestamps] of joinActivity) {
    if (timestamps.every((timestamp) => now - timestamp >= 60_000)) joinActivity.delete(guildId);
  }
  if (settings.raidDetection && joins.length === (settings.raidThreshold ?? 10)) {
    await logEvent(member.guild, "moderation", "Posible raid detectada", [
      { name: "Ventana", value: `${joins.length} entradas en 15 segundos` },
      { name: "Miembro", value: `${member.user.tag} (${member.id})`, inline: true },
      { name: "Cuenta creada", value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>`, inline: true },
    ]);
  }
  const accountAgeDays = (now - member.user.createdTimestamp) / 86_400_000;
  if (settings.suspiciousAccounts && accountAgeDays < (settings.minimumAccountAgeDays ?? 7)) {
    await logEvent(member.guild, "moderation", "Cuenta nueva detectada", [
      { name: "Miembro", value: `${member.user.tag} (${member.id})`, inline: true },
      { name: "Antigüedad de cuenta", value: `${Math.max(0, Math.floor(accountAgeDays))} días`, inline: true },
    ]);
  }
  for (const roleId of config.autoRoleIds) {
    const role = await fetchIfExists(member.guild.roles.fetch(roleId));
    if (role?.editable) {
      await member.roles.add(role, "Configured automatic join role").catch((error: unknown) => {
        logger.error({ err: error, guildId: member.guild.id, memberId: member.id, roleId }, "Automatic role assignment failed");
      });
    }
  }
  if (config.welcomeChannelId) {
    const channel = await fetchIfExists(member.guild.channels.fetch(config.welcomeChannelId));
    if (channel?.isTextBased()) {
      await channel.send({
        embeds: [new EmbedBuilder().setColor(0x57f287).setTitle("¡Bienvenido!")
          .setDescription(fillPlaceholders(config.welcomeMessage ?? "¡Bienvenido/a {user} a **{server}**!", member))
          .setThumbnail(member.user.displayAvatarURL())
          .setFooter({ text: `Miembro #${member.guild.memberCount}` })
          .setTimestamp()],
        allowedMentions: { users: [member.id], roles: [], parse: [] },
      }).catch((error: unknown) => {
        logger.error({ err: error, guildId: member.guild.id, channelId: channel.id }, "Welcome message delivery failed");
      });
    }
  }
  await logEvent(member.guild, "member-join", "Nuevo miembro", [
    { name: "Miembro", value: `${member.user.tag} (${member.id})` },
    { name: "Cuenta creada", value: `<t:${Math.floor(member.user.createdTimestamp / 1000)}:R>` },
  ]);
}

async function onMemberLeave(member: GuildMember | PartialGuildMember): Promise<void> {
  const config = await getGuildConfig(member.guild.id);
  if (config?.leaveChannelId) {
    const channel = await fetchIfExists(member.guild.channels.fetch(config.leaveChannelId));
    if (channel?.isTextBased()) {
      await channel.send({
        content: fillPlaceholders(config.leaveMessage ?? "{username} ha salido de {server}.", member),
        allowedMentions: { parse: [] },
      }).catch((error: unknown) => {
        logger.error({ err: error, guildId: member.guild.id, channelId: channel.id }, "Leave message delivery failed");
      });
    }
  }
  const joinedAt = "joinedAt" in member ? member.joinedAt : null;
  await logEvent(member.guild, "member-leave", "Miembro salió", [
    { name: "Miembro", value: `${member.user.tag} (${member.id})` },
    { name: "Se unió", value: joinedAt ? `<t:${Math.floor(joinedAt.getTime() / 1000)}:R>` : "Desconocido" },
  ]);
}

async function onMemberUpdate(
  oldMember: GuildMember | PartialGuildMember,
  newMember: GuildMember | PartialGuildMember,
): Promise<void> {
  const changes: { name: string; value: string; inline?: boolean }[] = [];
  if (oldMember.nickname !== newMember.nickname) {
    changes.push({ name: "Apodo", value: `${oldMember.nickname ?? oldMember.user.username} → ${newMember.nickname ?? newMember.user.username}` });
  }
  const oldRoles = new Set(oldMember.roles.cache.keys());
  const newRoles = new Set(newMember.roles.cache.keys());
  const added = [...newRoles].filter((id) => !oldRoles.has(id));
  const removed = [...oldRoles].filter((id) => !newRoles.has(id));
  if (added.length) changes.push({ name: "Roles añadidos", value: added.map((id) => `<@&${id}>`).join(", ") });
  if (removed.length) changes.push({ name: "Roles retirados", value: removed.map((id) => `<@&${id}>`).join(", ") });
  if (changes.length) await logEvent(newMember.guild, "roles", "Cambios en miembro", [
    { name: "Miembro", value: `<@${newMember.id}>`, inline: true },
    ...changes,
  ]);
}

async function logEvent(
  guild: Guild,
  category: string,
  title: string,
  fields: { name: string; value: string; inline?: boolean }[],
): Promise<void> {
  const config = await getGuildConfig(guild.id);
  const channels = config?.logChannels as Record<string, string> | undefined;
  const channelId = channels?.[category];
  if (!channelId) return;
  const channel = await fetchIfExists(guild.channels.fetch(channelId));
  if (!channel?.isTextBased()) return;
  await channel.send({ embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle(title)
    .addFields(fields.slice(0, 25)).setTimestamp()] });
}

async function logTicketMessage(message: Message): Promise<void> {
  const { handleTicketMessage } = await import("../services/tickets.js");
  await handleTicketMessage(message);
}

function parseAutomod(value: unknown): AutomodSettings {
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const input = value as Record<string, unknown>;
  const action = input.action === "delete" || input.action === "timeout" || input.action === "log" ? input.action : undefined;
  return {
    inviteLinks: input.inviteLinks === true,
    antiSpam: input.antiSpam === true,
    antiMentionSpam: input.antiMentionSpam === true,
    antiMassMention: input.antiMassMention === true,
    repeatedMessages: input.repeatedMessages === true,
    raidDetection: input.raidDetection === true,
    suspiciousAccounts: input.suspiciousAccounts === true,
    blockedWords: Array.isArray(input.blockedWords)
      ? input.blockedWords.filter((word): word is string => typeof word === "string" && word.length > 0 && word.length <= 100).slice(0, 100)
      : [],
    bypassRoleIds: Array.isArray(input.bypassRoleIds)
      ? input.bypassRoleIds.filter((id): id is string => typeof id === "string" && /^\d{17,20}$/.test(id))
      : [],
    maxMentions: Number.isInteger(input.maxMentions) ? Math.min(20, Math.max(2, Number(input.maxMentions))) : undefined,
    raidThreshold: Number.isInteger(input.raidThreshold) ? Math.min(100, Math.max(3, Number(input.raidThreshold))) : undefined,
    minimumAccountAgeDays: Number.isInteger(input.minimumAccountAgeDays)
      ? Math.min(365, Math.max(1, Number(input.minimumAccountAgeDays)))
      : undefined,
    timeoutMinutes: Number.isInteger(input.timeoutMinutes) ? Math.min(10080, Math.max(1, Number(input.timeoutMinutes))) : undefined,
    action,
  };
}

function matchesBlockedWord(content: string, word: string): boolean {
  const escaped = word.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
  if (!escaped) return false;
  return new RegExp(`(^|[^\\p{L}\\p{N}_])${escaped}($|[^\\p{L}\\p{N}_])`, "iu").test(content);
}

async function getGuildConfig(guildId: string): Promise<GuildConfig | null> {
  const cached = configCache.get(guildId);
  if (cached && cached.expiresAt > Date.now()) return cached.config;
  const config = await prisma.guildConfig.findUnique({ where: { guildId } });
  configCache.set(guildId, { config, expiresAt: Date.now() + 30_000 });
  return config;
}

function fillPlaceholders(
  template: string,
  member: Pick<GuildMember, "id" | "user" | "guild">,
): string {
  return template
    .replaceAll("{user}", `<@${member.id}>`)
    .replaceAll("{username}", member.user.username)
    .replaceAll("{server}", member.guild.name)
    .replaceAll("{membercount}", String(member.guild.memberCount))
    .replaceAll("{userid}", member.id);
}

async function runEvent(name: string, operation: () => Promise<void>): Promise<void> {
  try {
    await operation();
  } catch (error) {
    logger.error({ err: error, event: name }, "Discord event handler failed");
  }
}
