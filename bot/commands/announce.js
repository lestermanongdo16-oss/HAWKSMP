"use strict";

const {
  AttachmentBuilder,
  ChannelType,
  MessageFlags,
  SlashCommandBuilder,
} = require("discord.js");
const { embed } = require("../helpers");
const { renderAnnouncementCard } = require("../announcementCard");

module.exports = {
  adminOnly: true,
  data: new SlashCommandBuilder()
    .setName("announce")
    .setDescription("Post an announcement in this channel")
    .addStringOption((option) => option
      .setName("text")
      .setDescription("Announcement text")
      .setRequired(true)
      .setMaxLength(3000))
    .addRoleOption((option) => option
      .setName("tag")
      .setDescription("Role to ping with the announcement"))
    .addChannelOption((option) => option
      .setName("channel")
      .setDescription("Channel to post in (default: this channel)")
      .addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement)),
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const text = interaction.options.getString("text");
    const role = interaction.options.getRole("tag");
    const target = interaction.options.getChannel("channel") || interaction.channel;
    const card = await renderAnnouncementCard({
      label: "Announcement",
      title: text,
      sections: []
    });

    if (role) {
      await target.send({ content: `<@&${role.id}>`, allowedMentions: { roles: [role.id], parse: [] } });
    }
    await target.send({
      files: [new AttachmentBuilder(card.buffer, {
        name: "hawk-announcement.png",
        description: card.description
      })],
      allowedMentions: { parse: [] }
    });
    await interaction.editReply({
      embeds: [embed("Announcement sent", role ? `Posted in ${target} and tagged ${role}.` : `Posted in ${target}.`, null)]
    });
  }
};
