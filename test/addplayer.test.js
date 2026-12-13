"use strict";

const assert = require("node:assert/strict");
const { EventEmitter } = require("node:events");
const { test } = require("node:test");
const addPlayer = require("../bot/commands/addplayer");

test("/addplayer builds a valid multi-tier select menu", async () => {
  let tierMenu;
  const interaction = {
    user: { id: "123456789012345678" },
    options: { getUser: () => ({ id: "123456789012345678", bot: false }) },
    inGuild: () => true,
    deferReply: async () => {},
    editReply: async ({ components } = {}) => {
      if (!components?.length) return;
      tierMenu = components[0].components[0].toJSON();
      const collector = new EventEmitter();
      setImmediate(() => collector.emit("end", [], "time"));
      return { createMessageComponentCollector: () => collector };
    }
  };

  await addPlayer.execute(interaction);

  assert.equal(tierMenu.type, 3);
  assert.equal(tierMenu.min_values, 1);
  assert.equal(tierMenu.max_values, tierMenu.options.length);
  assert.equal(tierMenu.options[0].label, "Unranked");
  assert.equal(tierMenu.options.length, 17);
  assert.ok(tierMenu.options.every((option) => option.label && option.value));
});
