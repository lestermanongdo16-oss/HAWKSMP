"use strict";

const { SlashCommandBuilder } = require("discord.js");
const { apiRequest, embed, teamFor, teamLabel, teams } = require("../helpers");

const tierChoices = [
  { name: "Unranked", value: "unranked" },
  ...["S", "A", "B", "C", "D", "F", ...Array.from({ length: 5 }, (_, i) => [`HT${i + 1}`, `LT${i + 1}`]).flat()]
    .map((tier) => ({ name: tier, value: tier }))
];

module.exports = {
  adminOnly: true,
  data: new SlashCommandBuilder()
    .setName("addplayer")
    .setDescription("Add a player to a team or the undrafted list")
    .addStringOption((option) => option.setName("name").setDescription("Player name").setRequired(true))
    .addStringOption((option) => option
      .setName("team")
      .setDescription("Team (leave empty for undrafted)")
      .addChoices(...teams.map((team) => ({ name: teamLabel(team), value: team.id }))))
    .addStringOption((option) => option.setName("tier").setDescription("Player tier").addChoices(...tierChoices)),
  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });
    const teamId = interaction.options.getString("team");
    const team = teamId ? teamFor(teamId) : null;
    const tier = interaction.options.getString("tier");
    const data = await apiRequest("/api/admin", {
      method: "POST",
      body: { action: "add_player", name: interaction.options.getString("name"), team: teamId, tier: tier === "unranked" || !tier ? "" : tier }
    });
    const player = data.data.teams.flatMap((item) => item.players).concat(data.data.undrafted)
      .find((item) => item.name.toLowerCase() === interaction.options.getString("name").toLowerCase());
    await interaction.editReply({ embeds: [embed("Player added", `**${player.name}** added to ${team ? teamLabel(team) : "undrafted"}${player.tier ? ` · Tier **${player.tier}**` : ""}.`, team)] });
  }
};
