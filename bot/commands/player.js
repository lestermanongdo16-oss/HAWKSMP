"use strict";

const { AttachmentBuilder, SlashCommandBuilder } = require("discord.js");
const { autocompletePlayers, embed, formatTier, getPlayer } = require("../helpers");

module.exports = {
  adminOnly: false,
  data: new SlashCommandBuilder()
    .setName("player")
    .setDescription("Show a player's HAWK SMP profile")
    .addStringOption((option) => option.setName("name").setDescription("Player name").setRequired(true).setAutocomplete(true)),
  autocomplete: autocompletePlayers,
  async execute(interaction) {
    await interaction.deferReply();
    const name = interaction.options.getString("name");
    const result = await getPlayer(name);
    if (!result) throw new Error("Player not found.");

    const { player, team } = result;
    const card = embed(player.name, [
      `**Tier:** ${formatTier(player.tier)}`,
      `**Team:** ${team ? `${team.emoji} ${team.name}` : "Undrafted"}`
    ].join("\n"), team);
    const options = {};
    if (player.avatar && /^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(player.avatar)) {
      const image = Buffer.from(player.avatar.slice("data:image/png;base64,".length), "base64");
      options.files = [new AttachmentBuilder(image, { name: "player-avatar.png" })];
      card.setThumbnail("attachment://player-avatar.png");
    } else if (player.java) {
      card.setThumbnail(`https://mc-heads.net/avatar/${encodeURIComponent(player.java)}/64`);
    }
    await interaction.editReply({ embeds: [card], ...options });
  }
};
