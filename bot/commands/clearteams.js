"use strict";

const { MessageFlags, SlashCommandBuilder } = require("discord.js");
const { apiRequest, embed } = require("../helpers");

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
    await apiRequest("/api/admin", { method: "POST", body: { action: "clear_teams" } });
    await interaction.editReply({ embeds: [embed("Teams cleared", "All team lists are empty and every team is at 0 kills. Undrafted players were kept. Use /teamleader to set each team's leader.", null)] });
  }
};
