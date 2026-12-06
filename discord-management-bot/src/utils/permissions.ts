import {
  PermissionFlagsBits,
  type Guild,
  type GuildMember,
} from "discord.js";
import type { GuildConfig } from "@prisma/client";

export function isConfiguredStaff(member: GuildMember, config: GuildConfig): boolean {
  return member.permissions.has(PermissionFlagsBits.Administrator)
    || member.roles.cache.some((role) => config.staffRoleIds.includes(role.id)
      || config.moderatorRoleIds.includes(role.id)
      || config.administratorRoleIds.includes(role.id));
}

export function isTicketStaff(member: GuildMember, config: GuildConfig): boolean {
  return isConfiguredStaff(member, config)
    || member.roles.cache.some((role) => config.ticketStaffRoleIds.includes(role.id));
}

export function hasConfiguredPermission(
  member: GuildMember,
  config: GuildConfig,
  permission: bigint,
): boolean {
  if (member.permissions.has(PermissionFlagsBits.Administrator) || member.permissions.has(permission)) return true;
  const isAdministratorPermission = permission === PermissionFlagsBits.ManageGuild
    || permission === PermissionFlagsBits.ManageRoles
    || permission === PermissionFlagsBits.ManageChannels;
  const isModeratorPermission = permission === PermissionFlagsBits.ModerateMembers
    || permission === PermissionFlagsBits.KickMembers
    || permission === PermissionFlagsBits.BanMembers
    || permission === PermissionFlagsBits.ManageMessages
    || permission === PermissionFlagsBits.ManageNicknames;
  const allowedRoles = isAdministratorPermission
    ? config.administratorRoleIds
    : isModeratorPermission
      ? [...config.administratorRoleIds, ...config.moderatorRoleIds]
      : [...config.administratorRoleIds, ...config.moderatorRoleIds, ...config.staffRoleIds];
  return member.roles.cache.some((role) => allowedRoles.includes(role.id));
}

export function canModerateTarget(
  guild: Guild,
  actor: GuildMember,
  target: GuildMember,
): boolean {
  if (actor.id === target.id || target.id === guild.ownerId) return false;
  return actor.id === guild.ownerId
    || target.roles.highest.comparePositionTo(actor.roles.highest) < 0;
}
