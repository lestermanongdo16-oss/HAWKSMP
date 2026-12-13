"use strict";

const sharp = require("sharp");

const WIDTH = 480;
const OUTPUT_WIDTH = WIDTH * 2;
const PIXEL_GOLD = "#f2b705";
const PIXEL_RED = "#e23d3d";
const PIXEL_BG = "#111318";
const PIXEL_PANEL = "#191c22";
const BODY_CHARS_PER_LINE = 64;
const TITLE_CHARS_PER_LINE = 48;

function escapeXml(value) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    "\"": "&quot;",
    "'": "&apos;"
  })[character]);
}

function wrapText(value, maxCharacters) {
  const lines = [];
  for (const paragraph of value.split(/\r?\n/)) {
    if (!paragraph.trim()) {
      lines.push("");
      continue;
    }
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      if (word.length > maxCharacters) {
        if (line) {
          lines.push(line);
          line = "";
        }
        for (let offset = 0; offset < word.length; offset += maxCharacters) {
          const part = word.slice(offset, offset + maxCharacters);
          if (part.length === maxCharacters) lines.push(part);
          else line = part;
        }
      } else if (!line) {
        line = word;
      } else if (`${line} ${word}`.length <= maxCharacters) {
        line += ` ${word}`;
      } else {
        lines.push(line);
        line = word;
      }
    }
    if (line) lines.push(line);
  }
  return lines;
}

function textLine(text, x, y, { size, color, weight = 700, anchor = "start" }) {
  return `<text x="${x}" y="${y}" fill="${color}" font-family="DejaVu Sans Mono, Courier New, monospace" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${escapeXml(text)}</text>`;
}

async function renderAnnouncementCard({ label, title, sections }) {
  const titleLines = wrapText(title, TITLE_CHARS_PER_LINE);
  const content = sections.flatMap((section) => [
    { type: "heading", text: section.heading.toUpperCase() },
    ...wrapText(section.text, BODY_CHARS_PER_LINE).map((text) => ({ type: "body", text }))
  ]);
  let height = 100 + titleLines.length * 18;
  for (const line of content) height += line.type === "heading" ? 22 : 14;
  height += 28;

  const elements = [
    `<rect width="${WIDTH}" height="${height}" fill="${PIXEL_BG}"/>`,
    `<rect x="10" y="10" width="${WIDTH - 20}" height="${height - 20}" fill="${PIXEL_PANEL}" stroke="${PIXEL_GOLD}" stroke-width="2"/>`,
    `<rect x="16" y="16" width="${WIDTH - 32}" height="3" fill="${PIXEL_RED}"/>`,
    textLine("HAWK SMP", WIDTH / 2, 45, { size: 19, color: PIXEL_GOLD, anchor: "middle" }),
    textLine(label.toUpperCase(), WIDTH / 2, 69, { size: 10, color: PIXEL_RED, anchor: "middle" }),
    `<rect x="28" y="83" width="${WIDTH - 56}" height="2" fill="${PIXEL_GOLD}"/>`
  ];

  let y = 112;
  for (const line of titleLines) {
    elements.push(textLine(line, 30, y, { size: 12, color: "#ffffff" }));
    y += 18;
  }
  if (content.length) y += 7;
  for (const line of content) {
    if (line.type === "heading") {
      elements.push(textLine(line.text, 30, y, { size: 8, color: PIXEL_GOLD }));
      y += 14;
    } else {
      elements.push(textLine(line.text, 30, y, { size: 8, color: "#e5e7eb", weight: 500 }));
      y += 14;
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${height}" viewBox="0 0 ${WIDTH} ${height}">${elements.join("")}</svg>`;
  const buffer = await sharp(Buffer.from(svg))
    .resize({ width: OUTPUT_WIDTH, kernel: sharp.kernel.nearest })
    .png()
    .toBuffer();
  const description = [
    "HAWK SMP",
    label,
    title,
    ...sections.flatMap((section) => [section.heading, section.text])
  ].join("\n").slice(0, 1024);
  return { buffer, description };
}

module.exports = { renderAnnouncementCard };
