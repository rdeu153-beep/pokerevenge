import {
  ChannelType,
  PermissionFlagsBits,
  SlashCommandBuilder,
} from "discord.js";

export const commands = [
  new SlashCommandBuilder()
    .setName("setup")
    .setDescription("Configure this server's management features")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  new SlashCommandBuilder()
    .setName("ticket-panel")
    .setDescription("Post the support ticket creation panel")
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  new SlashCommandBuilder()
    .setName("ticket")
    .setDescription("Manage the current support ticket")
    .addSubcommand((sub) => sub.setName("claim").setDescription("Claim this ticket"))
    .addSubcommand((sub) => sub.setName("unclaim").setDescription("Unclaim this ticket"))
    .addSubcommand((sub) => sub.setName("close").setDescription("Close and transcript this ticket"))
    .addSubcommand((sub) => sub.setName("reopen").setDescription("Reopen a closed ticket"))
    .addSubcommand((sub) => sub.setName("delete").setDescription("Delete this ticket channel after confirmation"))
    .addSubcommand((sub) => sub.setName("add").setDescription("Add a member to this ticket")
      .addUserOption((option) => option.setName("user").setDescription("Member to add").setRequired(true)))
    .addSubcommand((sub) => sub.setName("remove").setDescription("Remove a member from this ticket")
      .addUserOption((option) => option.setName("user").setDescription("Member to remove").setRequired(true)))
    .addSubcommand((sub) => sub.setName("notify").setDescription("DM the ticket owner with a ticket update"))
    .addSubcommand((sub) => sub.setName("transfer").setDescription("Transfer ticket assignment to another staff member")
      .addUserOption((option) => option.setName("user").setDescription("Staff member").setRequired(true)))
    .addSubcommand((sub) => sub.setName("rename").setDescription("Rename this ticket channel")
      .addStringOption((option) => option.setName("name").setDescription("New channel name")
        .setRequired(true).setMinLength(2).setMaxLength(90)))
    .addSubcommand((sub) => sub.setName("stats").setDescription("Show ticket statistics")),
  new SlashCommandBuilder()
    .setName("warn").setDescription("Warn a member")
    .addUserOption((option) => option.setName("user").setDescription("Member to warn").setRequired(true))
    .addStringOption((option) => option.setName("reason").setDescription("Reason").setRequired(true).setMaxLength(500)),
  new SlashCommandBuilder()
    .setName("warnings").setDescription("List a member's active warnings")
    .addUserOption((option) => option.setName("user").setDescription("Member").setRequired(true)),
  new SlashCommandBuilder()
    .setName("clearwarn").setDescription("Remove one warning by case ID")
    .addIntegerOption((option) => option.setName("case").setDescription("Warning case ID").setRequired(true).setMinValue(1)),
  new SlashCommandBuilder()
    .setName("clearwarnings").setDescription("Clear all warnings for a member")
    .addUserOption((option) => option.setName("user").setDescription("Member").setRequired(true)),
  new SlashCommandBuilder()
    .setName("timeout").setDescription("Timeout a member")
    .addUserOption((option) => option.setName("user").setDescription("Member to timeout").setRequired(true))
    .addIntegerOption((option) => option.setName("minutes").setDescription("Duration in minutes (1-40320)")
      .setRequired(true).setMinValue(1).setMaxValue(40320))
    .addStringOption((option) => option.setName("reason").setDescription("Reason").setRequired(true).setMaxLength(500)),
  new SlashCommandBuilder()
    .setName("untimeout").setDescription("Remove a member timeout")
    .addUserOption((option) => option.setName("user").setDescription("Member").setRequired(true))
    .addStringOption((option) => option.setName("reason").setDescription("Reason").setRequired(false).setMaxLength(500)),
  new SlashCommandBuilder()
    .setName("kick").setDescription("Kick a member")
    .addUserOption((option) => option.setName("user").setDescription("Member").setRequired(true))
    .addStringOption((option) => option.setName("reason").setDescription("Reason").setRequired(true).setMaxLength(500)),
  new SlashCommandBuilder()
    .setName("ban").setDescription("Ban a member")
    .addUserOption((option) => option.setName("user").setDescription("Member").setRequired(true))
    .addIntegerOption((option) => option.setName("delete-days").setDescription("Days of messages to delete (0-7)")
      .setRequired(false).setMinValue(0).setMaxValue(7))
    .addStringOption((option) => option.setName("reason").setDescription("Reason").setRequired(true).setMaxLength(500)),
  new SlashCommandBuilder()
    .setName("softban").setDescription("Ban and immediately unban to remove recent messages")
    .addUserOption((option) => option.setName("user").setDescription("Member to softban").setRequired(true))
    .addIntegerOption((option) => option.setName("delete-days").setDescription("Days of messages to delete (0-7)")
      .setRequired(false).setMinValue(0).setMaxValue(7))
    .addStringOption((option) => option.setName("reason").setDescription("Reason").setRequired(true).setMaxLength(500)),
  new SlashCommandBuilder()
    .setName("unban").setDescription("Unban a user by ID")
    .addStringOption((option) => option.setName("user-id").setDescription("Discord user ID")
      .setRequired(true).setMinLength(17).setMaxLength(20))
    .addStringOption((option) => option.setName("reason").setDescription("Reason").setRequired(true).setMaxLength(500)),
  new SlashCommandBuilder()
    .setName("purge").setDescription("Bulk-delete recent messages")
    .addIntegerOption((option) => option.setName("amount").setDescription("Number of messages (1-100)")
      .setRequired(true).setMinValue(1).setMaxValue(100))
    .addUserOption((option) => option.setName("user").setDescription("Only delete this user's messages")),
  new SlashCommandBuilder()
    .setName("slowmode").setDescription("Set channel slowmode")
    .addIntegerOption((option) => option.setName("seconds").setDescription("Delay (0-21600 seconds)")
      .setRequired(true).setMinValue(0).setMaxValue(21600)),
  new SlashCommandBuilder().setName("lock").setDescription("Lock this channel"),
  new SlashCommandBuilder().setName("unlock").setDescription("Unlock this channel"),
  new SlashCommandBuilder()
    .setName("nick").setDescription("Change a member's nickname")
    .addUserOption((option) => option.setName("user").setDescription("Member").setRequired(true))
    .addStringOption((option) => option.setName("nickname").setDescription("New nickname (use clear to reset)")
      .setRequired(true).setMaxLength(32)),
  new SlashCommandBuilder()
    .setName("role").setDescription("Add or remove a role from a member")
    .addUserOption((option) => option.setName("user").setDescription("Member").setRequired(true))
    .addRoleOption((option) => option.setName("role").setDescription("Role to change").setRequired(true))
    .addStringOption((option) => option.setName("action").setDescription("Add or remove the role")
      .setRequired(true).addChoices({ name: "Add", value: "add" }, { name: "Remove", value: "remove" })),
  new SlashCommandBuilder()
    .setName("modhistory").setDescription("Show a user's moderation history")
    .addUserOption((option) => option.setName("user").setDescription("User").setRequired(true)),
  new SlashCommandBuilder()
    .setName("case").setDescription("View a moderation case")
    .addIntegerOption((option) => option.setName("id").setDescription("Case ID").setRequired(true).setMinValue(1)),
  new SlashCommandBuilder().setName("modstats").setDescription("Show server moderation statistics"),
  new SlashCommandBuilder().setName("suggest").setDescription("Submit a server suggestion"),
  new SlashCommandBuilder()
    .setName("suggestion").setDescription("Review a suggestion")
    .addSubcommand((sub) => sub.setName("approve").setDescription("Approve a suggestion")
      .addIntegerOption((option) => option.setName("id").setDescription("Suggestion ID").setRequired(true))
      .addStringOption((option) => option.setName("note").setDescription("Staff response").setRequired(false).setMaxLength(500)))
    .addSubcommand((sub) => sub.setName("reject").setDescription("Reject a suggestion")
      .addIntegerOption((option) => option.setName("id").setDescription("Suggestion ID").setRequired(true))
      .addStringOption((option) => option.setName("note").setDescription("Staff response").setRequired(false).setMaxLength(500)))
    .addSubcommand((sub) => sub.setName("implement").setDescription("Mark a suggestion implemented")
      .addIntegerOption((option) => option.setName("id").setDescription("Suggestion ID").setRequired(true)))
    .addSubcommand((sub) => sub.setName("review").setDescription("Mark a suggestion under review")
      .addIntegerOption((option) => option.setName("id").setDescription("Suggestion ID").setRequired(true)))
    .addSubcommand((sub) => sub.setName("comment").setDescription("Add a staff comment to a suggestion")
      .addIntegerOption((option) => option.setName("id").setDescription("Suggestion ID").setRequired(true))
      .addStringOption((option) => option.setName("note").setDescription("Comment").setRequired(true).setMaxLength(500))),
  new SlashCommandBuilder()
    .setName("giveaway").setDescription("Manage giveaways")
    .addSubcommand((sub) => sub.setName("create").setDescription("Create a giveaway")
      .addStringOption((option) => option.setName("prize").setDescription("Giveaway prize").setRequired(true).setMaxLength(200))
      .addIntegerOption((option) => option.setName("minutes").setDescription("Duration in minutes").setRequired(true).setMinValue(1).setMaxValue(43200))
      .addIntegerOption((option) => option.setName("winners").setDescription("Number of winners").setRequired(false).setMinValue(1).setMaxValue(20))
      .addIntegerOption((option) => option.setName("account-age-days").setDescription("Minimum account age in days").setRequired(false).setMinValue(0).setMaxValue(3650))
      .addIntegerOption((option) => option.setName("server-age-days").setDescription("Minimum time in server in days").setRequired(false).setMinValue(0).setMaxValue(3650)))
    .addSubcommand((sub) => sub.setName("end").setDescription("End a giveaway")
      .addIntegerOption((option) => option.setName("id").setDescription("Giveaway ID").setRequired(true)))
    .addSubcommand((sub) => sub.setName("reroll").setDescription("Reroll winners")
      .addIntegerOption((option) => option.setName("id").setDescription("Giveaway ID").setRequired(true)))
    .addSubcommand((sub) => sub.setName("list").setDescription("List active giveaways")),
  new SlashCommandBuilder()
    .setName("rank").setDescription("Show your level and XP")
    .addUserOption((option) => option.setName("user").setDescription("Member").setRequired(false)),
  new SlashCommandBuilder().setName("leaderboard").setDescription("Show the server XP leaderboard"),
  new SlashCommandBuilder().setName("levels").setDescription("Enable or disable leveling")
    .addBooleanOption((option) => option.setName("enabled").setDescription("Enable leveling").setRequired(true))
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
  new SlashCommandBuilder()
    .setName("setlevel").setDescription("Set a member's XP and level")
    .addUserOption((option) => option.setName("user").setDescription("Member").setRequired(true))
    .addIntegerOption((option) => option.setName("level").setDescription("New level (0-1000)").setRequired(true).setMinValue(0).setMaxValue(1000)),
  new SlashCommandBuilder()
    .setName("resetlevel").setDescription("Reset a member's XP and level")
    .addUserOption((option) => option.setName("user").setDescription("Member").setRequired(true)),
  new SlashCommandBuilder().setName("serverinfo").setDescription("Show server information"),
  new SlashCommandBuilder()
    .setName("userinfo").setDescription("Show user information")
    .addUserOption((option) => option.setName("user").setDescription("User").setRequired(false)),
  new SlashCommandBuilder()
    .setName("avatar").setDescription("Show a user's avatar")
    .addUserOption((option) => option.setName("user").setDescription("User").setRequired(false)),
  new SlashCommandBuilder()
    .setName("roleinfo").setDescription("Show information about a role")
    .addRoleOption((option) => option.setName("role").setDescription("Role").setRequired(true)),
  new SlashCommandBuilder()
    .setName("channelinfo").setDescription("Show information about a channel")
    .addChannelOption((option) => option.setName("channel").setDescription("Channel").setRequired(false)
      .addChannelTypes(
        ChannelType.GuildText,
        ChannelType.GuildAnnouncement,
        ChannelType.GuildVoice,
        ChannelType.GuildStageVoice,
        ChannelType.GuildForum,
        ChannelType.GuildCategory,
      )),
  new SlashCommandBuilder().setName("botinfo").setDescription("Show bot uptime and database status"),
  new SlashCommandBuilder()
    .setName("staffnote-add").setDescription("Add a private staff note")
    .addUserOption((option) => option.setName("user").setDescription("Staff member").setRequired(true))
    .addStringOption((option) => option.setName("note").setDescription("Note").setRequired(true).setMaxLength(1000)),
  new SlashCommandBuilder()
    .setName("staffnotes").setDescription("View private staff notes")
    .addUserOption((option) => option.setName("user").setDescription("Staff member").setRequired(true)),
  new SlashCommandBuilder()
    .setName("staffnote-remove").setDescription("Remove a private staff note")
    .addIntegerOption((option) => option.setName("id").setDescription("Note ID").setRequired(true).setMinValue(1)),
  new SlashCommandBuilder().setName("staff").setDescription("Show the staff dashboard"),
  new SlashCommandBuilder()
    .setName("staffinfo").setDescription("Show a staff member's information")
    .addUserOption((option) => option.setName("user").setDescription("Staff member").setRequired(false)),
  new SlashCommandBuilder().setName("staffstats").setDescription("Show staff activity statistics"),
  new SlashCommandBuilder()
    .setName("staff-leave").setDescription("Set your staff status to on leave")
    .addStringOption((option) => option.setName("reason").setDescription("Optional reason").setRequired(false).setMaxLength(200)),
  new SlashCommandBuilder().setName("staff-return").setDescription("Mark yourself available as staff"),
].map((command) => command.toJSON());

export const commandNames = new Set(commands.map((command) => command.name));
