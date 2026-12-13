"use strict";

const { ChannelType, MessageFlags, SlashCommandBuilder } = require("discord.js");
const { embed } = require("../helpers");

module.exports = {
  adminOnly: true,
  data: new SlashCommandBuilder()
    .setName("announce")
    .setDescription("Post an announcement in this channel")
    .addStringOption((option) => option
      .setName("text")
      .setDescription("Announcement text")
      .setRequired(true)
      .setMaxLength(2000))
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
    const logo = interaction.client.user.displayAvatarURL({ extension: "png", size: 256 });
    const card = embed("Announcement", text, null)
      .setAuthor({ name: "HAWK SMP", iconURL: logo })
      .setThumbnail(logo);
    const target = interaction.options.getChannel("channel") || interaction.channel;
    await target.send({
      content: role ? `<@&${role.id}>` : undefined,
      embeds: [card],
      allowedMentions: { roles: role ? [role.id] : [], parse: [] }
    });
    await interaction.editReply({
      embeds: [embed("Announcement sent", role ? `Posted in ${target} and tagged ${role}.` : `Posted in ${target}.`, null)]
    });
  }
};
