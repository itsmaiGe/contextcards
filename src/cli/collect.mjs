// Source text is read only on this computer. No uploader receives a log object.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { ADAPTERS } from "./adapters/index.mjs";
import { dehydrate } from "./dehydrate.mjs";
import { loadState, saveState } from "./config.mjs";

export function isIgnored(cwd, ignore) {
  if (!ignore.length) return false;
  if (!cwd || !path.isAbsolute(cwd)) return true;
  const canonical = (p) => {
    try { return fs.realpathSync(p); } catch { return path.resolve(p); }
  };
  return ignore.some((d) => {
    const rel = path.relative(canonical(d), canonical(cwd));
    return !rel || (rel !== ".." && !rel.startsWith(".." + path.sep) && !path.isAbsolute(rel));
  });
}

// Reset existing cursors too: time spent with preview disabled is private.
export async function initCursors(cfg, { adapters = cfg.collect.adapters } = {}) {
  const state = loadState(cfg);
  for (const id of adapters) {
    const a = ADAPTERS[id];
    if (!a) continue;
    for (const key of Object.keys(state.cursors)) if (key.startsWith(id + ":")) delete state.cursors[key];
    for (const f of a.listFiles()) {
      state.cursors[id + ":" + f] = a.kind === "sqlite"
        ? (await a.readDb(f, {}, 0, true)).cursor
        : { offset: fs.statSync(f).size };
    }
  }
  state.initializedAt = new Date().toISOString();
  state.initializedAdapters = [...new Set([...(state.initializedAdapters || []), ...adapters])];
  state.reviewed = {};
  state.available = 0;
  saveState(cfg, state);
}

// With no reviewer this is a read-only preview, including in the background.
// Only the foreground reviewer can advance a cursor, after an explicit decision.
export async function collectOnce(cfg, { review, log = () => {} } = {}) {
  const sessions = [];
  if (!cfg.collect.enabled) return { sessions };
  const state = loadState(cfg);
  const ids = cfg.collect.adapters;
  if (!state.initializedAt || ids.some((id) => !state.initializedAdapters?.includes(id))) {
    throw new Error("会话预览尚未初始化，请运行 ctx collect on 从现在开始。");
  }
  const idle = cfg.collect.idleSeconds ?? 180;
  const exclude = cfg.collect.ignore || [];
  for (const id of ids) {
    const a = ADAPTERS[id];
    if (!a) continue;
    for (const file of a.listFiles()) {
      const key = id + ":" + file;
      const cursor = state.cursors[key] || {};
      let result;
      try {
        if (a.kind === "sqlite") result = await a.readDb(file, cursor, idle);
        else {
          const st = fs.statSync(file);
          if (st.size === cursor.offset || Date.now() - st.mtimeMs < idle * 1000) continue;
          result = a.read(file, cursor);
        }
      } catch {
        log(a.label + " 有一份会话未能读取，保留读取进度。");
        continue;
      }
      for (const s of result.sessions) {
        if (isIgnored(s.cwd, exclude) || s.directories?.some((d) => isIgnored(d, exclude))) continue;
        // Commands and tool output are not needed for a human-written summary.
        const events = s.events.filter((e) => e.role !== "tool");
        const content = dehydrate({ harness: a.label, cwd: s.cwd, events });
        if (!content) continue;
        const ref = createHash("sha256").update(JSON.stringify([key, cursor, s.ref, content])).digest("hex");
        if (state.reviewed?.[ref]) continue;
        const preview = { harness: a.label, content };
        sessions.push(preview);
        if (review) {
          if (!await review(preview)) return { sessions };
          state.reviewed ??= {};
          state.reviewed[ref] = key;
          saveState(cfg, state);
        }
      }
      if (review) {
        state.cursors[key] = result.cursor;
        for (const [ref, k] of Object.entries(state.reviewed || {})) if (k === key) delete state.reviewed[ref];
        saveState(cfg, state);
      }
    }
  }
  return { sessions };
}
