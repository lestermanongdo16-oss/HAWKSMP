"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const teams = require("../shared/teams");
const {
  assignLeaderRole,
  assignTeamRole,
  removeLeaderRole,
  removeTeamRoles
} = require("../bot/teamRoles");

function createGuild(memberRoleIds = []) {
  const roles = teams.map((team, index) => ({ id: `team-${index}`, name: team.name, color: team.color }));
  roles.push({ id: "unrelated", name: "Member" });
  const roleCache = {
    find: (predicate) => roles.find(predicate)
  };
  const memberRoles = new Set(memberRoleIds);
  const member = {
    roles: {
      cache: { has: (id) => memberRoles.has(id) },
      add: async (role) => memberRoles.add(role.id),
      remove: async (removedRoles) => {
        for (const role of Array.isArray(removedRoles) ? removedRoles : [removedRoles]) {
          memberRoles.delete(role.id);
        }
      }
    }
  };
  const guild = {
    roles: {
      cache: roleCache,
      create: async (role) => {
        const created = { ...role, id: `created-${roles.length}` };
        roles.push(created);
        return created;
      }
    },
    members: {
      fetchMe: async () => ({ permissions: { has: () => true } }),
      fetch: async () => member
    }
  };
  return { guild, memberRoles, roles };
}

test("assignTeamRole gives the new team role and removes old team roles", async () => {
  const oldTeamRole = `team-${teams.findIndex((team) => team.id === "yellow")}`;
  const { guild, memberRoles } = createGuild([oldTeamRole, "unrelated"]);

  await assignTeamRole(guild, "123456789012345678", teams.find((team) => team.id === "blue"));

  assert.equal(memberRoles.has(oldTeamRole), false);
  assert.equal(memberRoles.has(`team-${teams.findIndex((team) => team.id === "blue")}`), true);
  assert.equal(memberRoles.has("unrelated"), true);
});

test("removeTeamRoles removes team roles without removing unrelated roles", async () => {
  const { guild, memberRoles } = createGuild(["team-0", "team-2", "unrelated"]);

  await removeTeamRoles(guild, "123456789012345678");

  assert.deepEqual([...memberRoles], ["unrelated"]);
});

test("assignLeaderRole creates and assigns the team leader role", async () => {
  const { guild, memberRoles, roles } = createGuild(["unrelated"]);
  const team = teams[0];

  await assignLeaderRole(guild, "123456789012345678", team);

  const role = roles.find((candidate) => candidate.name === `Leader of the ${team.name}`);
  assert.ok(role);
  assert.equal(role.color, team.color);
  assert.equal(memberRoles.has(role.id), true);
});

test("removeLeaderRole removes the team leader role only", async () => {
  const team = teams[0];
  const leaderRole = { id: "leader", name: `Leader of the ${team.name}` };
  const { guild, memberRoles } = createGuild([leaderRole.id, "unrelated"]);
  guild.roles.cache.find = (predicate) => [leaderRole, ...teams.map((item, index) => ({
    id: `team-${index}`,
    name: item.name,
    color: item.color
  }))].find(predicate);

  await removeLeaderRole(guild, "123456789012345678", team);

  assert.equal(memberRoles.has(leaderRole.id), false);
  assert.equal(memberRoles.has("unrelated"), true);
});
