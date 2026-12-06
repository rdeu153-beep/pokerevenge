import {
  ActionRowBuilder,
  AttachmentBuilder,
  ButtonBuilder,
  ButtonStyle,
  ChannelType,
  EmbedBuilder,
  ModalBuilder,
  PermissionFlagsBits,
  StringSelectMenuBuilder,
  TextInputBuilder,
  TextInputStyle,
  type ButtonInteraction,
  type Client,
  type Guild,
  type ModalSubmitInteraction,
  type StringSelectMenuInteraction,
  type TextChannel,
} from "discord.js";
import { randomUUID } from "node:crypto";
import { prisma } from "../database/client.js";
import { isTicketStaff } from "../utils/permissions.js";
import { writeAudit } from "../utils/audit.js";
import { logger } from "../utils/logger.js";
import { fetchIfExists, sendDmIfPossible } from "../utils/discord.js";

type TicketCategory = { name: string; description?: string };

export async function beginTicket(interaction: StringSelectMenuInteraction): Promise<void> {
  const category = interaction.values[0];
  if (!category || !interaction.guild) {
    await interaction.reply({ content: "No se pudo identificar la categoría.", ephemeral: true });
    return;
  }
  const modal = new ModalBuilder()
    .setCustomId(`ticket:create:${encodeURIComponent(category)}`)
    .setTitle(`Nuevo ticket · ${category.slice(0, 30)}`)
    .addComponents(
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder().setCustomId("subject").setLabel("Asunto")
          .setStyle(TextInputStyle.Short).setRequired(true).setMaxLength(100),
      ),
      new ActionRowBuilder<TextInputBuilder>().addComponents(
        new TextInputBuilder().setCustomId("details").setLabel("¿En qué podemos ayudarte?")
          .setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(1500),
      ),
    );
  await interaction.showModal(modal);
}

export async function postTicketPanel(
  interaction: import("discord.js").ChatInputCommandInteraction,
): Promise<void> {
  if (!interaction.guild || !interaction.channel?.isTextBased() || !("send" in interaction.channel)) {
    await interaction.reply({ content: "Usa este comando en un canal de texto del servidor.", ephemeral: true });
    return;
  }
  if (!interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild)) {
    await interaction.reply({ content: "Necesitas el permiso Gestionar servidor.", ephemeral: true });
    return;
  }
  await interaction.deferReply({ ephemeral: true });
  const config = await getConfig(interaction.guild.id);
  const configured = readCategories(config.ticketCategories);
  const categories = configured.length ? configured : [
    { name: "General Support", description: "Preguntas generales" },
    { name: "Technical Support", description: "Ayuda técnica" },
    { name: "Reports", description: "Informar de un problema" },
    { name: "Appeals", description: "Apelar una sanción" },
    { name: "Purchases / Payments", description: "Compras y pagos" },
    { name: "Staff Applications", description: "Solicitudes para el equipo" },
    { name: "Other", description: "Otros temas" },
  ];
  const menu = new StringSelectMenuBuilder()
    .setCustomId("ticket:create-category")
    .setPlaceholder("Selecciona una categoría")
    .addOptions(categories.slice(0, 25).map((category, index) => ({
      label: category.name.slice(0, 100),
      description: (category.description || "Crear un ticket").slice(0, 100),
      value: category.name.slice(0, 100) || `category-${index}`,
    })));
  await interaction.channel.send({
    embeds: [new EmbedBuilder().setColor(0x5865f2).setTitle("Centro de soporte")
      .setDescription("Selecciona la categoría adecuada y completa el formulario para abrir un ticket.")],
    components: [new ActionRowBuilder<StringSelectMenuBuilder>().addComponents(menu)],
  });
  await interaction.editReply({ content: "Panel de tickets publicado." });
}

