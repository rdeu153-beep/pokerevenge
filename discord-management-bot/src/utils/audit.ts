import { EmbedBuilder, type Guild } from "discord.js";
import type { Prisma } from "@prisma/client";
import { prisma } from "../database/client.js";
import { fetchIfExists } from "./discord.js";

export async function writeAudit(
  guild: Guild,
  action: string,
  actorId: string | null,
  targetId: string | null,
  details: Prisma.InputJsonObject = {},
): Promise<void> {
  await prisma.guild.upsert({
    where: { id: guild.id },
    create: { id: guild.id },
    update: {},
  });
  await prisma.auditLog.create({
    data: { guildId: guild.id, action, actorId, targetId, details },
  });

  const config = await prisma.guildConfig.findUnique({ where: { guildId: guild.id } });
  const logs = config?.logChannels as Record<string, string> | undefined;
  const category = action.split(".", 1)[0] ?? "server";
  const channelId = logs?.[category]
    ?? (category === "automod" ? logs?.moderation : undefined)
    ?? logs?.server;
  if (!channelId) return;
  const channel = await fetchIfExists(guild.channels.fetch(channelId));
  if (!channel?.isTextBased()) return;
  const embed = new EmbedBuilder()
    .setColor(0x5865f2)
    .setTitle(action)
    .setTimestamp()
    .addFields(
      { name: "Actor", value: actorId ? `<@${actorId}>` : "System", inline: true },
      { name: "Target", value: targetId ? `<@${targetId}>` : "—", inline: true },
      { name: "Details", value: truncate(JSON.stringify(details), 1000) || "—" },
    );
  await channel.send({ embeds: [embed] });
}

function truncate(value: string, limit: number): string {
  return value.length > limit ? `${value.slice(0, limit - 1)}…` : value;
}
