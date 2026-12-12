"use strict";

const { SlashCommandBuilder } = require("discord.js");
const sharp = require("sharp");
const { apiRequest, autocompletePlayers, embed, getPlayer, isAdmin } = require("../helpers");

const MAX_SKIN_BYTES = 200 * 1024;

function isJavaName(name) {
  return typeof name === "string" && name.length >= 3 && name.length <= 16 &&
    [...name].every((character) => /[A-Za-z0-9_]/.test(character));
}

async function makeAvatar(attachment) {
  if (attachment.contentType !== "image/png" || attachment.size > MAX_SKIN_BYTES) {
    throw new Error("Upload a PNG skin no larger than 200 KB.");
  }
  const response = await fetch(attachment.url, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error("Could not download that skin image.");
  const chunks = [];
  let downloadedBytes = 0;
  if (response.body) {
    const reader = response.body.getReader();
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      downloadedBytes += value.byteLength;
      if (downloadedBytes > MAX_SKIN_BYTES) {
        await reader.cancel();
        throw new Error("Skin image must be no larger than 200 KB.");
      }
      chunks.push(Buffer.from(value));
    }
  } else {
    const body = Buffer.from(await response.arrayBuffer());
    if (body.length > MAX_SKIN_BYTES) throw new Error("Skin image must be no larger than 200 KB.");
    chunks.push(body);
    downloadedBytes = body.length;
  }
  const input = Buffer.concat(chunks, downloadedBytes);

  let image;
  try {
    image = sharp(input, { limitInputPixels: 16_384 }).rotate();
    const metadata = await image.metadata();
    if (metadata.format !== "png" || ![[64, 64], [64, 32], [128, 128]].some(([w, h]) => metadata.width === w && metadata.height === h)) {
      throw new Error("Skin must be a PNG sized 64×64, 64×32, or 128×128.");
    }
    const scale = metadata.width / 64;
    const face = await sharp(input).extract({ left: 8 * scale, top: 8 * scale, width: 8 * scale, height: 8 * scale }).png().toBuffer();
    const hat = await sharp(input).extract({ left: 40 * scale, top: 8 * scale, width: 8 * scale, height: 8 * scale }).png().toBuffer();
    const [face64, hat64] = await Promise.all([
      sharp(face).resize(64, 64, { kernel: sharp.kernel.nearest }).png().toBuffer(),
      sharp(hat).resize(64, 64, { kernel: sharp.kernel.nearest }).png().toBuffer()
    ]);
    const output = await sharp(face64)
      .composite([{ input: hat64, left: 0, top: 0 }])
      .png()
      .toBuffer();
    return `data:image/png;base64,${output.toString("base64")}`;
  } catch (error) {
    if (error.message.startsWith("Skin must")) throw error;
    throw new Error("That file could not be processed as a valid PNG skin.");
  }
}

module.exports = {
  adminOnly: false,
  data: new SlashCommandBuilder()
    .setName("skin")
    .setDescription("Set a player's face avatar from a skin PNG or Java username")
    .addStringOption((option) => option.setName("player").setDescription("Player (your display name for self-service)").setRequired(true).setAutocomplete(true))
    .addAttachmentOption((option) => option.setName("file").setDescription("64x64 or 64x32 PNG skin (up to 128x128 HD)"))
    .addStringOption((option) => option.setName("java").setDescription("Java username for skin lookup")),
  autocomplete: autocompletePlayers,
  async execute(interaction) {
    await interaction.deferReply({ ephemeral: true });
    const name = interaction.options.getString("player");
    const attachment = interaction.options.getAttachment("file");
    const java = interaction.options.getString("java");
    if (Boolean(attachment) === Boolean(java)) {
      throw new Error("Provide either a PNG skin file or a Java username.");
    }
    const admin = isAdmin(interaction);
    if (!admin) {
      const member = interaction.member;
      const displayName = member?.displayName || member?.user?.globalName || member?.user?.username || "";
      if (displayName.toLowerCase() !== name.toLowerCase()) {
        throw new Error("You can only set a skin for the player matching your Discord display name. Admins can update anyone.");
      }
    }
    const existing = await getPlayer(name);
    if (!existing) throw new Error("Player not found. Ask an admin to add you first.");

    if (attachment) {
      const avatar = await makeAvatar(attachment);
      await apiRequest("/api/admin", { method: "POST", body: { action: "set_avatar", name, avatar } });
      await interaction.editReply({ embeds: [embed("Skin updated", `A custom avatar was set for **${existing.player.name}**.`)] });
      return;
    }
    if (!isJavaName(java)) throw new Error("Java usernames must be 3-16 letters, numbers, or underscores.");
    await apiRequest("/api/admin", { method: "POST", body: { action: "set_java", name, java } });
    await interaction.editReply({ embeds: [embed("Skin lookup enabled", `**${existing.player.name}** will use the Minecraft skin for **${java}**.`)] });
  },
  makeAvatar
};
