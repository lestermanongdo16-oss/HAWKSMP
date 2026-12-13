# HAWK SMP

HAWK SMP includes a static Minecraft leaderboard, a Discord.js v14 slash-command bot, and a dependency-free Node HTTP API. The API persists all team and player state to the root `data.json`; the website reads it from `GET /api/teams`.

## Requirements

- Node.js 18 or newer
- A Discord application and server where you can add its bot
- A persistent disk for `data.json` when hosting the API

## Create and invite the Discord bot

1. Open the [Discord Developer Portal](https://discord.com/developers/applications) and create an application named **HAWK SMP**.
2. In **Bot**, add a bot, enable no privileged intents (the bot only uses guild slash commands), and copy its token. Keep the token private.
3. In **OAuth2 → General**, copy the Application ID. Enable the `bot` and `applications.commands` scopes in **OAuth2 → URL Generator**. Grant Send Messages, Embed Links, and Attach Files, then open the generated invite URL and add the bot to your server.
4. Copy your server ID with Discord Developer Mode, and copy the role ID that should administer the server.

## Configure and run locally

```sh
npm install
cp bot/.env.example .env
```

Set these values in `.env`:

| Variable | Purpose |
| --- | --- |
| `DISCORD_TOKEN` | Bot token from the Developer Portal |
| `CLIENT_ID` | Discord application ID |
| `GUILD_ID` | Optional numeric Discord server ID for instant guild command updates; leave empty for global commands (may take up to an hour) |
| `API_URL` | API base URL, e.g. `http://localhost:3000` |
| `API_KEY` | Long random secret shared by the API and bot |
| `ADMIN_ROLE_ID` | Optional Discord role allowed to administer players and kills; server owners and users with Administrator permission also work |

Start the API and bot in separate terminals:

```sh
npm run start:api
npm run start:bot
```

Starting the bot automatically registers all slash commands. `npm run deploy-commands` can still be used separately to register or refresh commands without starting the bot.

With `GUILD_ID` set, slash commands are registered only in that guild for instant updates; stale global and other server-specific commands are removed. Without `GUILD_ID`, the bot removes stale server-specific commands from servers it is in and registers globally; global updates can take up to an hour to appear in Discord. The bot logs in with guild-only intents. `/announce` and `/setrules` render their text as pixel-style HAWK SMP images because Discord does not support custom fonts in message text; the announcement ping remains a separate message. `/addplayer` links a Discord member to their IGN, lets admins choose a team and multiple tiers, and creates/assigns that team's Discord role if needed; `/draft` also assigns the team role. `/teamleader` assigns a `Leader of the [team]` role and removes it from the previous linked leader. The bot needs **Manage Roles**, and its highest role must be above the team and leader roles. `/undraft`, `/remove`, and `/clearteams` remove the applicable team and leader roles. Admin actions are available to the server owner, members with Administrator permission, or members with the configured admin role. `/player` and `/roster` are public, and `/skin` is available to a player for their own matching Discord display name or to an admin for any player.

## API and addon integration

- `GET /health` is an unauthenticated health check for Render/Railway probes.
- `GET /api/teams` returns the complete `data.json` document and is public.
- `POST /api/kills` accepts `{ "teams": [{ "id": "yellow", "name": "Hearts of the Hawk", "kills": 12 }] }`.
- `POST /api/admin` is used by the bot for roster management.
- Both POST endpoints require the `x-api-key` header. CORS is enabled for browser-hosted websites; keep `API_KEY` private and never put it in the website.
- The addon can post kill updates without touching roster data: the API merges only team `name` and `kills`, preserving all players and undrafted entries.

## Deploy

Deploy the API and bot as separate Node services on Render, Railway, or another Node host. The bot service can run the default `npm start` (or `npm run start:bot`); set the API service's start command to `npm run start:api`. Set the environment variables for both services; use the same `API_KEY`, set the bot's `API_URL` to the public API URL, and set the API's `PORT` through the host. Mount a persistent disk/volume at the repository data location so `data.json` survives restarts and deployments. The bot registers commands automatically on startup when `CLIENT_ID` is set; `npm run deploy-commands` is also available for a manual refresh. The website can be deployed independently from the repository root to Netlify or GitHub Pages; set `API_URL` in the inline website script to the public API URL.

## Test checklist

- [ ] `npm test` passes API validation, persistence, and kill-merge checks.
- [ ] `npm run start:api` returns the six teams from `/api/teams`.
- [ ] The website loads current API data and keeps roster fields intact after a kill update.
- [ ] Slash commands register in the configured Discord guild.
- [ ] Admin commands deny users without `ADMIN_ROLE_ID`.
- [ ] Add/draft/undraft/remove/tier/kills commands update `data.json`.
- [ ] `/skin` accepts supported PNG sizes and rejects invalid or oversized uploads.
- [ ] API and bot both continue to work after restarting with the persistent data file.
