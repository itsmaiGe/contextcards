import { redact } from "../../shared/redact.mjs";
import path from "node:path";
import { walk, readJsonlFrom, stripInjected, textOf, tail } from "./common.mjs";
import { home } from "../paths.mjs";

export const claudeCode = {
  id: "claude-code",
  label: "Claude Code",
  roots: () => [path.join(process.env.CLAUDE_CONFIG_DIR || path.join(home(), ".claude"), "projects")],
  listFiles() {
    return this.roots().flatMap((r) => walk(r, (n) => n.endsWith(".jsonl"), 3));
  },
  read(file, cursor) {
    const { items, offset } = readJsonlFrom(file, cursor.offset || 0);
    let cwd = cursor.cwd || "";
    const directories = new Set();
    const events = [];
    const pending = new Map();
    for (const o of items) {
      if (events.length && o.cwd) directories.add(cwd);
      if (o.cwd) cwd = o.cwd;
      if (o.isMeta || o.isSidechain) continue;
      const msg = o.message;
      if (!msg) continue;
      if (o.type === "user") {
        if (typeof msg.content === "string") {
          const t = stripInjected(msg.content);
          if (t && !t.startsWith("Caveat:")) events.push({ role: "user", text: t });
        } else if (Array.isArray(msg.content)) {
          for (const c of msg.content) {
            if (c.type === "text") {
              const t = stripInjected(c.text);
              if (t) events.push({ role: "user", text: t });
            } else if (c.type === "tool_result") {
              const ev = pending.get(c.tool_use_id);
              if (ev) ev.result = (c.is_error ? "错误: " : "") + tail(textOf(c.content), 3, 300);
            }
          }
        }
      } else if (o.type === "assistant" && Array.isArray(msg.content)) {
        for (const c of msg.content) {
          if (c.type === "text" && c.text?.trim()) events.push({ role: "assistant", text: c.text });
          else if (c.type === "tool_use") {
            const input = c.input || {};
            if (/submit_update/.test(c.name || "") && input.summary) {
              events.push({ role: "submitted", text: input.summary });
              continue;
            }
            const target = input.command || input.file_path || input.path || input.pattern || input.url || "";
            const ev = { role: "tool", name: c.name, text: redact(String(target)).slice(0, 300) };
            pending.set(c.id, ev);
            events.push(ev);
          }
        }
      }
    }
    return { sessions: events.length ? [{ ref: path.basename(file, ".jsonl"), cwd, events, directories: [...directories] }] : [], cursor: { offset, cwd } };
  },
};
