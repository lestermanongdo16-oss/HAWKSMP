"use strict";

const { PermissionFlagsBits } = require("discord.js");
const { teams } = require("./helpers");

async function getManageableMember(guild, memberId) {
  const botMember = await guild.members.fetchMe();
  if (!botMember.permissions.has(PermissionFlagsBits.ManageRoles)) {
    throw new Error("Give the bot the Manage Roles permission.");
  }
  return guild.members.fetch(memberId);
}

async function assignTeamRole(guild, memberId, team) {
  const member = await getManageableMember(guild, memberId);
  let role = guild.roles.cache.find((candidate) => candidate.name === team.name);
  if (!role) {
    role = await guild.roles.create({
      name: team.name,
      color: team.color,
      reason: "HAWK SMP team role created by player assignment"
    });
  }

  await member.roles.add(role, "HAWK SMP team assignment");
  const otherTeamRoles = teams
    .filter((other) => other.id !== team.id)
    .map((other) => guild.roles.cache.find((candidate) => candidate.name === other.name))
    .filter((otherRole) => otherRole && member.roles.cache.has(otherRole.id));
  if (otherTeamRoles.length) {
    await member.roles.remove(otherTeamRoles, "HAWK SMP team changed");
  }
}

async function removeTeamRoles(guild, memberId) {
  const member = await getManageableMember(guild, memberId);
  const memberTeamRoles = teams
    .map((team) => guild.roles.cache.find((role) => role.name === team.name))
    .filter((role) => role && member.roles.cache.has(role.id));
  if (memberTeamRoles.length) {
    await member.roles.remove(memberTeamRoles, "HAWK SMP player no longer has a team");
  }
}

function leaderRoleName(team) {
  return `Leader of the ${team.name}`;
}

async function assignLeaderRole(guild, memberId, team) {
  const member = await getManageableMember(guild, memberId);
  let role = guild.roles.cache.find((candidate) => candidate.name === leaderRoleName(team));
  if (!role) {
    role = await guild.roles.create({
      name: leaderRoleName(team),
      color: team.color,
      reason: "HAWK SMP team leader role created by /teamleader"
    });
  }
  await member.roles.add(role, "HAWK SMP team leader assignment");
}

async function removeLeaderRole(guild, memberId, team) {
  const member = await getManageableMember(guild, memberId);
  const role = guild.roles.cache.find((candidate) => candidate.name === leaderRoleName(team));
  if (role && member.roles.cache.has(role.id)) {
    await member.roles.remove(role, "HAWK SMP team leader changed");
  }
}

module.exports = { assignLeaderRole, assignTeamRole, removeLeaderRole, removeTeamRoles };
