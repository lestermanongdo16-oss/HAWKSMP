"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { after, before, beforeEach, test } = require("node:test");
const sharp = require("sharp");
const { createServer, defaultData } = require("../api/server");

const API_KEY = "test-api-secret";
let directory;
let dataPath;
let server;
let baseUrl;

before(async () => {
  directory = await fs.mkdtemp(path.join(os.tmpdir(), "hawk-smp-api-"));
  dataPath = path.join(directory, "data.json");
  server = createServer({ dataPath, apiKey: API_KEY });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

beforeEach(async () => {
  await fs.writeFile(dataPath, JSON.stringify(defaultData()));
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  await fs.rm(directory, { recursive: true, force: true });
});

async function post(route, body, key = API_KEY) {
  return fetch(`${baseUrl}${route}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-api-key": key },
    body: typeof body === "string" ? body : JSON.stringify(body)
  });
}

test("health endpoint returns a successful status without authentication", async () => {
  const response = await fetch(`${baseUrl}/health`);
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, status: "ok" });
});

test("public GET returns the exact six-team data document", async () => {
  const response = await fetch(`${baseUrl}/api/teams`);
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.teams.length, 6);
  assert.deepEqual(Object.keys(data).sort(), ["teams", "undrafted", "updated"]);
});

test("addon kill updates merge only team name and kills", async () => {
  const initial = defaultData();
  initial.teams[0].players = [{ name: "Stevie", tier: "HT1" }];
  initial.undrafted = [{ name: "shane1521", tier: "D" }];
  await fs.writeFile(dataPath, JSON.stringify(initial));

  const response = await post("/api/kills", {
    teams: [{ id: "yellow", name: "Hearts of the Hawk", kills: 12 }]
  });
  const result = await response.json();
  assert.equal(response.status, 200);
  assert.equal(result.ok, true);
  assert.deepEqual(result.data.teams[0].players, [{ name: "Stevie", tier: "HT1" }]);
  assert.deepEqual(result.data.undrafted, [{ name: "shane1521", tier: "D" }]);
  assert.equal(result.data.teams[0].kills, 12);
});

test("admin actions enforce unique names, team capacity, and valid tiers", async () => {
  const withPlayer = defaultData();
  withPlayer.teams[0].players = [{ name: "Stevie", tier: "HT1" }];
  await fs.writeFile(dataPath, JSON.stringify(withPlayer));
  const response = await post("/api/admin", { action: "add_player", name: "stevie", team: null });
  assert.equal(response.status, 409);

  const leadingSpace = await post("/api/admin", { action: "add_player", name: " Morgan", team: null });
  assert.equal(leadingSpace.status, 400);

  const invalidTier = await post("/api/admin", { action: "add_player", name: "Morgan", team: "yellow", tier: "HT6" });
  assert.equal(invalidTier.status, 400);
  const invalidTierList = await post("/api/admin", { action: "add_player", name: "Morgan", team: "yellow", tier: ["HT1", "HT1"] });
  assert.equal(invalidTierList.status, 400);
  const newlineName = await post("/api/admin", { action: "add_player", name: "Morgan\n", team: null });
  assert.equal(newlineName.status, 400);
  const newlineTier = await post("/api/admin", { action: "add_player", name: "Morgan", team: null, tier: "S\n" });
  assert.equal(newlineTier.status, 400);

  const full = defaultData();
  full.teams[0].players = Array.from({ length: 5 }, (_, i) => ({ name: `Player${i}`, tier: "" }));
  await fs.writeFile(dataPath, JSON.stringify(full));
  const capacity = await post("/api/admin", { action: "add_player", name: "Morgan", team: "yellow" });
  assert.equal(capacity.status, 409);
});

test("add_player stores a Discord member and multiple tiers", async () => {
  const discordId = "123456789012345678";
  const added = await post("/api/admin", {
    action: "add_player",
    name: "Morgan",
    team: "yellow",
    tier: ["S", "HT2", "LT4"],
    discordId
  });
  const data = (await added.json()).data;
  assert.equal(added.status, 200);
  assert.deepEqual(data.teams[0].players[0], {
    name: "Morgan",
    tier: ["S", "HT2", "LT4"],
    discordId
  });

  const duplicateDiscord = await post("/api/admin", {
    action: "add_player",
    name: "Another",
    team: "pink",
    discordId
  });
  assert.equal(duplicateDiscord.status, 409);
});

test("admin endpoint requires the API key and validates kill totals", async () => {
  const unauthorized = await post("/api/admin", { action: "set_kills", team: "yellow", kills: 3 }, "wrong");
  assert.equal(unauthorized.status, 401);
  const invalidKills = await post("/api/admin", { action: "set_kills", team: "yellow", kills: -1 });
  assert.equal(invalidKills.status, 400);
});

test("admin player actions preserve data while moving and updating players", async () => {
  const added = await post("/api/admin", {
    action: "add_player",
    name: "Morgan",
    team: null,
    tier: "HT2"
  });
  assert.equal(added.status, 200);
  assert.equal((await added.json()).data.undrafted[0].tier, "HT2");

  const drafted = await post("/api/admin", { action: "draft", name: "morgan", team: "green" });
  assert.equal(drafted.status, 200);
  const updatedTier = await post("/api/admin", { action: "set_tier", name: "Morgan", tier: "LT5" });
  assert.equal(updatedTier.status, 200);
  const java = await post("/api/admin", { action: "set_java", name: "Morgan", java: "Morg4n" });
  const javaData = (await java.json()).data;
  const player = javaData.teams.find((team) => team.id === "green").players[0];
  assert.equal(player.java, "Morg4n");
  assert.equal(player.tier, "LT5");
  const invalidJava = await post("/api/admin", { action: "set_java", name: "Morgan", java: "Morg4n\n" });
  assert.equal(invalidJava.status, 400);

  const undrafted = await post("/api/admin", { action: "undraft", name: "Morgan" });
  assert.equal(undrafted.status, 200);
  const removed = await post("/api/admin", { action: "remove_player", name: "Morgan" });
  assert.equal(removed.status, 200);
  assert.deepEqual((await removed.json()).data.undrafted, []);
});

test("avatar action only accepts valid 64x64 PNG data URIs", async () => {
  await post("/api/admin", { action: "add_player", name: "Morgan", team: null });
  const invalid = await post("/api/admin", { action: "set_avatar", name: "Morgan", avatar: "data:image/png;base64,AAAA" });
  assert.equal(invalid.status, 400);
  const png = await sharp({
    create: { width: 64, height: 64, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } }
  }).png().toBuffer();
  const valid = await post("/api/admin", {
    action: "set_avatar",
    name: "Morgan",
    avatar: `data:image/png;base64,${png.toString("base64")}`
  });
  assert.equal(valid.status, 200);
});

test("POST requests larger than 200 KB are rejected", async () => {
  const response = await post("/api/admin", "x".repeat(200 * 1024 + 1));
  assert.equal(response.status, 413);
});

test("countdown can be set, appears in the public data, and can be stopped", async () => {
  const endsAt = Date.now() + 86_400_000;
  let response = await post("/api/admin", { action: "set_countdown", endsAt, title: "SMP starts in" });
  assert.equal(response.status, 200);
  const data = await (await fetch(`${baseUrl}/api/teams`)).json();
  assert.equal(data.countdown.endsAt, endsAt);
  assert.equal((await post("/api/admin", { action: "set_countdown", endsAt: Date.now() - 1000 })).status, 400);
  response = await post("/api/admin", { action: "stop_countdown" });
  assert.equal(response.status, 200);
  assert.equal((await (await fetch(`${baseUrl}/api/teams`)).json()).countdown, undefined);
  assert.equal((await post("/api/admin", { action: "stop_countdown" })).status, 404);
});

test("clear_teams empties every team, zeroes kills, and keeps undrafted players", async () => {
  const initial = defaultData();
  initial.teams[0].players = [{ name: "Stevie", tier: "HT1" }];
  initial.teams[0].kills = 7;
  initial.teams[0].leader = "Stevie";
  initial.undrafted = [{ name: "shane1521", tier: "D" }];
  await fs.writeFile(dataPath, JSON.stringify(initial));
  assert.equal((await post("/api/admin", { action: "clear_teams" })).status, 200);
  const data = await (await fetch(`${baseUrl}/api/teams`)).json();
  assert.deepEqual(data.teams.map((team) => [team.players.length, team.kills, team.leader]), Array(6).fill([0, 0, undefined]));
  assert.equal(data.undrafted.length, 1);
});

test("set_leader adds or moves a player to the team and marks them leader", async () => {
  const initial = defaultData();
  initial.undrafted = [{ name: "shane1521", tier: "D" }];
  await fs.writeFile(dataPath, JSON.stringify(initial));
  assert.equal((await post("/api/admin", { action: "set_leader", team: "pink", name: "shane1521" })).status, 200);
  assert.equal((await post("/api/admin", { action: "set_leader", team: "red", name: "NewLeader" })).status, 200);
  assert.equal((await post("/api/admin", { action: "set_leader", team: "red", name: "shane1521" })).status, 409);
  const data = await (await fetch(`${baseUrl}/api/teams`)).json();
  const pink = data.teams.find((team) => team.id === "pink");
  const red = data.teams.find((team) => team.id === "red");
  assert.equal(pink.leader, "shane1521");
  assert.deepEqual(pink.players.map((p) => p.name), ["shane1521"]);
  assert.equal(red.leader, "NewLeader");
  assert.equal(data.undrafted.length, 0);
  await post("/api/admin", { action: "remove_player", name: "NewLeader" });
  const after = await (await fetch(`${baseUrl}/api/teams`)).json();
  assert.equal(after.teams.find((team) => team.id === "red").leader, undefined);
});
