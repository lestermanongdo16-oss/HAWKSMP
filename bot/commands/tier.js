"use strict";

const { SlashCommandBuilder } = require("discord.js");
const { apiRequest, autocompletePlayers, embed } = require("../helpers");

const tiers = [
  { name: "Unranked", value: "unranked" },
  ...["S", "A", "B", "C", "D", "F", ...Array.from({ length: 5 }, (_, i) => [`HT${i + 1}`, `LT${i + 1}`]).flat()]
    .map((tier) => ({ name: tier, value: tier }))
];

module.exports = {
  adminOnly: true,
  data: new SlashCommandBuilder()
    .setName("tier")
    .setDescription("Set a player's tier")
    .addStringOption((option) => option.setName("player").setDescription("Player").setRequired(true).setAutocomplete(true))
    .addStringOption((option) => option.setName("tier").setDescription("New tier").setRequired(true).addChoices(...tiers)),
  autocomplete: autocompletePlayers,
  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });
    const name = interaction.options.getString("player");
    const value = interaction.options.getString("tier");
    const tier = value === "unranked" ? "" : value;
    await apiRequest("/api/admin", { method: "POST", body: { action: "set_tier", name, tier } });
    await interaction.editReply({ embeds: [embed("Tier updated", `**${name}** is now ${tier ? `ranked **${tier}**` : "unranked"}.`)] });
  }
};
