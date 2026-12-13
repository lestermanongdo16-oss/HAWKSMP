"use strict";

const http = require("node:http");
const fs = require("node:fs/promises");
const path = require("node:path");
const teamsConfig = require("../shared/teams");

const MAX_BODY_BYTES = 200 * 1024;
const TEAM_IDS = new Set(teamsConfig.map((team) => team.id));
const VALID_TIERS = new Set(["", "S", "A", "B", "C", "D", "F", ...Array.from({ length: 5 }, (_, i) => [`HT${i + 1}`, `LT${i + 1}`]).flat()]);

function defaultData() {
  return {
    updated: Date.now(),
    teams: teamsConfig.map(({ id, name }) => ({ id, name, kills: 0, players: [] })),
    undrafted: []
  };
}

function validateTier(tier) {
  if (typeof tier === "string") return VALID_TIERS.has(tier);
  return Array.isArray(tier) && tier.length <= VALID_TIERS.size - 1 &&
    new Set(tier).size === tier.length &&
    tier.every((value) => typeof value === "string" && value !== "" && VALID_TIERS.has(value));
}

function validName(name) {
  return typeof name === "string" && name.trim().length >= 3 && name.length <= 20 &&
    name === name.trim() &&
    [...name].every((character) => /[A-Za-z0-9_. ]/.test(character));
}

function validJavaName(name) {
  return typeof name === "string" && name.trim().length >= 3 && name.length <= 16 &&
    name === name.trim() &&
    [...name].every((character) => /[A-Za-z0-9_]/.test(character));
}

function validPngDataUri(value) {
  if (typeof value !== "string" || !/^data:image\/png;base64,[A-Za-z0-9+/]+={0,2}$/.test(value)) return false;
  if (/[\r\n]/.test(value)) return false;
  if (Buffer.byteLength(value, "utf8") > MAX_BODY_BYTES) return false;
  const encoded = value.slice("data:image/png;base64,".length);
  const image = Buffer.from(encoded, "base64");
  if (image.toString("base64").replace(/=+$/, "") !== encoded.replace(/=+$/, "")) return false;
  return image.length >= 45 &&
    image.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
    image.readUInt32BE(8) === 13 &&
    image.toString("ascii", 12, 16) === "IHDR" &&
    image.readUInt32BE(16) === 64 &&
    image.readUInt32BE(20) === 64 &&
    image.readUInt32BE(image.length - 12) === 0 &&
    image.toString("ascii", image.length - 8, image.length - 4) === "IEND";
}

function findPlayer(data, name) {
  const wanted = name.toLowerCase();
  for (const team of data.teams) {
    const player = team.players.find((item) =>
      item && typeof item.name === "string" && item.name.toLowerCase() === wanted
    );
    if (player) return { player, team, list: team.players };
  }
  const player = data.undrafted.find((item) =>
    item && typeof item.name === "string" && item.name.toLowerCase() === wanted
  );
  return player ? { player, team: null, list: data.undrafted } : null;
}

function ensureDataShape(data) {
  if (!data || !Array.isArray(data.teams) || !Array.isArray(data.undrafted)) {
    throw new Error("Stored data.json has an invalid shape");
  }
  for (const team of data.teams) {
    if (!team || typeof team.id !== "string" || !TEAM_IDS.has(team.id) ||
        typeof team.name !== "string" || !Array.isArray(team.players) ||
        !Number.isInteger(team.kills) || team.kills < 0) {
      throw new Error("Stored data.json has an invalid team");
    }
  }
  for (const player of [...data.teams.flatMap((team) => team.players), ...data.undrafted]) {
    if (!player || typeof player.name !== "string" || !validName(player.name) ||
        (Object.hasOwn(player, "tier") && !validateTier(player.tier)) ||
        (Object.hasOwn(player, "discordId") && !/^\d{17,20}$/.test(player.discordId))) {
      throw new Error("Stored data.json has an invalid player");
    }
  }
  return data;
}

async function readData(dataPath) {
  try {
    return ensureDataShape(JSON.parse(await fs.readFile(dataPath, "utf8")));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
    const initial = defaultData();
    await writeData(dataPath, initial);
    return initial;
  }
}

async function writeData(dataPath, data) {
  const temporary = `${dataPath}.${process.pid}.tmp`;
  await fs.mkdir(path.dirname(dataPath), { recursive: true });
  await fs.writeFile(temporary, `${JSON.stringify(data, null, 2)}\n`, { mode: 0o600 });
  await fs.rename(temporary, dataPath);
}

function jsonResponse(response, status, payload) {
  response.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "Content-Type, x-api-key",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS"
  });
  response.end(JSON.stringify(payload));
}

