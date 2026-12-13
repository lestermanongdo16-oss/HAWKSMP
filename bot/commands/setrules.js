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

    const card = new ContainerBuilder()
      .setAccentColor(0xe23d3d)
      .addMediaGalleryComponents(new MediaGalleryBuilder().addItems({
        media: { url: "attachment://hawk-announcement.png" }
      }))
      .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(
        `## RULE ${rule}: ${text}\n\n${description}\n\n**Punishment**\n${punishment}`
      ));

    await target.send({
      flags: MessageFlags.IsComponentsV2,
      components: [card],
      files: [new AttachmentBuilder(BANNER, { name: "hawk-announcement.png" })],
      allowedMentions: { parse: [] }
    });
    await interaction.editReply({
      embeds: [embed("Rule posted", `Rule ${rule} was posted in ${target}.`, null)]
    });
  }
};
