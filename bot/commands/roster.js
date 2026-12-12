"use strict";

const { SlashCommandBuilder } = require("discord.js");
const { apiRequest, embed, teams } = require("../helpers");

module.exports = {
  adminOnly: false,
  data: new SlashCommandBuilder()
    .setName("roster")
    .setDescription("Show all HAWK SMP teams and their members"),
  async execute(interaction) {
    await interaction.deferReply();
    const data = await apiRequest("/api/teams");
    const card = embed("HAWK SMP · Team roster", "Current kills and drafted players.", null);
    for (const config of teams) {
      const team = data.teams.find((item) => item.id === config.id);
      const members = team.players.length
        ? team.players.map((player) => `• ${player.name}${player.tier ? ` (${player.tier})` : ""}`).join("\n")
        : "No players yet";
      card.addFields({
        name: `${config.emoji} ${config.name} · ${team.kills} kills`,
        value: members,
        inline: true
      });
    }
    await interaction.editReply({ embeds: [card] });
  }
};
