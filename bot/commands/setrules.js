"use strict";

const { AttachmentBuilder, ChannelType, MessageFlags, SlashCommandBuilder } = require("discord.js");
const { embed } = require("../helpers");
const { renderAnnouncementCard } = require("../announcementCard");

module.exports = {
  adminOnly: true,
  data: new SlashCommandBuilder()
    .setName("setrules")
    .setDescription("Post a server rule with its description and punishment")
    .addIntegerOption((option) => option
      .setName("rule")
      .setDescription("Rule number")
      .setRequired(true)
      .setMinValue(1)
      .setMaxValue(999))
    .addStringOption((option) => option
      .setName("text")
      .setDescription("Short rule title")
      .setRequired(true)
      .setMaxLength(200))
    .addStringOption((option) => option
      .setName("description")
      .setDescription("Explain the rule")
      .setRequired(true)
      .setMaxLength(2000))
    .addStringOption((option) => option
      .setName("punishment")
      .setDescription("What happens if the rule is broken")
      .setRequired(true)
      .setMaxLength(1000))
    .addChannelOption((option) => option
      .setName("channel")
      .setDescription("Channel to post in (default: this channel)")
      .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)),
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const rule = interaction.options.getInteger("rule", true);
    const text = interaction.options.getString("text", true);
    const description = interaction.options.getString("description", true);
    const punishment = interaction.options.getString("punishment", true);
    const target = interaction.options.getChannel("channel") || interaction.channel;

    const card = await renderAnnouncementCard({
      label: "Server Rules",
      title: `Rule ${rule}: ${text}`,
      sections: [
        { heading: "Description", text: description },
        { heading: "Punishment", text: punishment }
      ]
    });

    await target.send({
      files: [new AttachmentBuilder(card.buffer, {
        name: "hawk-announcement.png",
        description: card.description
      })],
      allowedMentions: { parse: [] }
    });
    await interaction.editReply({
      embeds: [embed("Rule posted", `Rule ${rule} was posted in ${target}.`, null)]
    });
  }
};
