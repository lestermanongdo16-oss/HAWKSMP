"use strict";

const { MessageFlags, SlashCommandBuilder } = require("discord.js");
const { apiRequest, embed } = require("../helpers");

module.exports = {
  adminOnly: true,
  data: new SlashCommandBuilder()
    .setName("stopcountdown")
    .setDescription("Stop the running countdown (Discord post and website)"),
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const { countdown } = await apiRequest("/api/teams");
    if (!countdown) throw new Error("No countdown is running.");
    await apiRequest("/api/admin", { method: "POST", body: { action: "stop_countdown" } });
    if (countdown.channelId && countdown.messageId) {
      try {
        const channel = await interaction.client.channels.fetch(countdown.channelId);
        const message = await channel.messages.fetch(countdown.messageId);
        await message.edit({ embeds: [embed(`HAWK SMP \u00b7 ${countdown.title || "Countdown"}`, "This countdown was stopped.", null)] });
      } catch (error) {
        console.error("Could not update the countdown message:", error.message);
      }
    }
    await interaction.editReply({ embeds: [embed("Countdown stopped", "It is removed from the website and the Discord post was updated.", null)] });
  }
};
