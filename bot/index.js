"use strict";

require("dotenv").config();

const fs = require("node:fs");
const path = require("node:path");
const { Client, Collection, GatewayIntentBits } = require("discord.js");

const missingEnvironment = ["DISCORD_TOKEN", "API_URL", "API_KEY", "ADMIN_ROLE_ID"]
  .filter((name) => !process.env[name]);
if (missingEnvironment.length) {
  throw new Error(`Missing environment variables: ${missingEnvironment.join(", ")}`);
}

const commandsPath = path.join(__dirname, "commands");
const client = new Client({ intents: [GatewayIntentBits.Guilds] });
client.commands = new Collection();

for (const file of fs.readdirSync(commandsPath).filter((name) => name.endsWith(".js"))) {
  const command = require(path.join(commandsPath, file));
  client.commands.set(command.data.name, command);
}

client.once("ready", () => {
  console.log(`HAWK SMP bot ready as ${client.user.tag}`);
});

client.on("interactionCreate", async (interaction) => {
  if (interaction.isAutocomplete()) {
    const command = client.commands.get(interaction.commandName);
    if (!command?.autocomplete) return;
    try {
      await command.autocomplete(interaction);
    } catch {
      if (!interaction.responded) await interaction.respond([]);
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
    console.error(`Command /${command.data.name} failed:`, error.message);
    await require("./helpers").replyError(interaction, error, true);
  }
});

client.login(process.env.DISCORD_TOKEN).catch((error) => {
  console.error("Could not start Discord bot:", error.message);
  process.exitCode = 1;
});
