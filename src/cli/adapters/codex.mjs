import { redact } from "../../shared/redact.mjs";
import path from "node:path";
import { walk, readJsonlFrom, stripInjected, textOf, tail } from "./common.mjs";
import { home } from "../paths.mjs";

const INJECTED_PREFIXES = ["# AGENTS.md instructions", "<user_instructions>", "<environment_context>", "<permissions instructions>", "<skills_instructions>", "<app-context>", "# Context from my IDE"];

export const codex = {
  id: "codex",
  label: "Codex",
  roots: () => [path.join(process.env.CODEX_HOME || path.join(home(), ".codex"), "sessions")],
  listFiles() {
    return this.roots().flatMap((r) => walk(r, (n) => n.endsWith(".jsonl")));
  },
  read(file, cursor) {
    const { items, offset } = readJsonlFrom(file, cursor.offset || 0);
    let cwd = cursor.cwd || "";
    const directories = new Set();
    const events = [];
    for (const o of items) {
      if (events.length && (o.type === "session_meta" || o.type === "turn_context")) directories.add(cwd);
      const p = o.payload ?? o;
      if ((o.type === "session_meta" || o.type === "turn_context") && p.cwd) cwd = p.cwd;
      if (o.type && o.type !== "response_item") continue;
      if (p.type === "message" && p.role === "user") {
        const kinds = p.internal_chat_message_metadata_passthrough?.content_item_kinds;
        if (Array.isArray(kinds) && kinds.length && !kinds.some((k) => String(k).startsWith("user."))) continue;
        const t = stripInjected(textOf(p.content));
        if (!t || INJECTED_PREFIXES.some((x) => t.startsWith(x))) continue;
        events.push({ role: "user", text: t });
      } else if (p.type === "message" && p.role === "assistant") {
        const t = textOf(p.content);
        if (t.trim()) events.push({ role: "assistant", text: t });
      } else if (p.type === "function_call" || p.type === "custom_tool_call") {
        let args = p.arguments ?? p.input ?? "";
        let cmd = "";
        try {
          const a = typeof args === "string" ? JSON.parse(args) : args;
          cmd = a.cmd || (Array.isArray(a.command) ? a.command.join(" ") : a.command) || a.path || a.summary || "";
          if (/submit_update/.test(p.name || "") && a.summary) {
            events.push({ role: "submitted", text: a.summary });
            continue;
          }
        } catch {
          cmd = typeof args === "string" ? args : "";
        }
        events.push({ role: "tool", name: p.name || "tool", text: redact(String(cmd || "")).slice(0, 300), callId: p.call_id });
      } else if (p.type === "function_call_output" || p.type === "custom_tool_call_output") {
        const out = typeof p.output === "string" ? p.output : textOf(p.output);
        const last = [...events].reverse().find((e) => e.role === "tool" && e.callId === p.call_id && !e.result);
        if (last) last.result = tail(out, 3, 300);
      }
    }
    return { sessions: events.length ? [{ ref: path.basename(file, ".jsonl"), cwd, events, directories: [...directories] }] : [], cursor: { offset, cwd } };
  },
};
