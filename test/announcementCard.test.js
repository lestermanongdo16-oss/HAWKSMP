"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const sharp = require("sharp");
const { renderAnnouncementCard } = require("../bot/announcementCard");

test("announcement card renders pixel-style text and accessible description", async () => {
  const card = await renderAnnouncementCard({
    label: "Announcement",
    title: "Season starts today",
    sections: [{ heading: "Details", text: "Join the server now." }]
  });
  const image = await sharp(card.buffer).metadata();

  assert.equal(image.format, "png");
  assert.equal(image.width, 960);
  assert.match(card.description, /HAWK SMP\nAnnouncement\nSeason starts today/);
  assert.match(card.description, /Details\nJoin the server now\./);
});
