"use strict";

const fs = require("node:fs");
const path = require("node:path");

const file = () => process.env.ADMINS_PATH || path.join(__dirname, "admins.json");

function list() {
  try {
    const ids = JSON.parse(fs.readFileSync(file(), "utf8"));
    return Array.isArray(ids) ? ids.filter((id) => typeof id === "string") : [];
  } catch {
    return [];
  }
}

function save(ids) {
  fs.mkdirSync(path.dirname(file()), { recursive: true });
  fs.writeFileSync(file(), JSON.stringify(ids, null, 2));
}

function add(id) {
  const ids = list();
  if (ids.includes(id)) return false;
  save([...ids, id]);
  return true;
}

function remove(id) {
  const ids = list();
  if (!ids.includes(id)) return false;
  save(ids.filter((item) => item !== id));
  return true;
}

module.exports = { add, list, remove };
