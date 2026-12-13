"use strict";

const { ChannelType, MessageFlags, SlashCommandBuilder } = require("discord.js");
const { embed } = require("../helpers");

const UNITS = { minutes: 60, hours: 3600, days: 86400 };

module.exports = {
  adminOnly: true,
  data: new SlashCommandBuilder()
    .setName("countdown")
    .setDescription("Post a live countdown")
    .addIntegerOption((option) => option
      .setName("time")
      .setDescription("How long to count down")
      .setRequired(true)
      .setMinValue(1)
      .setMaxValue(3650))
    .addStringOption((option) => option
      .setName("unit")
      .setDescription("Unit of time (default: days)")
      .addChoices(
        { name: "minutes", value: "minutes" },
        { name: "hours", value: "hours" },
        { name: "days", value: "days" }
      ))
    .addStringOption((option) => option
      .setName("title")
      .setDescription("What the countdown is for")
      .setMaxLength(200))
    .addChannelOption((option) => option
      .setName("channel")
      .setDescription("Channel to post in (default: this channel)")
      .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)),
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const time = interaction.options.getInteger("time");
    const unit = interaction.options.getString("unit") || "days";
    const title = interaction.options.getString("title") || "Countdown";
    const target = interaction.options.getChannel("channel") || interaction.channel;
    const end = Math.floor(Date.now() / 1000) + time * UNITS[unit];

    const card = embed(`HAWK SMP · ${title}`, `Ends <t:${end}:R>\n<t:${end}:F>`, null);
    await target.send({ embeds: [card], allowedMentions: { parse: [] } });
    await interaction.editReply({
      embeds: [embed("Countdown started", `Posted in ${target}: ${time} ${unit} from now.`, null)]
    });
  }
};
