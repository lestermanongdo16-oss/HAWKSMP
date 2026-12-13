"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const { MessageFlags } = require("discord.js");
const setRules = require("../bot/commands/setrules");

test("/setrules posts a themed rule card with its punishment", async () => {
  let postedMessage;
  let confirmation;
  const target = {
    id: "rules-channel",
    toString: () => "<#rules-channel>",
    send: async (message) => {
      postedMessage = message;
    }
  };
  const interaction = {
    options: {
      getInteger: () => 1,
      getString: (name) => ({
        text: "Be respectful",
        description: "Treat other players with respect.",
        punishment: "Temporary mute."
      })[name],
      getChannel: () => null
    },
    channel: target,
    deferReply: async () => {},
    editReply: async (message) => {
      confirmation = message;
    }
  };

  await setRules.execute(interaction);

  assert.equal(postedMessage.flags, MessageFlags.IsComponentsV2);
  assert.equal(postedMessage.files[0].name, "hawk-announcement.png");
  assert.deepEqual(postedMessage.allowedMentions, { parse: [] });
  const ruleText = postedMessage.components[0].toJSON().components
    .find((component) => component.type === 10).content;
  assert.match(ruleText, /RULE 1: Be respectful/);
  assert.match(ruleText, /Treat other players with respect\./);
  assert.match(ruleText, /\*\*Punishment\*\*\nTemporary mute\./);
  assert.match(confirmation.embeds[0].data.description, /rules-channel/);
});
