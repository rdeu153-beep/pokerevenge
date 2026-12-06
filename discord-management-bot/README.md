# Discord Management Bot

Independent TypeScript bot project using Discord.js v14, PostgreSQL, and Prisma.
It lives in its own folder and does not modify the PokéSurvivor website.

## Architecture

- `src/index.ts` creates the Discord client, registers gateway events, routes slash-command/component interactions, recovers due giveaways, and shuts down cleanly.
- `src/commands/definitions.ts` is the single source of truth for slash-command registration.
- `src/services/` contains ticketing, moderation, configuration, community, and utility workflows.
- `src/events/handlers.ts` handles automod, leveling, welcome/leave messages, and configured server logs.
- `src/database/client.ts` owns the Prisma client.
- `prisma/schema.prisma` and `prisma/migrations/` define persistent guild, moderation, ticket, staff, suggestion, giveaway, level, and audit data.
- `src/utils/` contains permission checks, audit logging, and structured logging.

Guild-scoped records are indexed and related to a `Guild` row. Discord IDs are stored as strings. Sensitive credentials are read from environment variables.

## Requirements

- Node.js 20.11 or newer
- PostgreSQL 14 or newer
- A Discord application and bot user

Enable the **Server Members Intent** and **Message Content Intent** in the Discord Developer Portal. Invite the bot with the `bot` and `applications.commands` scopes. Grant only the permissions the configured modules need; ticket creation, moderation, logs, and role rewards each require their corresponding Discord permissions.

## Setup

From this directory:

1. Install dependencies: `npm install`
2. Copy `.env.example` to `.env` and set `DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, and `DATABASE_URL`. Set `DISCORD_DEV_GUILD_ID` for immediate test-server command updates; leave it empty for global commands.
3. Generate the Prisma client: `npm run db:generate`
4. Apply migrations: `npm run db:migrate`
5. Register slash commands: `npm run commands:deploy`
6. Start the bot: `npm run build` followed by `npm start` (or use `npm run dev` while developing).

Do not commit `.env`. PostgreSQL must be reachable before startup. Use a process manager such as systemd, Docker, or a hosting provider's worker process to restart the bot after host failures.

## Implemented commands and modules

- **Configuration:** `/setup` opens a select-menu/modal editor for staff roles, ticket categories and limits, log channels, welcome/leave settings, suggestions, automod JSON, and leveling settings.
- **Tickets:** `/ticket-panel` posts the category panel. Ticket forms create private channels and persist ticket/message records. `/ticket` supports claim, unclaim, close, reopen, delete with confirmation, add/remove member, notify owner, transfer, rename, and statistics. Close creates an HTML transcript, DMs the owner when possible, and copies it to the configured transcript channel. Statistics include average first-response and resolution times.
- **Moderation:** `/warn`, `/warnings`, `/clearwarn`, `/clearwarnings`, `/timeout`, `/untimeout`, `/kick`, `/ban`, `/softban`, `/unban`, `/purge`, `/slowmode`, `/lock`, `/unlock`, `/nick`, `/role`, `/modhistory`, `/case`, and `/modstats`. Actions are persisted as cases; role hierarchy and bot permissions are checked.
- **Automod:** Configurable invite, flood, mention, mass-mention, repeat-message, and blocked-word checks. Staff and configured bypass roles are exempt. Actions can delete, timeout, or log; raid bursts and young accounts can be reported to moderation logs.
- **Server logs:** Message activity metadata, edits/deletions, joins/leaves, nickname/role changes, voice activity, channel changes, bans, moderation, tickets, and configuration updates can be sent to configured channels. Message contents are not copied to the routine message log.
- **Staff tools:** `/staff`, `/staffinfo`, `/staffstats`, `/staffnotes`, `/staffnote-add`, `/staffnote-remove`, `/staff-leave`, and `/staff-return`.
- **Community:** Persistent `/giveaway create|end|reroll|list`, eligibility checks, restart recovery, suggestion submission/voting/review/comments, and persistent leveling with cooldowns, rank, leaderboard, admin level changes, and configured role rewards.
- **Welcome and utility:** Welcome/leave messages support `{user}`, `{username}`, `{server}`, `{membercount}`, and `{userid}`. `/serverinfo`, `/userinfo`, `/avatar`, `/roleinfo`, `/channelinfo`, and `/botinfo` are included.

For `logChannels`, use keys such as `moderation`, `automod`, `ticket`, `suggestion`, `staff`, `configuration`, `messages`, `message-edit`, `message-delete`, `member-join`, `member-leave`, `roles`, `voice`, `channels`, and `member-bans`, each mapped to a text-channel ID. `moderation` also receives automod records; `server` is the fallback for audit events.

### Automod configuration example

In `/setup`, choose **Automod settings** and provide JSON such as:

```json
{
  "inviteLinks": true,
  "antiSpam": true,
  "antiMentionSpam": true,
  "antiMassMention": true,
  "repeatedMessages": true,
  "blockedWords": ["example-term"],
  "bypassRoleIds": ["123456789012345678"],
  "action": "delete",
  "timeoutMinutes": 10,
  "raidDetection": true,
  "raidThreshold": 10,
  "suspiciousAccounts": true,
  "minimumAccountAgeDays": 7
}
```

Automod defaults to disabled unless enabled in this JSON. Raid and young-account detection are log-only safeguards; they do not automatically punish new members.

## Operational notes

- Slash-command deployment uses Discord's idempotent bulk command registration endpoint. Use a development guild while iterating to avoid global propagation delays.
- Giveaway state, ticket state, votes, staff notes, and moderation cases are stored in PostgreSQL and survive restarts.
- Transcript content and attachment/embed references are included in generated HTML. Discord may still prevent delivery if the bot cannot read message history, attach files, or DM the user.
- The bot requires the `MessageContent` and `GuildMembers` privileged intents for the advertised automod, leveling, and join/leave behavior.
- Logs intentionally omit message bodies by default. Review local privacy requirements before enabling additional content logging.

## Current scope

This is a working core management bot, not every optional idea in the source specification. Features not included here include an external web dashboard, rank-card image rendering, staff promotion/warning workflows, staff applications, ticket auto-assignment, polls, reaction roles, temporary voice channels/roles, AFK/reminders, backups, scheduled announcements, and user-report/verification systems. Those are not registered as commands or presented as implemented functionality.

Run `npm run typecheck` and `npm run build` after installing dependencies and generating the Prisma client.