function readBody(request) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let bytes = 0;
    request.on("data", (chunk) => {
      bytes += chunk.length;
      if (bytes > MAX_BODY_BYTES) {
        reject(Object.assign(new Error("Request body exceeds 200 KB"), { status: 413 }));
        request.resume();
        return;
      }
      chunks.push(chunk);
    });
    request.on("end", () => {
      if (bytes > MAX_BODY_BYTES) return;
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(Object.assign(new Error("Request body must be valid JSON"), { status: 400 }));
      }
    });
    request.on("error", reject);
  });
}

function apiError(message, status = 400) {
  return Object.assign(new Error(message), { status });
}

function dropLeader(team, name) {
  if (team && typeof team.leader === "string" && team.leader.toLowerCase() === name.toLowerCase()) delete team.leader;
}

function applyAdminAction(data, body) {
  const { action } = body;
  if (typeof action !== "string") throw apiError("Action is required");

  if (action === "set_countdown") {
    const { endsAt, title = "", channelId, messageId } = body;
    if (!Number.isInteger(endsAt) || endsAt <= Date.now()) throw apiError("Countdown end must be a time in the future");
    if (typeof title !== "string" || title.length > 80 || /[\u0000-\u001f\u007f]/.test(title)) {
      throw apiError("Countdown title must be at most 80 characters");
    }
    for (const id of [channelId, messageId]) {
      if (id !== undefined && (typeof id !== "string" || !/^\d{17,20}$/.test(id))) throw apiError("Invalid Discord ID");
    }
    data.countdown = { endsAt, title };
    if (channelId && messageId) Object.assign(data.countdown, { channelId, messageId });
    return;
  }

  if (action === "stop_countdown") {
    if (!data.countdown) throw apiError("No countdown is running", 404);
    delete data.countdown;
    return;
  }

  if (action === "clear_teams") {
    for (const team of data.teams) {
      team.players = [];
      team.kills = 0;
      delete team.leader;
    }
    return;
  }

  if (action === "set_leader") {
    const { name, team } = body;
    if (!TEAM_IDS.has(team)) throw apiError("Unknown team");
    if (!validName(name)) throw apiError("Name must be 3-20 letters, numbers, underscores, periods, or spaces");
    const target = data.teams.find((item) => item.id === team);
    const found = findPlayer(data, name);
    if (found && found.team && found.team !== target) throw apiError("Player is already on another team", 409);
    if (!found || !found.team) {
      if (target.players.length >= 5) throw apiError("That team already has 5 players", 409);
      if (found) found.list.splice(found.list.indexOf(found.player), 1);
      target.players.push(found ? found.player : { name, tier: "" });
    }
    target.leader = (found ? found.player : target.players[target.players.length - 1]).name;
    return;
  }

  if (action === "add_player") {
    const { name, team = null, tier = "", discordId } = body;
    if (!validName(name)) throw apiError("Name must be 3-20 letters, numbers, underscores, periods, or spaces");
    if (!validateTier(tier)) throw apiError("Tier must be empty, one valid tier, or an array of valid tiers");
    if (discordId !== undefined && (typeof discordId !== "string" || !/^\d{17,20}$/.test(discordId))) {
      throw apiError("Discord ID must be a valid user ID");
    }
    if (team !== null && !TEAM_IDS.has(team)) throw apiError("Unknown team");
    if (findPlayer(data, name)) throw apiError("A player with that name already exists", 409);
    if (discordId && [...data.teams.flatMap((item) => item.players), ...data.undrafted]
      .some((item) => item.discordId === discordId)) {
      throw apiError("That Discord account is already linked to a player", 409);
    }
    const player = { name, tier };
    if (discordId) player.discordId = discordId;
    if (team === null) data.undrafted.push(player);
    else {
      const target = data.teams.find((item) => item.id === team);
      if (target.players.length >= 5) throw apiError("That team already has 5 players", 409);
      target.players.push(player);
    }
    return;
  }

  if (action === "remove_player" || action === "draft" || action === "undraft" ||
      action === "set_tier" || action === "set_avatar" || action === "set_java") {
    if (!validName(body.name)) throw apiError("Name must be 3-20 letters, numbers, underscores, periods, or spaces");
    const found = findPlayer(data, body.name);
    if (!found) throw apiError("Player not found", 404);

    if (action === "remove_player") {
      dropLeader(found.team, found.player.name);
      found.list.splice(found.list.indexOf(found.player), 1);
      return;
    }
    if (action === "draft") {
      if (!TEAM_IDS.has(body.team)) throw apiError("Unknown team");
      if (found.team) throw apiError("Player is already on a team");
      const target = data.teams.find((item) => item.id === body.team);
      if (target.players.length >= 5) throw apiError("That team already has 5 players", 409);
      found.list.splice(found.list.indexOf(found.player), 1);
      target.players.push(found.player);
      return;
    }
    if (action === "undraft") {
      if (!found.team) throw apiError("Player is already undrafted");
      dropLeader(found.team, found.player.name);
      found.list.splice(found.list.indexOf(found.player), 1);
      data.undrafted.push(found.player);
      return;
    }
    if (action === "set_tier") {
      if (!validateTier(body.tier)) throw apiError("Tier must be empty, S/A/B/C/D/F, or HT1-HT5/LT1-LT5");
      found.player.tier = body.tier;
      return;
    }
    if (action === "set_avatar") {
      if (body.avatar !== null && !validPngDataUri(body.avatar)) {
        throw apiError("Avatar must be a valid PNG data URI or null");
      }
      if (body.avatar === null) delete found.player.avatar;
      else found.player.avatar = body.avatar;
      return;
    }
    if (action === "set_java") {
      if (body.java !== false && !validJavaName(body.java)) {
        throw apiError("Java username must be 3-16 letters, numbers, or underscores, or false");
      }
      if (body.java === false) delete found.player.java;
      else found.player.java = body.java;
      delete found.player.avatar;
      return;
    }
  }

  if (action === "set_kills") {
    if (!TEAM_IDS.has(body.team)) throw apiError("Unknown team");
    if (!Number.isInteger(body.kills) || body.kills < 0) throw apiError("Kills must be an integer greater than or equal to zero");
    data.teams.find((team) => team.id === body.team).kills = body.kills;
    return;
  }

  throw apiError("Unknown action");
}

