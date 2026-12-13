"use strict";

require("dotenv").config();

const fs = require("node:fs");
const path = require("node:path");
const { REST, Routes } = require("discord.js");

const required = ["DISCORD_TOKEN", "CLIENT_ID"];
const missing = required.filter((key) => !process.env[key]);
if (missing.length) throw new Error(`Missing environment variables: ${missing.join(", ")}`);

const invalidDiscordIds = ["CLIENT_ID", ...(process.env.GUILD_ID ? ["GUILD_ID"] : [])]
  .filter((key) => !/^\d{17,20}$/.test(process.env[key]));
if (invalidDiscordIds.length) throw new Error(`Invalid Discord ID environment variables: ${invalidDiscordIds.join(", ")}`);

const commandsPath = path.join(__dirname, "commands");
const commands = fs.readdirSync(commandsPath)
  .filter((name) => name.endsWith(".js"))
  .map((name) => require(path.join(commandsPath, name)).data.toJSON());

const rest = new REST({ version: "10" }).setToken(process.env.DISCORD_TOKEN);
let registration = Promise.resolve();
let route = Routes.applicationCommands(process.env.CLIENT_ID);
if (process.env.GUILD_ID) {
  registration = rest.put(route, { body: [] });
  route = Routes.applicationGuildCommands(process.env.CLIENT_ID, process.env.GUILD_ID);
}

registration
  .then(() => rest.put(route, { body: commands }))
  .then(() => console.log(`Registered ${commands.length} HAWK SMP slash commands ${process.env.GUILD_ID ? `for guild ${process.env.GUILD_ID}` : "globally"}.`))
  .catch((error) => {
    console.error("Could not register slash commands:", error.message);
    process.exitCode = 1;
  });
