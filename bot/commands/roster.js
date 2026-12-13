"use strict";

const { ChannelType, MessageFlags, SlashCommandBuilder } = require("discord.js");
const { embed, isAdmin } = require("../helpers");
const { MAX_SECONDS, MIN_SECONDS, buildRosterEmbed, startLive } = require("../liveRoster");

module.exports = {
  adminOnly: false,
  data: new SlashCommandBuilder()
    .setName("roster")
    .setDescription("Show all HAWK SMP teams and their members")
    .addChannelOption((option) => option
      .setName("channel")
      .setDescription("Post a live roster in this channel (admin only)")
      .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
    .addIntegerOption((option) => option
      .setName("seconds")
      .setDescription(`Refresh the live roster every N seconds (${MIN_SECONDS}-${MAX_SECONDS}, default 60)`)
      .setMinValue(MIN_SECONDS)
      .setMaxValue(MAX_SECONDS)),
  async execute(interaction) {
    const channel = interaction.options.getChannel("channel");
    if (!channel) {
      await interaction.deferReply();
      await interaction.editReply({ embeds: [await buildRosterEmbed()] });
      return;
    }
    if (!isAdmin(interaction)) {
      await interaction.reply({
        embeds: [embed("Admin only", "You need the configured HAWK SMP admin role to post a live roster.")],
        flags: MessageFlags.Ephemeral
      });
      return;
    }
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const seconds = interaction.options.getInteger("seconds") ?? 60;
    await startLive(interaction.client, channel, seconds);
    await interaction.editReply({
      embeds: [embed("Live roster started", `Posted in ${channel} and refreshing every ${seconds} seconds.`, null)]
    });
  }
};
