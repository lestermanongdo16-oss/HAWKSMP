"use strict";

const fs = require("node:fs");
const path = require("node:path");
const { apiRequest, embed, formatTier, teams } = require("./helpers");

const STATE_PATH = process.env.ROSTER_STATE_PATH || path.join(__dirname, "..", "roster-live.json");
const MIN_SECONDS = 10;
const MAX_SECONDS = 3600;
const timers = new Map();

async function buildRosterEmbed() {
  const data = await apiRequest("/api/teams");
  const card = embed("HAWK SMP · Team roster", "Current kills and drafted players.", null);
  for (const config of teams) {
    const team = data.teams.find((item) => item.id === config.id);
    const members = team.players.length
      ? team.players.map((player) => `• ${player.name} (${formatTier(player.tier)})`).join("\n")
      : "No players yet";
    card.addFields({ name: `${config.emoji} ${config.name} · ${team.kills} kills`, value: members, inline: true });
  }
  return card;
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
    const card = await buildRosterEmbed();
    const message = await channel.messages.fetch(entry.messageId);
    await message.edit({ embeds: [card] });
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
  const card = await buildRosterEmbed();
  const message = await channel.send({ embeds: [card] });
  const entry = { channelId: channel.id, messageId: message.id, seconds };
  saveState([...loadState().filter((item) => item.channelId !== channel.id), entry]);
  schedule(client, entry);
  return message;
}

function resumeAll(client) {
  for (const entry of loadState()) schedule(client, entry);
}

module.exports = { MAX_SECONDS, MIN_SECONDS, buildRosterEmbed, resumeAll, startLive };