export async function createTicket(interaction: ModalSubmitInteraction): Promise<void> {
  const guild = interaction.guild;
  if (!guild) {
    await interaction.reply({ content: "Los tickets solo se pueden crear en un servidor.", ephemeral: true });
    return;
  }

  await interaction.deferReply({ ephemeral: true });
  const categoryName = decodeURIComponent(interaction.customId.slice("ticket:create:".length));
  const config = await getConfig(guild.id);
  const categories = readCategories(config.ticketCategories);
  if (categories.length && !categories.some((category) => category.name === categoryName)) {
    await interaction.editReply({ content: "Esa categoría ya no está disponible. Vuelve a abrir el panel." });
    return;
  }
  const pendingChannelId = `pending-${randomUUID()}`;
  const reservation = await prisma.$transaction(async (transaction) => {
    const lockKey = `${guild.id}:${interaction.user.id}`;
    await transaction.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${lockKey}, 0))`;
    const openCount = await transaction.ticket.count({
      where: { guildId: guild.id, ownerId: interaction.user.id, status: "open" },
    });
    if (openCount >= config.maxOpenTickets) return { error: "limit" as const };
    if (config.ticketCooldownSeconds > 0) {
      const recent = await transaction.ticket.findFirst({
        where: {
          guildId: guild.id,
          ownerId: interaction.user.id,
          createdAt: { gte: new Date(Date.now() - config.ticketCooldownSeconds * 1000) },
        },
      });
      if (recent) return { error: "cooldown" as const };
    }
    const ticket = await transaction.ticket.create({
      data: {
        guildId: guild.id,
        channelId: pendingChannelId,
        ownerId: interaction.user.id,
        category: categoryName,
        subject: interaction.fields.getTextInputValue("subject"),
      },
    });
    return { ticket };
  });
  if ("error" in reservation) {
    await interaction.editReply({
      content: reservation.error === "limit"
        ? `Has alcanzado el límite de ${config.maxOpenTickets} tickets abiertos.`
        : "Espera un poco antes de crear otro ticket.",
    });
    return;
  }
  const { ticket } = reservation;

  let createdChannel: TextChannel | null = null;
  try {
    const botMember = await guild.members.fetchMe();
    const channel = await guild.channels.create({
      name: `ticket-${ticket.id}-${slug(interaction.user.username)}`.slice(0, 100),
      type: ChannelType.GuildText,
      permissionOverwrites: [
        { id: guild.roles.everyone.id, deny: [PermissionFlagsBits.ViewChannel] },
        {
          id: interaction.user.id,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory],
        },
        {
          id: botMember.id,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory,
            PermissionFlagsBits.ManageChannels, PermissionFlagsBits.AttachFiles, PermissionFlagsBits.EmbedLinks],
        },
        ...config.ticketStaffRoleIds.map((id) => ({
          id,
          allow: [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.ReadMessageHistory],
        })),
      ],
    });
    createdChannel = channel;
    await prisma.ticket.update({ where: { id: ticket.id }, data: { channelId: channel.id } });
    await channel.send({
      content: `<@${interaction.user.id}>`,
      embeds: [new EmbedBuilder()
        .setColor(0x5865f2)
        .setTitle(`Ticket #${ticket.id} · ${categoryName}`)
        .setDescription(interaction.fields.getTextInputValue("details"))
        .addFields({ name: "Asunto", value: ticket.subject ?? "—" })
        .setFooter({ text: `Abierto por ${interaction.user.tag}` })
        .setTimestamp()],
      components: [ticketControls(ticket.id)],
    });
    await prisma.ticketMessage.create({
      data: {
        ticketId: ticket.id,
        messageId: `opening-${ticket.id}`,
        authorId: interaction.user.id,
        content: interaction.fields.getTextInputValue("details"),
      },
    });
    await writeAudit(guild, "ticket.created", interaction.user.id, interaction.user.id, {
      ticketId: ticket.id,
      category: categoryName,
      channelId: channel.id,
    });
    await interaction.editReply({ content: `Tu ticket está listo: ${channel}` });
  } catch (error) {
    if (createdChannel) {
      const channelToDelete = createdChannel;
      await channelToDelete.delete("Ticket setup failed").catch((cleanupError: unknown) => {
        logger.error({ err: cleanupError, ticketId: ticket.id, channelId: channelToDelete.id }, "Ticket channel rollback failed");
      });
    }
    await prisma.ticket.delete({ where: { id: ticket.id } }).catch((cleanupError: unknown) => {
      logger.error({ err: cleanupError, ticketId: ticket.id }, "Ticket record rollback failed");
    });
    throw error;
  }
}

