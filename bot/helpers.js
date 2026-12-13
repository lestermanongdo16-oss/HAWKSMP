"use strict";

const { EmbedBuilder, MessageFlags } = require("discord.js");
const teams = require("../shared/teams");

const API_URL = process.env.API_URL || "http://localhost:3000";
const API_KEY = process.env.API_KEY || "";

async function apiRequest(path, { method = "GET", body } = {}) {
  const response = await fetch(`${API_URL.replace(/\/$/, "")}${path}`, {
    method,
    headers: {
      ...(body ? { "Content-Type": "application/json" } : {}),
      "x-api-key": API_KEY
    },
    body: body ? JSON.stringify(body) : undefined,
    signal: AbortSignal.timeout(10_000)
  });
  let payload;
  try {
    payload = await response.json();
  } catch {
    throw new Error("The HAWK SMP API returned an invalid response.");
  }
  if (!response.ok || payload.ok === false) {
    throw new Error(payload.error || `The HAWK SMP API returned HTTP ${response.status}.`);
  }
  return payload;
}

function teamFor(id) {
  return teams.find((team) => team.id === id);
}

function teamLabel(team) {
  return `${team.emoji} ${team.name}`;
}

function formatTier(tier) {
  if (Array.isArray(tier)) return tier.length ? tier.join(", ") : "Unranked";
  return tier || "Unranked";
}

function teamColor(team) {
  return team ? Number.parseInt(team.color.slice(1), 16) : 0xbd8b24;
}

function embed(title, description, team) {
  return new EmbedBuilder()
    .setColor(teamColor(team))
    .setTitle(title)
    .setDescription(description)
    .setFooter({ text: "HAWK SMP" });
}

function isOwnerAdmin(interaction) {
  if (interaction.member?.permissions?.has?.("Administrator")) return true;
  if (interaction.guild?.ownerId && interaction.member?.id === interaction.guild.ownerId) return true;
  if (!process.env.ADMIN_ROLE_ID) return false;
  const roles = interaction.member?.roles;
  if (roles?.cache) return roles.cache.has(process.env.ADMIN_ROLE_ID);
  return Array.isArray(roles) && roles.includes(process.env.ADMIN_ROLE_ID);
}

function isAdmin(interaction) {
  if (isOwnerAdmin(interaction)) return true;
  const id = interaction.user?.id || interaction.member?.id;
  return Boolean(id) && require("./adminStore").list().includes(id);
}

async function replyError(interaction, error, ephemeral = true) {
  const embeds = [embed("Something went wrong", error.message || "Please try again later.")];
  try {
    if (interaction.deferred || interaction.replied) await interaction.editReply({ embeds });
    else await interaction.reply({
      embeds,
      ...(ephemeral ? { flags: MessageFlags.Ephemeral } : {})
    });
  } catch (replyErr) {
    // Interaction expired (10062) or already acknowledged (40060); nothing more to do.
    console.error("Could not send error reply:", replyErr.message);
  }
}

async function replyAdminDenied(interaction) {
  await interaction.reply({
    embeds: [embed("Admin only", "You need the configured HAWK SMP admin role to use this command.")],
    flags: MessageFlags.Ephemeral
  });
}

async function autocompleteTeams(interaction) {
  const focused = interaction.options.getFocused().toLowerCase();
  await interaction.respond(teams
    .filter((team) => `${team.name} ${team.id}`.toLowerCase().includes(focused))
    .slice(0, 25)
    .map((team) => ({ name: teamLabel(team), value: team.id })));
}

async function autocompletePlayers(interaction) {
  const focused = interaction.options.getFocused().toLowerCase();
  try {
    const data = await apiRequest("/api/teams");
    const players = [
      ...data.teams.flatMap((team) => team.players.map((player) => player.name)),
      ...data.undrafted.map((player) => player.name)
    ];
    await interaction.respond([...new Set(players)]
      .filter((name) => name.toLowerCase().includes(focused))
      .slice(0, 25)
      .map((name) => ({ name, value: name })));
  } catch {
    await interaction.respond([]);
  }
}

async function getPlayer(name) {
  const data = await apiRequest("/api/teams");
  const wanted = name.toLowerCase();
  for (const team of data.teams) {
    const player = team.players.find((item) => item.name.toLowerCase() === wanted);
    if (player) return { player, team: { ...teamFor(team.id), ...team } };
  }
  const player = data.undrafted.find((item) => item.name.toLowerCase() === wanted);
  return player ? { player, team: null } : null;
}

module.exports = {
  apiRequest,
  autocompletePlayers,
  autocompleteTeams,
  embed,
  formatTier,
  getPlayer,
  isAdmin,
  isOwnerAdmin,
  replyAdminDenied,
  replyError,
  teamFor,
  teamLabel,
  teams
};
