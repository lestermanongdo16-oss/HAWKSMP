"use strict";

require("dotenv").config();

const fs = require("node:fs");
const path = require("node:path");
const { Client, Collection, GatewayIntentBits, REST, Routes } = require("discord.js");

const missingEnvironment = ["DISCORD_TOKEN", "CLIENT_ID", "API_URL", "API_KEY"]
  .filter((name) => !process.env[name]);
if (missingEnvironment.length) {
  throw new Error(`Missing environment variables: ${missingEnvironment.join(", ")}`);
}

const invalidDiscordIds = ["CLIENT_ID", ...(process.env.GUILD_ID ? ["GUILD_ID"] : [])]
  .filter((name) => !/^\d{17,20}$/.test(process.env[name]));
if (invalidDiscordIds.length) {
  throw new Error(`Invalid Discord ID environment variables: ${invalidDiscordIds.join(", ")}`);
}

const commandsPath = path.join(__dirname, "commands");
const client = new Client({ intents: [GatewayIntentBits.Guilds] });
client.commands = new Collection();

for (const file of fs.readdirSync(commandsPath).filter((name) => name.endsWith(".js"))) {
  const command = require(path.join(commandsPath, file));
  client.commands.set(command.data.name, command);
}

async function registerCommands() {
  const commands = [...client.commands.values()].map((command) => command.data.toJSON());
  const rest = new REST({ version: "10" }).setToken(process.env.DISCORD_TOKEN);
  let route;
  if (process.env.GUILD_ID) {
    await rest.put(Routes.applicationCommands(process.env.CLIENT_ID), { body: [] });
    for (const guild of client.guilds.cache.values()) {
      if (guild.id !== process.env.GUILD_ID) {
        await rest.put(Routes.applicationGuildCommands(process.env.CLIENT_ID, guild.id), { body: [] });
      }
    }
    route = Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID);
  } else {
    for (const guild of client.guilds.cache.values()) {
      await rest.put(Routes.applicationGuildCommands(process.env.CLIENT_ID, guild.id), { body: [] });
    }
    route = Routes.applicationCommands(process.env.CLIENT_ID);
  }
  await rest.put(route, { body: commands });
  console.log(`Registered ${commands.length} HAWK SMP slash commands ${process.env.GUILD_ID ? `for guild ${process.env.GUILD_ID}` : "globally"}; stale command scopes cleared.`);
}

client.once("clientReady", () => {
  console.log(`HAWK SMP bot ready as ${client.user.tag}`);
  require("./liveRoster").resumeAll(client);
  registerCommands().catch((error) => {
    console.error("Could not register slash commands:", error.message);
    client.destroy();
    process.exitCode = 1;
  });
});

process.on("unhandledRejection", (error) => {
  console.error("Unhandled rejection:", error?.stack || error);
});

client.on("interactionCreate", async (interaction) => {
  if (interaction.isAutocomplete()) {
    const command = client.commands.get(interaction.commandName);
    if (!command?.autocomplete) return;
    try {
      await command.autocomplete(interaction);
    } catch {
      if (!interaction.responded) await interaction.respond([]).catch(() => {});
    }
    return;
  }
  if (!interaction.isChatInputCommand()) return;

  const command = client.commands.get(interaction.commandName);
  if (!command) return;
  if (command.adminOnly && !require("./helpers").isAdmin(interaction)) {
    return require("./helpers").replyAdminDenied(interaction);
  }
  try {
    await command.execute(interaction);
  } catch (error) {
    console.error(`Command /${command.data.name} failed:`, error.stack || error);
    if (error.rawError) {
      console.error(`Command /${command.data.name} Discord API details:`, JSON.stringify(error.rawError));
    }
    if (error.errors) {
      console.error(`Command /${command.data.name} validation details:`, JSON.stringify(error.errors));
    }
    await require("./helpers").replyError(interaction, error, true);
  }
});

(async () => {
  try {
    await client.login(process.env.DISCORD_TOKEN);
  } catch (error) {
    console.error("Could not start Discord bot:", error.message);
    process.exitCode = 1;
  }
})();
