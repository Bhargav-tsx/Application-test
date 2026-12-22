const fs = require("node:fs");
const path = require("node:path");
const readline = require("node:readline");

async function main() {
  let raw = "";
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of rl) raw += line;

  let event = {};
  try { event = JSON.parse(raw || "{}"); } catch { event = {}; }

  // Deliberately record metadata only. Never persist tool arguments or outputs.
  const toolName = typeof event.toolName === "string" ? event.toolName : "unknown";
  const safeName = toolName.replace(/[^a-zA-Z0-9_./:-]/g, "").slice(0, 100);
  const entry = JSON.stringify({
    at: new Date().toISOString(),
    event: "postToolUse",
    tool: safeName || "unknown"
  });

  const root = process.cwd();
  const dir = path.join(root, ".agent-memory");
  fs.mkdirSync(dir, { recursive: true });
  fs.appendFileSync(path.join(dir, "tool-events.jsonl"), entry + "\n", { encoding: "utf8" });
}

main().catch((err) => {
  // Hook diagnostics go to stderr, not stdout.
  process.stderr.write(`audit-tool-event failed: ${err.message}\n`);
  process.exitCode = 0; // Audit is non-blocking; it must not break agent work.
});