export async function handleTicketCommand(
  interaction: import("discord.js").ChatInputCommandInteraction,
  action: string,
): Promise<void> {
  const channel = interaction.channel;
  const guild = interaction.guild;
  if (!guild || !channel || channel.type !== ChannelType.GuildText) {
    await interaction.reply({ content: "Este comando debe usarse dentro de un canal de ticket.", ephemeral: true });
    return;
  }
  const isCloseAction = action === "close";
  if (isCloseAction) await interaction.deferReply();
  const respondToCloseError = async (content: string): Promise<void> => {
    await interaction.deleteReply();
    await interaction.followUp({ content, ephemeral: true });
  };
  const ticket = await prisma.ticket.findUnique({ where: { channelId: channel.id } });
  if (!ticket) {
    if (isCloseAction) await respondToCloseError("Este canal no está asociado a un ticket.");
    else await interaction.reply({ content: "Este canal no está asociado a un ticket.", ephemeral: true });
    return;
  }
  const config = await getConfig(guild.id);
  const actor = await guild.members.fetch(interaction.user.id);
  const isStaff = isTicketStaff(actor, config);

  switch (action) {
    case "claim": {
      if (!isStaff) return deny(interaction);
      if (ticket.status !== "open") return reply(interaction, "Solo se pueden reclamar tickets abiertos.");
      await prisma.ticket.update({ where: { id: ticket.id }, data: { claimedById: interaction.user.id } });
      await prisma.staffActivity.create({
        data: { guildId: guild.id, userId: interaction.user.id, activity: "ticket.claim", reference: String(ticket.id) },
      });
      await reply(interaction, `Ticket #${ticket.id} asignado a ${interaction.user}.`);
      break;
    }
    case "unclaim": {
      if (!isStaff || (ticket.claimedById !== interaction.user.id && !interaction.memberPermissions?.has(PermissionFlagsBits.ManageGuild))) {
        return deny(interaction);
      }
      await prisma.ticket.update({ where: { id: ticket.id }, data: { claimedById: null } });
      await reply(interaction, `Se quitó la asignación del ticket #${ticket.id}.`);
      break;
    }
    case "close":
      if (!isStaff && ticket.ownerId !== interaction.user.id) {
        await respondToCloseError("No tienes permisos para hacer esto.");
        return;
      }
      if (ticket.status !== "open") {
        await respondToCloseError("Este ticket ya está cerrado.");
        return;
      }
      await closeTicket(guild, channel as TextChannel, ticket.id, interaction.user.id);
      await interaction.editReply({ content: `Ticket #${ticket.id} cerrado. Se ha generado el transcript.` });
      break;
    case "reopen":
      if (!isStaff) return deny(interaction);
      if (ticket.status !== "closed") return reply(interaction, "Este ticket no está cerrado.");
      await prisma.ticket.update({
        where: { id: ticket.id },
        data: { status: "open", closedAt: null, resolvedAt: null, firstResponseAt: null },
      });
      await (channel as TextChannel).permissionOverwrites.edit(ticket.ownerId, {
        ViewChannel: true, SendMessages: true, ReadMessageHistory: true,
      });
      await reply(interaction, `Ticket #${ticket.id} reabierto.`);
      break;
    case "delete":
      if (!isStaff) return deny(interaction);
      await interaction.reply({
        content: `¿Seguro que quieres eliminar el ticket #${ticket.id}? Esta acción no se puede deshacer.`,
        ephemeral: true,
        components: [deleteConfirmation(ticket.id)],
      });
      break;
    case "add":
    case "remove": {
      if (!isStaff) return deny(interaction);
      const target = interaction.options.getUser("user", true);
      if (action === "remove" && target.id === ticket.ownerId) {
        await reply(interaction, "No puedes retirar al propietario del ticket.");
        break;
      }
      await (channel as TextChannel).permissionOverwrites.edit(target.id, action === "add"
        ? { ViewChannel: true, SendMessages: true, ReadMessageHistory: true }
        : { ViewChannel: false });
      if (action === "add") {
        await prisma.ticketStaff.upsert({
          where: { ticketId_userId: { ticketId: ticket.id, userId: target.id } },
          create: { ticketId: ticket.id, userId: target.id, addedById: interaction.user.id },
          update: { addedById: interaction.user.id },
        });
      } else {
        await prisma.ticketStaff.deleteMany({ where: { ticketId: ticket.id, userId: target.id } });
      }
      await reply(interaction, `${target} ${action === "add" ? "añadido al" : "retirado del"} ticket.`);
      break;
    }
    case "notify": {
      if (!isStaff) return deny(interaction);
      const owner = await interaction.client.users.fetch(ticket.ownerId);
      await owner.send(`Hay una actualización en tu ticket #${ticket.id} de **${guild.name}**: ${channel}.`);
      await reply(interaction, "Se notificó al propietario del ticket.");
      break;
    }
    case "transfer": {
      if (!isStaff) return deny(interaction);
      const target = await fetchIfExists(guild.members.fetch(interaction.options.getUser("user", true).id));
      if (!target || !isTicketStaff(target, config)) {
        await reply(interaction, "El destinatario debe ser un miembro de staff configurado.");
        break;
      }
      await prisma.ticket.update({ where: { id: ticket.id }, data: { claimedById: target.id } });
      await prisma.staffActivity.create({
        data: { guildId: guild.id, userId: interaction.user.id, activity: "ticket.transfer", reference: String(ticket.id) },
      });
      await reply(interaction, `Ticket #${ticket.id} transferido a ${target}.`);
      break;
    }
    case "rename": {
      if (!isStaff) return deny(interaction);
      const name = slug(interaction.options.getString("name", true));
      await (channel as TextChannel).setName(`ticket-${ticket.id}-${name}`.slice(0, 100));
      await reply(interaction, "Canal renombrado.");
      break;
    }
    case "stats": {
      if (!isStaff) return deny(interaction);
      const [total, open, closed, resolved] = await Promise.all([
        prisma.ticket.count({ where: { guildId: guild.id } }),
        prisma.ticket.count({ where: { guildId: guild.id, status: "open" } }),
        prisma.ticket.count({ where: { guildId: guild.id, status: "closed" } }),
        prisma.ticket.findMany({
          where: { guildId: guild.id, status: "closed", firstResponseAt: { not: null }, resolvedAt: { not: null } },
          select: { createdAt: true, firstResponseAt: true, resolvedAt: true },
        }),
      ]);
      const avgResponse = averageMinutes(resolved.map((item) => item.firstResponseAt!.getTime() - item.createdAt.getTime()));
      const avgResolution = averageMinutes(resolved.map((item) => item.resolvedAt!.getTime() - item.createdAt.getTime()));
      await interaction.reply({
        content: `Tickets: **${total}** totales · **${open}** abiertos · **${closed}** cerrados\nRespuesta media: **${avgResponse} min** · Resolución media: **${avgResolution} min**`,
        ephemeral: true,
      });
    }
  }
}

