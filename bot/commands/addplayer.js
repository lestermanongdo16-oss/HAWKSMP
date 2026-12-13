"use strict";

const {
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  MessageFlags,
  PermissionsBitField,
  SlashCommandBuilder,
  StringSelectMenuBuilder
} = require("discord.js");
const { apiRequest, embed, formatTier, teamFor, teamLabel, teams } = require("../helpers");

const tierChoices = ["S", "A", "B", "C", "D", "F", ...Array.from({ length: 5 }, (_, i) => [`HT${i + 1}`, `LT${i + 1}`]).flat()]
  .map((tier) => ({ label: tier, value: tier }));
const tierOptions = [{ label: "Unranked", value: "unranked" }, ...tierChoices];

async function chooseTiers(interaction) {
  const menu = new StringSelectMenuBuilder()
    .setCustomId("addplayer-tier")
    .setPlaceholder("Pumili ng Unranked o isa o higit pang tier")
    .setMinValues(1)
    .setMaxValues(tierOptions.length)
    .addOptions(tierOptions);
  const confirm = new ButtonBuilder()
    .setCustomId("addplayer-confirm")
    .setLabel("Idagdag ang player")
    .setStyle(ButtonStyle.Success);
  const reply = await interaction.editReply({
    content: "Piliin ang Unranked o lahat ng tier para sa player, pagkatapos ay kumpirmahin.",
    components: [
      new ActionRowBuilder().addComponents(menu),
      new ActionRowBuilder().addComponents(confirm)
    ]
  });

  return new Promise((resolve) => {
    let selected = [];
    const collector = reply.createMessageComponentCollector({
      filter: (component) => component.user.id === interaction.user.id,
      time: 120_000
    });
    collector.on("collect", async (component) => {
      try {
        if (component.isStringSelectMenu() && component.customId === "addplayer-tier") {
          selected = component.values.includes("unranked")
            ? []
            : component.values;
          await component.deferUpdate();
        } else if (component.isButton() && component.customId === "addplayer-confirm") {
          await component.deferUpdate();
          collector.stop("confirmed");
        }
      } catch (error) {
        console.error("Could not process addplayer tier selection:", error.message);
        collector.stop("failed");
      }
    });
    collector.on("end", (_collected, reason) => {
      resolve(reason === "confirmed" ? selected : null);
    });
  });
}

async function assignTeamRole(guild, memberId, team) {
  const botMember = await guild.members.fetchMe();
  if (!botMember.permissions.has(PermissionsBitField.Flags.ManageRoles)) {
    throw new Error("Give the bot the Manage Roles permission.");
  }

  const member = await guild.members.fetch(memberId);
  let role = guild.roles.cache.find((candidate) => candidate.name === team.name);
  if (!role) {
    role = await guild.roles.create({
      name: team.name,
      color: team.color,
      reason: "HAWK SMP team role created by /addplayer"
    });
  }

  await member.roles.add(role, "HAWK SMP team assignment via /addplayer");
  const otherTeamRoles = teams
    .filter((other) => other.id !== team.id)
    .map((other) => guild.roles.cache.find((candidate) => candidate.name === other.name))
    .filter((otherRole) => otherRole && member.roles.cache.has(otherRole.id));
  if (otherTeamRoles.length) {
    await member.roles.remove(otherTeamRoles, "HAWK SMP team changed via /addplayer");
  }
}

module.exports = {
  adminOnly: true,
  data: new SlashCommandBuilder()
    .setName("addplayer")
    .setDescription("Add a Discord member to a HAWK SMP team")
    .addUserOption((option) => option.setName("dc").setDescription("Discord member").setRequired(true))
    .addStringOption((option) => option.setName("ign").setDescription("Minecraft IGN").setRequired(true))
    .addStringOption((option) => option
      .setName("team")
      .setDescription("Team (leave empty for undrafted)")
      .addChoices(...teams.map((team) => ({ name: teamLabel(team), value: team.id })))),
  async execute(interaction) {
    if (!interaction.inGuild()) throw new Error("Use /addplayer inside your Discord server.");
    const discordUser = interaction.options.getUser("dc", true);
    if (discordUser.bot) throw new Error("Choose a human Discord member, not a bot.");

    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const tier = await chooseTiers(interaction);
    if (tier === null) {
      await interaction.editReply({ content: "Timed out. Run `/addplayer` again.", components: [] });
      return;
    }

    const name = interaction.options.getString("ign", true);
    const teamId = interaction.options.getString("team");
    const team = teamId ? teamFor(teamId) : null;
    if (teamId && !team) throw new Error("Unknown team selected.");

    const data = await apiRequest("/api/admin", {
      method: "POST",
      body: { action: "add_player", name, team: teamId, tier, discordId: discordUser.id }
    });
    const player = data.data.teams.flatMap((item) => item.players).concat(data.data.undrafted)
      .find((item) => item.name.toLowerCase() === name.toLowerCase());

    let roleWarning = "";
    if (team) {
      try {
        await assignTeamRole(interaction.guild, discordUser.id, team);
      } catch (error) {
        console.error(`Player ${name} was saved but team role assignment failed:`, error.message);
        roleWarning = `\n\n⚠️ Player saved, but I couldn't assign the team role: ${error.message}`;
      }
    }

    await interaction.editReply({
      content: "",
      components: [],
      embeds: [embed(
        "Player added",
        `<@${discordUser.id}> · **${player.name}** added to ${team ? teamLabel(team) : "undrafted"} · **${formatTier(player.tier)}**${roleWarning}`,
        team
      )]
    });
  }
};
