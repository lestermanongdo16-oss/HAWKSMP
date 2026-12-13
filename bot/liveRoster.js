"use strict";

const fs = require("node:fs");
const path = require("node:path");
const {
  AttachmentBuilder,
  ContainerBuilder,
  MediaGalleryBuilder,
  MessageFlags,
  SeparatorBuilder,
  SeparatorSpacingSize,
  TextDisplayBuilder
} = require("discord.js");
const { apiRequest, formatTier, teams } = require("./helpers");

const STATE_PATH = process.env.ROSTER_STATE_PATH || path.join(__dirname, "..", "roster-live.json");
const MIN_SECONDS = 10;
const MAX_SECONDS = 3600;
const timers = new Map();

const DATA_URL = /^data:image\/png;base64,([A-Za-z0-9+/]+={0,2})$/;

// Builds the roster as a Components V2 message: one container with, per team,
// its name and kills, its players, and a gallery of the players' avatars.
async function buildRoster() {
  const data = await apiRequest("/api/teams");
  const files = [];
  const container = new ContainerBuilder().setAccentColor(0xbd8b24)
    .addTextDisplayComponents(new TextDisplayBuilder().setContent("# HAWK SMP · Team roster\nCurrent kills and drafted players."));
  for (const config of teams) {
    const team = data.teams.find((item) => item.id === config.id) || { kills: 0, players: [] };
    const players = team.players.slice(0, 10);
    const lines = players.length
      ? players.map((player) => `${team.leader === player.name ? "\ud83d\udc51 " : "• "}${player.name} (${formatTier(player.tier)})${team.leader === player.name ? " **Team Leader**" : ""}`).join("\n")
      : "No players yet";
    container
      .addSeparatorComponents(new SeparatorBuilder().setDivider(true).setSpacing(SeparatorSpacingSize.Small))
      .addTextDisplayComponents(new TextDisplayBuilder().setContent(`## ${config.emoji} ${config.name} · ${team.kills} kills\n${lines}`));
    const items = [];
    for (const player of players) {
      const match = typeof player.avatar === "string" ? DATA_URL.exec(player.avatar) : null;
      if (match) {
        const name = `avatar-${files.length}.png`;
        files.push(new AttachmentBuilder(Buffer.from(match[1], "base64"), { name }));
        items.push({ media: { url: `attachment://${name}` }, description: player.name });
      } else if (player.java) {
        items.push({ media: { url: `https://mc-heads.net/avatar/${encodeURIComponent(player.java)}/128` }, description: player.name });
      }
    }
    if (items.length) container.addMediaGalleryComponents(new MediaGalleryBuilder().addItems(items));
  }
  return { flags: MessageFlags.IsComponentsV2, components: [container], files, allowedMentions: { parse: [] } };
}

function loadState() {
  try {
    const parsed = JSON.parse(fs.readFileSync(STATE_PATH, "utf8"));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveState(entries) {
  fs.writeFileSync(STATE_PATH, JSON.stringify(entries, null, 2));
}

function stop(channelId) {
  clearInterval(timers.get(channelId));
  timers.delete(channelId);
}

async function refresh(client, entry) {
  try {
    const channel = await client.channels.fetch(entry.channelId);
    const payload = await buildRoster();
    const message = await channel.messages.fetch(entry.messageId);
    await message.edit({ ...payload, attachments: [] });
  } catch (error) {
    if ([10003, 10008, 50001, 50013].includes(error.code)) {
      stop(entry.channelId);
      saveState(loadState().filter((item) => item.channelId !== entry.channelId));
      console.error(`Live roster in channel ${entry.channelId} removed:`, error.message);
    } else {
      console.error(`Live roster refresh failed in channel ${entry.channelId}:`, error.message);
    }
  }
}

function schedule(client, entry) {
  stop(entry.channelId);
  timers.set(entry.channelId, setInterval(() => refresh(client, entry), entry.seconds * 1000));
}

async function startLive(client, channel, seconds) {
  const message = await channel.send(await buildRoster());
  const entry = { channelId: channel.id, messageId: message.id, seconds };
  saveState([...loadState().filter((item) => item.channelId !== channel.id), entry]);
  schedule(client, entry);
  return message;
}

function resumeAll(client) {
  for (const entry of loadState()) schedule(client, entry);
}

module.exports = { MAX_SECONDS, MIN_SECONDS, buildRoster, resumeAll, startLive };