function createServer({ dataPath = path.join(__dirname, "..", "data.json"), apiKey = process.env.API_KEY } = {}) {
  if (typeof apiKey !== "string" || apiKey.length === 0) {
    throw new Error("API_KEY must be configured");
  }

  let writeQueue = Promise.resolve();
  const serialize = (operation) => {
    const next = writeQueue.then(operation);
    writeQueue = next.catch(() => {});
    return next;
  };

  return http.createServer(async (request, response) => {
    if (request.method === "OPTIONS") {
      jsonResponse(response, 204, {});
      return;
    }
    const url = new URL(request.url, "http://localhost");
    if (request.method === "GET" && url.pathname === "/health") {
      jsonResponse(response, 200, { ok: true, status: "ok" });
      return;
    }
    if (request.method === "GET" && url.pathname === "/api/teams") {
      try {
        const data = await readData(dataPath);
        jsonResponse(response, 200, data);
      } catch (error) {
        console.error("Could not read leaderboard data:", error.message);
        jsonResponse(response, 500, { ok: false, error: "Could not read leaderboard data" });
      }
      return;
    }
    if (request.method !== "POST" || !["/api/kills", "/api/admin"].includes(url.pathname)) {
      jsonResponse(response, 404, { ok: false, error: "Not found" });
      return;
    }
    if (request.headers["x-api-key"] !== apiKey) {
      jsonResponse(response, 401, { ok: false, error: "Unauthorized" });
      return;
    }

    try {
      const body = await readBody(request);
      if (!body || typeof body !== "object" || Array.isArray(body)) {
        throw apiError("Request body must be a JSON object");
      }
      const data = await serialize(async () => {
        const current = await readData(dataPath);
        if (url.pathname === "/api/kills") {
          if (!body || !Array.isArray(body.teams)) throw apiError("Teams must be an array");
          for (const update of body.teams) {
            if (!update || !TEAM_IDS.has(update.id)) throw apiError("Unknown team");
            if (typeof update.name !== "string" || update.name.trim().length === 0 || update.name.length > 80 ||
                /[\u0000-\u001f\u007f]/.test(update.name)) {
              throw apiError("Team name must be 1-80 characters");
            }
            if (!Number.isInteger(update.kills) || update.kills < 0) {
              throw apiError("Kills must be an integer greater than or equal to zero");
            }
          }
          for (const update of body.teams) {
            const existing = current.teams.find((team) => team.id === update.id);
            existing.name = update.name;
            existing.kills = update.kills;
          }
        } else {
          applyAdminAction(current, body);
        }
        current.updated = Date.now();
        await writeData(dataPath, current);
        return current;
      });
      jsonResponse(response, 200, { ok: true, data });
    } catch (error) {
      jsonResponse(response, error.status || 500, {
        ok: false,
        error: error.status ? error.message : "Could not update server data"
      });
      if (!error.status) console.error("Could not update server data:", error.message);
    }
  });
}

if (require.main === module) {
  const server = createServer();
  const port = Number(process.env.PORT || 3000);
  server.listen(port, "0.0.0.0", () => {
    console.log(`HAWK SMP API listening on port ${port}`);
  });
}

module.exports = { createServer, defaultData, validateTier, validName };
