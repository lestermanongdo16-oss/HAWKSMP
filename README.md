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
| `GUILD_ID` | Discord server ID used to register commands |
| `API_URL` | API base URL, e.g. `http://localhost:3000` |
| `API_KEY` | Long random secret shared by the API and bot |
| `ADMIN_ROLE_ID` | Discord role allowed to administer players and kills |

Start the API and bot in separate terminals:

```sh
npm run start:api
npm run deploy-commands
npm run start:bot
```

Slash commands are registered to `GUILD_ID`. The bot logs in with guild-only intents. Admin actions are role-gated; `/player` and `/roster` are public, and `/skin` is available to a player for their own matching Discord display name or to an admin for any player.

## API and addon integration

- `GET /health` is an unauthenticated health check for Render/Railway probes.
- `GET /api/teams` returns the complete `data.json` document and is public.
- `POST /api/kills` accepts `{ "teams": [{ "id": "yellow", "name": "Hearts of the Hawk", "kills": 12 }] }`.
- `POST /api/admin` is used by the bot for roster management.
- Both POST endpoints require the `x-api-key` header. CORS is enabled for browser-hosted websites; keep `API_KEY` private and never put it in the website.
- The addon can post kill updates without touching roster data: the API merges only team `name` and `kills`, preserving all players and undrafted entries.

## Deploy

Deploy the API and bot as separate Node services on Render, Railway, or another Node host. Set the environment variables for both services; use the same `API_KEY`, set the bot's `API_URL` to the public API URL, and set the API's `PORT` through the host. Mount a persistent disk/volume at the repository data location so `data.json` survives restarts and deployments. Run `npm run deploy-commands` once after configuring the bot (and again when slash command definitions change). The website can be deployed independently from the repository root to Netlify or GitHub Pages; set `API_URL` in the inline website script to the public API URL.

## Test checklist

- [ ] `npm test` passes API validation, persistence, and kill-merge checks.
- [ ] `npm run start:api` returns the six teams from `/api/teams`.
- [ ] The website loads current API data and keeps roster fields intact after a kill update.
- [ ] Slash commands register in the configured Discord guild.
- [ ] Admin commands deny users without `ADMIN_ROLE_ID`.
- [ ] Add/draft/undraft/remove/tier/kills commands update `data.json`.
- [ ] `/skin` accepts supported PNG sizes and rejects invalid or oversized uploads.
- [ ] API and bot both continue to work after restarting with the persistent data file.
