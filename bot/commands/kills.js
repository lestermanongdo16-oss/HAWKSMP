"use strict";

const { SlashCommandBuilder } = require("discord.js");
const { apiRequest, autocompleteTeams, embed, teamFor, teamLabel } = require("../helpers");

module.exports = {
  adminOnly: true,
  data: new SlashCommandBuilder()
    .setName("kills")
    .setDescription("Set a team's kill total")
    .addStringOption((option) => option.setName("team").setDescription("Team").setRequired(true).setAutocomplete(true))
    .addIntegerOption((option) => option.setName("amount").setDescription("Non-negative kill total").setRequired(true).setMinValue(0)),
  autocomplete: autocompleteTeams,
  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });
    const team = teamFor(interaction.options.getString("team"));
    const kills = interaction.options.getInteger("amount");
    await apiRequest("/api/admin", { method: "POST", body: { action: "set_kills", team: team.id, kills } });
    await interaction.editReply({ embeds: [embed("Kills updated", `${teamLabel(team)} now has **${kills}** kills.`, team)] });
  }
};
