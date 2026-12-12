"use strict";

const { SlashCommandBuilder } = require("discord.js");
const { apiRequest, autocompletePlayers, embed } = require("../helpers");

module.exports = {
  adminOnly: true,
  data: new SlashCommandBuilder()
    .setName("undraft")
    .setDescription("Move a player back to the undrafted list")
    .addStringOption((option) => option.setName("player").setDescription("Player to undraft").setRequired(true).setAutocomplete(true)),
  autocomplete: autocompletePlayers,
  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });
    const name = interaction.options.getString("player");
    await apiRequest("/api/admin", { method: "POST", body: { action: "undraft", name } });
    await interaction.editReply({ embeds: [embed("Player undrafted", `**${name}** is now undrafted.`)] });
  }
};
