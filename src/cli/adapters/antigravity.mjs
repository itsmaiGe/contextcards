import { redact } from "../../shared/redact.mjs";
import fs from "node:fs";
import path from "node:path";
import { readJsonlFrom, stripInjected, tail } from "./common.mjs";
import { home } from "../paths.mjs";

function extractRequest(text) {
  const m = String(text || "").match(/<USER_REQUEST>([\s\S]*?)<\/USER_REQUEST>/);
  return stripInjected(m ? m[1] : String(text || "").replace(/<[A-Z_]+>[\s\S]*?<\/[A-Z_]+>/g, ""));
}

export const antigravity = {
  id: "antigravity",
  label: "Antigravity",
  roots: () => [path.join(home(), ".gemini", "antigravity", "brain"), path.join(home(), ".gemini", "antigravity-ide", "brain")],
  listFiles() {
    const out = [];
    for (const r of this.roots()) {
      let dirs = [];
      try {
        dirs = fs.readdirSync(r);
      } catch {
        continue;
      }
      for (const d of dirs) {
        const f = path.join(r, d, ".system_generated", "logs", "transcript.jsonl");
        if (fs.existsSync(f)) out.push(f);
      }
    }
    return out;
  },
  read(file, cursor) {
    const { items, offset } = readJsonlFrom(file, cursor.offset || 0);
    let cwd = cursor.cwd || "";
    const directories = new Set();
    const events = [];
    let lastTool = null;
    for (const o of items) {
      if (events.length && typeof o.cwd === "string") directories.add(cwd);
      if (typeof o.cwd === "string") cwd = o.cwd;
      if (o.type === "USER_INPUT") {
        const t = extractRequest(o.content);
        if (t) events.push({ role: "user", text: t });
      } else if (o.type === "PLANNER_RESPONSE") {
        if (typeof o.content === "string" && o.content.trim()) events.push({ role: "assistant", text: o.content });
        for (const c of o.tool_calls || []) {
          const a = c.args || {};
          if (/submit_update/.test(c.name || "") && a.summary) {
            events.push({ role: "submitted", text: a.summary });
            continue;
          }
          const target = a.CommandLine || a.Command || a.command || a.Path || a.AbsolutePath || a.TargetFile || a.Url || a.Query || "";
          lastTool = { role: "tool", name: c.name, text: redact(String(target)).slice(0, 300) };
          events.push(lastTool);
        }
      } else if (o.type === "GENERIC" && lastTool && !lastTool.result) {
        lastTool.result = tail(o.content, 3, 300);
      }
    }
    const ref = path.basename(path.dirname(path.dirname(path.dirname(file))));
    return { sessions: events.length ? [{ ref, cwd, events, directories: [...directories] }] : [], cursor: { offset, cwd } };
  },
};
