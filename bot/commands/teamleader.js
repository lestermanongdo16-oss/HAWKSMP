"use strict";

const { MessageFlags, SlashCommandBuilder } = require("discord.js");
const { apiRequest, autocompletePlayers, autocompleteTeams, embed, teamFor, teamLabel } = require("../helpers");

module.exports = {
  adminOnly: true,
  data: new SlashCommandBuilder()
    .setName("teamleader")
    .setDescription("Set a team's leader (adds the player to the team if needed)")
    .addStringOption((option) => option.setName("team").setDescription("Team").setRequired(true).setAutocomplete(true))
    .addStringOption((option) => option.setName("player").setDescription("Player name").setRequired(true).setAutocomplete(true)),
  async autocomplete(interaction) {
    if (interaction.options.getFocused(true).name === "team") return autocompleteTeams(interaction);
    return autocompletePlayers(interaction);
  },
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const team = teamFor(interaction.options.getString("team"));
    if (!team) throw new Error("Unknown team.");
    const name = interaction.options.getString("player");
    await apiRequest("/api/admin", { method: "POST", body: { action: "set_leader", team: team.id, name } });
    await interaction.editReply({ embeds: [embed("Team leader set", `**${name}** is now the leader of ${teamLabel(team)}.`, team)] });
  }
};
