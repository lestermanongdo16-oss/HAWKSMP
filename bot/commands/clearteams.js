"use strict";

const { MessageFlags, SlashCommandBuilder } = require("discord.js");
const { apiRequest, embed } = require("../helpers");
const { removeLeaderRole, removeTeamRoles } = require("../teamRoles");

module.exports = {
  adminOnly: true,
  data: new SlashCommandBuilder()
    .setName("clearteams")
    .setDescription("Remove every player from every team and reset all team kills to 0")
    .addBooleanOption((option) => option
      .setName("confirm")
      .setDescription("Set to true to confirm. This cannot be undone.")
      .setRequired(true)),
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    if (!interaction.options.getBoolean("confirm")) throw new Error("Nothing changed. Set confirm to true to clear the teams.");
    const currentData = await apiRequest("/api/teams");
    await apiRequest("/api/admin", { method: "POST", body: { action: "clear_teams" } });
    const roleWarnings = [];
    for (const team of currentData.teams) {
      for (const player of team.players) {
        if (!player.discordId) continue;
        try {
          await removeTeamRoles(interaction.guild, player.discordId);
        } catch (error) {
          console.error(`Teams were cleared but team role cleanup failed for ${player.name}:`, error.message);
          roleWarnings.push(`Couldn't remove a team role from ${player.name}.`);
        }
        if (team.leader?.toLowerCase() === player.name.toLowerCase()) {
          try {
            await removeLeaderRole(interaction.guild, player.discordId, team);
          } catch (error) {
            console.error(`Teams were cleared but leader role cleanup failed for ${player.name}:`, error.message);
            roleWarnings.push(`Couldn't remove the leader role from ${player.name}.`);
          }
        }
      }
    }
    const warning = roleWarnings.length ? `\n\n⚠️ ${[...new Set(roleWarnings)].join("\n⚠️ ")}` : "";
    await interaction.editReply({
      embeds: [embed(
        "Teams cleared",
        `All team lists are empty and every team is at 0 kills. Undrafted players were kept. Use /teamleader to set each team's leader.${warning}`,
        null
      )]
    });
  }
};
