"use strict";

const { MessageFlags, SlashCommandBuilder } = require("discord.js");
const { apiRequest, autocompletePlayers, autocompleteTeams, embed, teamFor, teamLabel } = require("../helpers");
const { assignLeaderRole, removeLeaderRole } = require("../teamRoles");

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
    const currentData = await apiRequest("/api/teams");
    const currentTeam = currentData.teams.find((item) => item.id === team.id);
    const previousLeader = currentTeam?.leader;
    const previousPlayer = currentTeam?.players.find((player) => player.name.toLowerCase() === previousLeader?.toLowerCase());
    const result = await apiRequest("/api/admin", { method: "POST", body: { action: "set_leader", team: team.id, name } });
    const updatedTeam = result.data.teams.find((item) => item.id === team.id);
    const leaderName = updatedTeam.leader;
    const leader = updatedTeam.players.find((player) => player.name.toLowerCase() === leaderName.toLowerCase());
    const roleWarnings = [];

    if (previousLeader && previousLeader.toLowerCase() !== leaderName.toLowerCase() && previousPlayer?.discordId) {
      try {
        await removeLeaderRole(interaction.guild, previousPlayer.discordId, team);
      } catch (error) {
        console.error(`Previous leader ${previousLeader} changed but their role could not be removed:`, error.message);
        roleWarnings.push(`Couldn't remove the old leader role: ${error.message}`);
      }
    }

    if (leader?.discordId) {
      try {
        await assignLeaderRole(interaction.guild, leader.discordId, team);
      } catch (error) {
        console.error(`Leader ${leaderName} was set but leader role assignment failed:`, error.message);
        roleWarnings.push(`Couldn't assign the leader role: ${error.message}`);
      }
    } else {
      roleWarnings.push("No Discord account is linked to this player, so the leader role couldn't be assigned.");
    }

    const warning = roleWarnings.length ? `\n\n⚠️ ${roleWarnings.join("\n⚠️ ")}` : "";
    await interaction.editReply({
      embeds: [embed("Team leader set", `**${leaderName}** is now the leader of ${teamLabel(team)}.${warning}`, team)]
    });
  }
};
