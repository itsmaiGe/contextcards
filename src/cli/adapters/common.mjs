import { redact } from "../../shared/redact.mjs";
import fs from "node:fs";
import path from "node:path";

/** Recursively list files under dir whose name matches test(). Skips unreadable dirs. */
export function walk(dir, test, maxDepth = 6, out = []) {
  if (maxDepth < 0) return out;
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, test, maxDepth - 1, out);
    else if (e.isFile() && test(e.name, full)) out.push(full);
  }
  return out;
}

/**
 * Read complete lines appended to a JSONL file since `offset`.
 * Returns parsed objects and the new offset (only advanced past full lines).
 */
export function readJsonlFrom(file, offset) {
  const size = fs.statSync(file).size;
  if (size < offset) offset = 0; // file was truncated/rewritten
  if (size === offset) return { items: [], offset };
  const fd = fs.openSync(file, "r");
  try {
    const len = Math.min(size - offset, 64 * 1024 * 1024);
    const buf = Buffer.alloc(len);
    fs.readSync(fd, buf, 0, len, offset);
    const lastNl = buf.lastIndexOf(0x0a);
    if (lastNl < 0) return { items: [], offset };
    const text = buf.subarray(0, lastNl + 1).toString("utf8");
    const items = [];
    for (const line of text.split("\n")) {
      if (!line.trim()) continue;
      try {
        items.push(JSON.parse(line));
      } catch {
        /* skip malformed line */
      }
    }
    return { items, offset: offset + lastNl + 1 };
  } finally {
    fs.closeSync(fd);
  }
}

/** Remove injected wrapper blocks that are not the user's own words. */
export function stripInjected(text) {
  return String(text || "")
    .replace(/<system-reminder>[\s\S]*?<\/system-reminder>/g, "")
    .replace(/<automation_system_reminder>[\s\S]*?<\/automation_system_reminder>/g, "")
    .replace(/<previous_user_message>[\s\S]*?<\/previous_user_message>/g, "")
    .replace(/<environment_context>[\s\S]*?<\/environment_context>/g, "")
    .replace(/<local-command-stdout>[\s\S]*?<\/local-command-stdout>/g, "")
    .replace(/<command-message>[\s\S]*?<\/command-message>/g, "")
    .trim();
}

export function textOf(content) {
  if (typeof content === "string") return content;
  if (Array.isArray(content)) return content.map((c) => (typeof c === "string" ? c : c?.text || "")).filter(Boolean).join("\n");
  return "";
}

export function tail(text, lines = 4, maxChars = 400) {
  const t = redact(String(text || "")).trim().split("\n").slice(-lines).join("\n");
  return t.length > maxChars ? "…" + t.slice(-maxChars) : t;
}