export async function handleTicketButton(interaction: ButtonInteraction): Promise<void> {
  const guild = interaction.guild;
  const [, action, idText] = interaction.customId.split(":");
  const id = Number(idText);
  if (!Number.isSafeInteger(id) || !guild) {
    await interaction.reply({ content: "Ticket inválido.", ephemeral: true });
    return;
  }
  if (action === "delete-cancel") {
    await interaction.update({ content: "Eliminación cancelada.", components: [] });
    return;
  }
  if (action === "delete-confirm") await interaction.deferUpdate();
  else if (action === "close") await interaction.deferReply();
  else await interaction.deferReply({ ephemeral: true });

  const respond = async (content: string): Promise<void> => {
    if (action === "delete-confirm") await interaction.followUp({ content, ephemeral: true });
    else if (action === "close") {
      await interaction.deleteReply();
      await interaction.followUp({ content, ephemeral: true });
    } else await interaction.editReply({ content });
  };
  const ticket = await prisma.ticket.findUnique({ where: { id } });
  if (!ticket || ticket.channelId !== interaction.channelId) {
    await respond("No se encontró este ticket.");
    return;
  }
  if (action === "delete-confirm") {
    const config = await getConfig(guild.id);
    const actor = await guild.members.fetch(interaction.user.id);
    if (!isTicketStaff(actor, config)) {
      await respond("No tienes permisos de staff.");
      return;
    }
    if (ticket.status === "open" && interaction.channel?.type === ChannelType.GuildText) {
      await closeTicket(guild, interaction.channel, id, interaction.user.id);
    }
    await prisma.ticket.update({ where: { id }, data: { status: "deleted", closedAt: new Date() } });
    await writeAudit(guild, "ticket.deleted", interaction.user.id, ticket.ownerId, { ticketId: id });
    await interaction.editReply({ content: `Ticket #${id} eliminado.`, components: [] });
    if (interaction.channel?.type === ChannelType.GuildText)
      await interaction.channel.delete(`Ticket #${id} eliminado por ${interaction.user.tag}`);
    return;
  }
  if (action === "claim" || action === "close") {
    if (action === "claim") {
      if (ticket.status !== "open") {
        await respond("Solo se pueden reclamar tickets abiertos.");
        return;
      }
      await handleTicketButtonAction(interaction, ticket.id, action);
      return;
    }
    const config = await getConfig(guild.id);
    const actor = await guild.members.fetch(interaction.user.id);
    const actorIsStaff = isTicketStaff(actor, config);
    if (!actorIsStaff && ticket.ownerId !== interaction.user.id) {
      await respond("No tienes acceso para cerrar este ticket.");
      return;
    }
    if (ticket.status !== "open") {
      await respond("Este ticket ya está cerrado.");
      return;
    }
    await closeTicket(guild, interaction.channel as TextChannel, ticket.id, interaction.user.id);
    await interaction.editReply({ content: `Ticket #${ticket.id} cerrado y transcript generado.` });
  }
  if (action !== "claim" && action !== "close" && action !== "delete-confirm") {
    await respond("Acción de ticket no válida.");
  }
}

