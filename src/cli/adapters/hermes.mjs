// Hermes Agent keeps conversations in SQLite. Opt-in only (often personal chat).
import fs from "node:fs";
import path from "node:path";
import { home } from "../paths.mjs";
import { stripInjected, tail } from "./common.mjs";

export const hermes = {
  id: "hermes",
  label: "Hermes Agent",
  kind: "sqlite",
  listFiles() {
    const base = process.env.HERMES_HOME || path.join(home(), ".hermes");
    const out = [path.join(base, "state.db")];
    try {
      for (const p of fs.readdirSync(path.join(base, "profiles"))) out.push(path.join(base, "profiles", p, "state.db"));
    } catch {}
    return out.filter((f) => fs.existsSync(f));
  },
  async open(file) {
    const { DatabaseSync } = await import("node:sqlite");
    return new DatabaseSync(file, { readOnly: true });
  },
  /** cursor: { watermark, sessions: {id: lastId} }. Returns sessions idle for idleSeconds. */
  async readDb(file, cursor, idleSeconds, initOnly = false) {
    const db = await this.open(file);
    try {
      const maxId = db.prepare("SELECT COALESCE(MAX(id),0) AS m FROM messages").get().m;
      if (initOnly || cursor.watermark === undefined) return { sessions: [], cursor: { watermark: maxId, sessions: {} } };
      const groups = db
        .prepare("SELECT session_id, MIN(id) AS first, MAX(id) AS last, MAX(timestamp) AS ts FROM messages WHERE id > ? GROUP BY session_id")
        .all(cursor.watermark);
      const now = Date.now() / 1000;
      const sessions = [];
      const per = { ...(cursor.sessions || {}) };
      let newWatermark = maxId;
      for (const g of groups) {
        const done = per[g.session_id] || cursor.watermark;
        if (g.last <= done) continue;
        if (now - g.ts < idleSeconds) {
          newWatermark = Math.min(newWatermark, Math.max(done, g.first - 1));
          continue;
        }
        const s = db.prepare("SELECT cwd, source FROM sessions WHERE id = ?").get(g.session_id) || {};
        const rows = db.prepare("SELECT role, content, tool_name FROM messages WHERE session_id = ? AND id > ? ORDER BY id").all(g.session_id, done);
        const events = [];
        for (const r of rows) {
          const t = stripInjected(r.content || "");
          if (!t) continue;
          if (r.role === "user") events.push({ role: "user", text: t });
          else if (r.role === "assistant") events.push({ role: "assistant", text: t });
          else if (r.role === "tool") events.push({ role: "tool", name: r.tool_name || "tool", text: "", result: tail(t, 3, 300) });
        }
        if (events.length) sessions.push({ ref: `${g.session_id}`, cwd: s.cwd || "", events, source: s.source });
        per[g.session_id] = g.last;
      }
      // forget per-session cursors below the watermark
      for (const k of Object.keys(per)) if (per[k] <= newWatermark) delete per[k];
      return { sessions, cursor: { watermark: newWatermark, sessions: per } };
    } finally {
      db.close();
    }
  },
};
