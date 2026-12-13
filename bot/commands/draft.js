"use strict";

const { SlashCommandBuilder } = require("discord.js");
const { apiRequest, autocompletePlayers, autocompleteTeams, embed, teamFor, teamLabel } = require("../helpers");
const { assignTeamRole } = require("../teamRoles");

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
    const result = await apiRequest("/api/admin", { method: "POST", body: { action: "draft", name: player, team: team.id } });
    const draftedPlayer = result.data.teams
      .find((item) => item.id === team.id)
      .players.find((item) => item.name.toLowerCase() === player.toLowerCase());
    let roleWarning = "";
    if (draftedPlayer?.discordId) {
      try {
        await assignTeamRole(interaction.guild, draftedPlayer.discordId, team);
      } catch (error) {
        console.error(`Player ${player} was drafted but team role assignment failed:`, error.message);
        roleWarning = `\n\n⚠️ Player drafted, but I couldn't assign the team role: ${error.message}`;
      }
    } else {
      roleWarning = "\n\n⚠️ No Discord account is linked to this player, so I couldn't assign the team role.";
    }
    await interaction.editReply({
      embeds: [embed("Player drafted", `**${player}** joined ${teamLabel(team)}.${roleWarning}`, team)]
    });
  }
};
