// A non-secret, per-archive test label. Record only whether MCP submitted
// and subsequently read the label, never the content of the conversation.
import fs from "node:fs";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { scopeDir } from "./paths.mjs";
import { writePrivate } from "./config.mjs";

const file = (cfg) => path.join(scopeDir(cfg), "check.json");
export function checkState(cfg) {
  try { return JSON.parse(fs.readFileSync(file(cfg), "utf8")); } catch { return null; }
}
export function startCheck(cfg, revision) {
  const check = { revision, label: "Sample-" + randomBytes(5).toString("hex") };
  writePrivate(file(cfg), check);
  return check;
}
export function observeCheck(cfg, op, content) {
  const check = checkState(cfg);
  if (!check?.label || !content.includes(check.label)) return;
  if (op === "submit") {
    check.submitted = true;
    check.read = false;
  } else if (op === "read" && check.submitted) {
    check.read = true;
  } else return;
  writePrivate(file(cfg), check);
}