export async function handleTicketMessage(message: import("discord.js").Message): Promise<void> {
  if (!message.guild || message.author.bot) return;
  if (message.channel.type !== ChannelType.GuildText || !message.channel.name.startsWith("ticket-")) return;
  const ticket = await prisma.ticket.findUnique({ where: { channelId: message.channelId } });
  if (!ticket || ticket.status !== "open") return;
  await prisma.ticketMessage.upsert({
    where: { messageId: message.id },
    create: {
      ticketId: ticket.id,
      messageId: message.id,
      authorId: message.author.id,
      content: message.content.slice(0, 4000),
    },
    update: {},
  });
  if (message.author.id !== ticket.ownerId && !ticket.firstResponseAt) {
    await prisma.ticket.update({
      where: { id: ticket.id },
      data: { firstResponseAt: message.createdAt },
    });
  }
}

export async function recoverStaleTicketReservations(client: Client): Promise<number> {
  const stale = await prisma.ticket.findMany({
    where: {
      status: "open",
      channelId: { startsWith: "pending-" },
      createdAt: { lt: new Date(Date.now() - 10 * 60_000) },
    },
    select: { id: true, guildId: true },
  });
  for (const ticket of stale) {
    const guild = client.guilds.cache.get(ticket.guildId);
    const channel = guild?.channels.cache.find((candidate) =>
      candidate.type === ChannelType.GuildText && candidate.name.startsWith(`ticket-${ticket.id}-`));
    if (channel) {
      await channel.delete("Recovering abandoned ticket setup").catch((error: unknown) => {
        logger.error({ err: error, ticketId: ticket.id, channelId: channel.id }, "Could not remove orphaned ticket channel");
      });
    }
  }
  if (stale.length) {
    await prisma.ticket.deleteMany({ where: { id: { in: stale.map((ticket) => ticket.id) } } });
  }
  return stale.length;
}

export async function closeTicket(
  guild: Guild,
  channel: TextChannel,
  ticketId: number,
  actorId: string | null = null,
): Promise<void> {
  const ticket = await prisma.ticket.findUnique({ where: { id: ticketId } });
  if (!ticket || ticket.status !== "open") return;

  const messages = await fetchAllMessages(channel);
  const html = transcriptHtml(guild.name, channel.name, messages);
  const attachment = new AttachmentBuilder(Buffer.from(html, "utf8"), {
    name: `ticket-${ticketId}-transcript.html`,
  });
  const config = await getConfig(guild.id);
  const owner = await fetchIfExists(guild.client.users.fetch(ticket.ownerId));
  if (owner && !await sendDmIfPossible(owner, { content: `Transcript del ticket #${ticketId}.`, files: [attachment] })) {
    logger.info({ guildId: guild.id, ownerId: owner.id, ticketId }, "Ticket owner DMs are unavailable");
  }
  let transcriptMessageId: string | null = null;
  if (config.transcriptChannelId) {
    const target = await fetchIfExists(guild.channels.fetch(config.transcriptChannelId));
    if (target?.isTextBased()) {
      const sent = await target.send({ content: `Transcript del ticket #${ticketId} · <@${ticket.ownerId}>`, files: [attachment] });
      transcriptMessageId = sent.id;
    }
  }
  await prisma.ticket.update({
    where: { id: ticketId },
    data: {
      status: "closed",
      closedAt: new Date(),
      resolvedAt: new Date(),
      transcriptMessageId,
      transcriptCreatedAt: new Date(),
    },
  });
  await channel.permissionOverwrites.edit(ticket.ownerId, { SendMessages: false });
  await channel.send({ content: `Ticket cerrado por <@${(await guild.members.fetchMe()).id}>. Usa \`/ticket reopen\` para reabrirlo.` });
  await writeAudit(guild, "ticket.closed", actorId, ticket.ownerId, { ticketId, transcriptMessageId });
}

