"use strict";

const assert = require("node:assert/strict");
const { test } = require("node:test");
const sharp = require("sharp");
const { makeAvatar } = require("../bot/commands/skin");

test("skin processing composites the hat layer and produces a 64x64 PNG data URI", async () => {
  const png = await sharp({
    create: { width: 64, height: 64, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } }
  })
    .composite([
      { input: { create: { width: 8, height: 8, channels: 4, background: { r: 220, g: 20, b: 30, alpha: 1 } } }, left: 8, top: 8 },
      { input: { create: { width: 8, height: 8, channels: 4, background: { r: 20, g: 30, b: 220, alpha: 1 } } }, left: 40, top: 8 }
    ])
    .png()
    .toBuffer();

  const originalFetch = global.fetch;
  global.fetch = async () => ({ ok: true, arrayBuffer: async () => png });
  try {
    const dataUri = await makeAvatar({ contentType: "image/png", size: png.length, url: "https://example.test/skin.png" });
    assert.match(dataUri, /^data:image\/png;base64,/);
    const output = Buffer.from(dataUri.slice("data:image/png;base64,".length), "base64");
    const { data, info } = await sharp(output).raw().toBuffer({ resolveWithObject: true });
    assert.equal(info.width, 64);
    assert.equal(info.height, 64);
    const pixelOffset = (10 * info.width + 10) * info.channels;
    assert.deepEqual([...data.slice(pixelOffset, pixelOffset + 3)], [20, 30, 220]);
  } finally {
    global.fetch = originalFetch;
  }
});

test("skin processing rejects unsupported dimensions", async () => {
  const png = await sharp({
    create: { width: 32, height: 32, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } }
  }).png().toBuffer();
  const originalFetch = global.fetch;
  global.fetch = async () => ({ ok: true, arrayBuffer: async () => png });
  try {
    await assert.rejects(
      makeAvatar({ contentType: "image/png", size: png.length, url: "https://example.test/skin.png" }),
      /Skin must be a PNG sized/
    );
  } finally {
    global.fetch = originalFetch;
  }
});
