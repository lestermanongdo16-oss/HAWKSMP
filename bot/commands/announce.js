"use strict";

const path = require("node:path");
const {
  AttachmentBuilder,
  ChannelType,
  ContainerBuilder,
  MediaGalleryBuilder,
  MessageFlags,
  SeparatorBuilder,
  SeparatorSpacingSize,
  SlashCommandBuilder,
  TextDisplayBuilder
} = require("discord.js");
const { embed } = require("../helpers");

const BANNER = path.join(__dirname, "..", "..", "assets", "hawk-announcement.png");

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

    const container = new ContainerBuilder()
      .setAccentColor(0xe23d3d)
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({ media: { url: "attachment://hawk-announcement.png" } }))
      .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(text));
    if (role) {
      container
        .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
        .addTextDisplayComponents(new TextDisplayBuilder().setContent(`<@&${role.id}>`));
    }

    await target.send({
      flags: MessageFlags.IsComponentsV2,
      components: [container],
      files: [new AttachmentBuilder(BANNER, { name: "hawk-announcement.png" })],
      allowedMentions: { roles: role ? [role.id] : [], parse: [] }
    });
    await interaction.editReply({
      embeds: [embed("Announcement sent", role ? `Posted in ${target} and tagged ${role}.` : `Posted in ${target}.`, null)]
    });
  }
};