function ticketControls(id: number): ActionRowBuilder<import("discord.js").ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`ticket:claim:${id}`).setLabel("Reclamar").setStyle(ButtonStyle.Primary),
    new ButtonBuilder().setCustomId(`ticket:close:${id}`).setLabel("Cerrar").setStyle(ButtonStyle.Danger),
  );
}

function deleteConfirmation(id: number): ActionRowBuilder<ButtonBuilder> {
  return new ActionRowBuilder<ButtonBuilder>().addComponents(
    new ButtonBuilder().setCustomId(`ticket:delete-confirm:${id}`).setLabel("Eliminar ticket").setStyle(ButtonStyle.Danger),
    new ButtonBuilder().setCustomId(`ticket:delete-cancel:${id}`).setLabel("Cancelar").setStyle(ButtonStyle.Secondary),
  );
}

async function handleTicketButtonAction(interaction: ButtonInteraction, id: number, action: string): Promise<void> {
  if (action !== "claim") return;
  if (!interaction.guild) {
    await interaction.editReply({ content: "Esta acción solo está disponible en servidores." });
    return;
  }
  const config = await getConfig(interaction.guild.id);
  const actor = await interaction.guild.members.fetch(interaction.user.id);
  if (!isTicketStaff(actor, config)) {
    await interaction.editReply({ content: "No tienes permisos de staff." });
    return;
  }
  const ticket = await prisma.ticket.update({ where: { id }, data: { claimedById: interaction.user.id } });
  await prisma.staffActivity.create({
    data: { guildId: ticket.guildId, userId: interaction.user.id, activity: "ticket.claim", reference: String(id) },
  });
  await interaction.editReply({ content: `Ticket #${id} asignado a ${interaction.user}.` });
}

async function fetchAllMessages(channel: TextChannel): Promise<import("discord.js").Message[]> {
  const all: import("discord.js").Message[] = [];
  let before: string | undefined;
  while (true) {
    const page = await channel.messages.fetch({ limit: 100, ...(before ? { before } : {}) });
    if (!page.size) break;
    all.push(...page.values());
    before = page.last()?.id;
    if (!before || page.size < 100) break;
  }
  return all.sort((a, b) => a.createdTimestamp - b.createdTimestamp);
}

function transcriptHtml(
  guildName: string,
  channelName: string,
  messages: import("discord.js").Message[],
): string {
  const rows = messages.map((message) => {
    const attachments = [...message.attachments.values()]
      .map((item) => `<li><a href="${escapeHtml(item.url)}">${escapeHtml(item.name ?? "attachment")}</a></li>`)
      .join("");
    const embeds = message.embeds.map((embed) => `<li>${escapeHtml(embed.title ?? embed.url ?? "Embed")}</li>`).join("");
    return `<article><header>${escapeHtml(message.author.tag)} · ${new Date(message.createdTimestamp).toISOString()}</header><p>${escapeHtml(message.content).replace(/\n/g, "<br>")}</p>${attachments || embeds ? `<ul>${attachments}${embeds}</ul>` : ""}</article>`;
  }).join("\n");
  return `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Ticket transcript</title><style>body{font:15px system-ui;max-width:900px;margin:2rem auto;padding:0 1rem;background:#111827;color:#e5e7eb}article{padding:1rem;border-bottom:1px solid #374151}header{color:#93c5fd;font-weight:600}p{white-space:pre-wrap;overflow-wrap:anywhere}a{color:#60a5fa}</style><h1>${escapeHtml(guildName)} / #${escapeHtml(channelName)}</h1>${rows}</html>`;
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character] ?? character);
}

function readCategories(value: unknown): TicketCategory[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is TicketCategory =>
    typeof item === "object" && item !== null
    && "name" in item && typeof item.name === "string"
    && (!("description" in item) || typeof item.description === "string"));
}

async function getConfig(guildId: string) {
  await prisma.guild.upsert({ where: { id: guildId }, create: { id: guildId }, update: {} });
  return prisma.guildConfig.upsert({
    where: { guildId },
    create: { guildId },
    update: {},
  });
}

function slug(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 50) || "user";
}

function averageMinutes(durations: number[]): string {
  if (!durations.length) return "N/A";
  return (durations.reduce((total, duration) => total + duration, 0) / durations.length / 60_000).toFixed(1);
}

async function reply(
  interaction: import("discord.js").ChatInputCommandInteraction,
  content: string,
): Promise<void> {
  await interaction.reply({ content, ephemeral: true });
}

async function deny(interaction: import("discord.js").ChatInputCommandInteraction): Promise<void> {
  await reply(interaction, "No tienes permisos para hacer esto.");
}
