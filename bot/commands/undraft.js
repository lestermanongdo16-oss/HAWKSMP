"use strict";

const { SlashCommandBuilder } = require("discord.js");
const { apiRequest, autocompletePlayers, embed, getPlayer } = require("../helpers");
const { removeLeaderRole, removeTeamRoles } = require("../teamRoles");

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
    const found = await getPlayer(name);
    await apiRequest("/api/admin", { method: "POST", body: { action: "undraft", name } });
    const roleWarnings = [];
    if (found?.player.discordId) {
      try {
        await removeTeamRoles(interaction.guild, found.player.discordId);
      } catch (error) {
        console.error(`Player ${name} was undrafted but team role removal failed:`, error.message);
        roleWarnings.push(`Couldn't remove the team role: ${error.message}`);
      }
      if (found.team?.leader?.toLowerCase() === found.player.name.toLowerCase()) {
        try {
          await removeLeaderRole(interaction.guild, found.player.discordId, found.team);
        } catch (error) {
          console.error(`Player ${name} was undrafted but leader role removal failed:`, error.message);
          roleWarnings.push(`Couldn't remove the leader role: ${error.message}`);
        }
      }
    }
    const warning = roleWarnings.length ? `\n\n⚠️ ${roleWarnings.join("\n⚠️ ")}` : "";
    await interaction.editReply({
      embeds: [embed("Player undrafted", `**${name}** is now undrafted.${warning}`)]
    });
  }
};
