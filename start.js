// Runs the API (port $PORT) and the Discord bot in one service.
const { spawn } = require("node:child_process");

const children = [
  spawn(process.execPath, ["api/server.js"], { stdio: "inherit" }),
  spawn(process.execPath, ["bot/index.js"], { stdio: "inherit" })
];

let exiting = false;
function shutdown(code) {
  if (exiting) return;
  exiting = true;
  for (const child of children) child.kill("SIGTERM");
  process.exit(code);
}
for (const child of children) child.on("exit", (code) => shutdown(code || 1));
process.on("SIGTERM", () => shutdown(0));
process.on("SIGINT", () => shutdown(0));
