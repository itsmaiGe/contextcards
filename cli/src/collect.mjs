import fs from "node:fs";
import path from "node:path";
import { ADAPTERS } from "./adapters/index.mjs";
import { dehydrate } from "./dehydrate.mjs";
import { loadState, saveState } from "./config.mjs";
import { call } from "./api.mjs";

const isIgnored = (cwd, ignore) => !!cwd && ignore.some((d) => cwd === d || cwd.startsWith(d.endsWith(path.sep) ? d : d + path.sep));

/**
 * Mark everything that exists right now as already seen, so only new activity is uploaded.
 * With backfillDays > 0, files modified within that window are left unseen (uploaded on next run).
 */
export async function initCursors(cfg, { backfillDays = 0, adapters } = {}) {
  const state = loadState();
  const cutoff = Date.now() - backfillDays * 86400_000;
  const ids = adapters || cfg.collect.adapters;
  for (const id of ids) {
    const a = ADAPTERS[id];
    if (!a) continue;
    for (const f of a.listFiles()) {
      const key = `${id}:${f}`;
      if (state.cursors[key]) continue;
      if (a.kind === "sqlite") {
        state.cursors[key] = (await a.readDb(f, {}, 0, true)).cursor;
        continue;
      }
      const st = fs.statSync(f);
      if (backfillDays > 0 && st.mtimeMs >= cutoff) continue;
      state.cursors[key] = { offset: st.size };
    }
  }
  state.initializedAt ??= new Date().toISOString();
  state.initializedAdapters = [...new Set([...(state.initializedAdapters || []), ...ids])];
  saveState(state);
  return state;
}

/**
 * One collection pass. Returns { uploaded, skipped, sessions } — with dryRun the
 * excerpts are returned instead of uploaded.
 */
export async function collectOnce(cfg, { dryRun = false, log = () => {} } = {}) {
  const state = loadState();
  const missing = cfg.collect.adapters.filter((id) => !(state.initializedAdapters || []).includes(id));
  if (!state.initializedAt || missing.length) await initCursors(cfg, { adapters: state.initializedAt ? missing : undefined });
  const fresh = loadState();
  const idleMs = (cfg.collect.idleSeconds ?? 180) * 1000;
  const ignore = cfg.collect.ignore || [];
  const batch = [];
  const newCursors = {};

  for (const id of cfg.collect.adapters) {
    const a = ADAPTERS[id];
    if (!a) continue;
    for (const f of a.listFiles()) {
      const key = `${id}:${f}`;
      const cursor = fresh.cursors[key] || {};
      try {
        if (a.kind === "sqlite") {
          const r = await a.readDb(f, cursor, idleMs / 1000);
          for (const s of r.sessions) {
            if (isIgnored(s.cwd, ignore)) continue;
            const content = dehydrate({ harness: a.label, cwd: s.cwd, events: s.events });
            if (content) batch.push({ harness: a.label, session_ref: `${id}:${s.ref}`, cwd: s.cwd, content });
          }
          newCursors[key] = r.cursor;
          continue;
        }
        const st = fs.statSync(f);
        if (cursor.offset === st.size) continue; // nothing new
        if (Date.now() - st.mtimeMs < idleMs) continue; // still active; wait until idle
        const r = a.read(f, cursor);
        newCursors[key] = r.cursor;
        for (const s of r.sessions) {
          if (isIgnored(s.cwd, ignore)) continue;
          const content = dehydrate({ harness: a.label, cwd: s.cwd, events: s.events });
          if (content) batch.push({ harness: a.label, session_ref: `${id}:${s.ref}`, cwd: s.cwd, content });
        }
      } catch (e) {
        log(`读取失败 ${f}：${e.message}`);
      }
    }
  }

  if (dryRun) return { uploaded: 0, sessions: batch, cursors: Object.keys(newCursors).length };

  let uploaded = 0;
  for (let i = 0; i < batch.length; i += 10) {
    const chunk = batch.slice(i, i + 10);
    await call(cfg, "ingest", { method: "POST", body: { sessions: chunk } });
    uploaded += chunk.length;
  }
  // Only advance cursors after a successful upload.
  const s2 = loadState();
  Object.assign(s2.cursors, newCursors);
  if (uploaded) {
    s2.lastUpload = new Date().toISOString();
    s2.uploads = (s2.uploads || 0) + uploaded;
  }
  s2.lastRun = new Date().toISOString();
  s2.lastError = null;
  saveState(s2);
  return { uploaded, sessions: batch };
}
