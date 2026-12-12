"use strict";

const { SlashCommandBuilder } = require("discord.js");
const { apiRequest, autocompletePlayers, autocompleteTeams, embed, teamFor, teamLabel } = require("../helpers");

module.exports = {
  adminOnly: true,
  data: new SlashCommandBuilder()
    .setName("draft")
    .setDescription("Move an undrafted player to a team")
    .addStringOption((option) => option.setName("player").setDescription("Player to draft").setRequired(true).setAutocomplete(true))
    .addStringOption((option) => option.setName("team").setDescription("Destination team").setRequired(true).setAutocomplete(true)),
  async autocomplete(interaction) {
    if (interaction.options.getFocused(true).name === "team") return autocompleteTeams(interaction);
    return autocompletePlayers(interaction);
  },
  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });
    const player = interaction.options.getString("player");
    const team = teamFor(interaction.options.getString("team"));
    await apiRequest("/api/admin", { method: "POST", body: { action: "draft", name: player, team: team.id } });
    await interaction.editReply({ embeds: [embed("Player drafted", `**${player}** joined ${teamLabel(team)}.`, team)] });
  }
};
