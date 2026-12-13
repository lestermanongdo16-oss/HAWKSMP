"use strict";

const { ChannelType, MessageFlags, PermissionFlagsBits, SlashCommandBuilder } = require("discord.js");
const { VoiceConnectionStatus, entersState, getVoiceConnection, joinVoiceChannel } = require("@discordjs/voice");
const { embed } = require("../helpers");

module.exports = {
  adminOnly: true,
  data: new SlashCommandBuilder()
    .setName("connect")
    .setDescription("Make the bot join a voice channel")
    .addChannelOption((option) => option
      .setName("vc")
      .setDescription("Voice channel to join")
      .setRequired(true)
      .addChannelTypes(ChannelType.GuildVoice, ChannelType.GuildStageVoice)),
  async execute(interaction) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const channel = interaction.options.getChannel("vc");
    const me = interaction.guild.members.me;
    const permissions = channel.permissionsFor(me);
    if (!permissions?.has([PermissionFlagsBits.ViewChannel, PermissionFlagsBits.Connect])) {
      throw new Error(`I need the View Channel and Connect permissions in ${channel.name}.`);
    }

    getVoiceConnection(interaction.guildId)?.destroy();
    const connection = joinVoiceChannel({
      channelId: channel.id,
      guildId: interaction.guildId,
      adapterCreator: interaction.guild.voiceAdapterCreator,
      selfDeaf: true
    });
    try {
      await entersState(connection, VoiceConnectionStatus.Ready, 15_000);
    } catch {
      connection.destroy();
      throw new Error(`I could not join ${channel.name}. Try again in a moment.`);
    }
    await interaction.editReply({ embeds: [embed("Connected", `Joined ${channel}.`, null)] });
  }
};
