"use strict";

const { SlashCommandBuilder } = require("discord.js");
const { apiRequest, autocompletePlayers, embed } = require("../helpers");

module.exports = {
  adminOnly: true,
  data: new SlashCommandBuilder()
    .setName("remove")
    .setDescription("Remove a player from HAWK SMP")
    .addStringOption((option) => option.setName("player").setDescription("Player to remove").setRequired(true).setAutocomplete(true)),
  autocomplete: autocompletePlayers,
  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });
    const name = interaction.options.getString("player");
    await apiRequest("/api/admin", { method: "POST", body: { action: "remove_player", name } });
    await interaction.editReply({ embeds: [embed("Player removed", `**${name}** was removed from HAWK SMP.`)] });
  }
};
