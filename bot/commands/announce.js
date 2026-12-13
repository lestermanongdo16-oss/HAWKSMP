"use strict";

const { MessageFlags, SlashCommandBuilder } = require("discord.js");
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
      .setDescription("Role to ping with the announcement")),
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const text = interaction.options.getString("text");
    const role = interaction.options.getRole("tag");
    await interaction.channel.send({
      content: role ? `<@&${role.id}>` : undefined,
      embeds: [embed("HAWK SMP · Announcement", text, null)],
      allowedMentions: { roles: role ? [role.id] : [], parse: [] }
    });
    await interaction.editReply({
      embeds: [embed("Announcement sent", role ? `Posted and tagged ${role}.` : "Posted.", null)]
    });
  }
};
