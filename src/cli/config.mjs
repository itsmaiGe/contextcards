import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { appDir, configPath, statePath } from "./paths.mjs";

export const DEFAULT_CONFIG = {
  repo: "",
  token: "",
  login: "",
  device: "",
  proxy: "",
  collect: { enabled: false, idleSeconds: 180, adapters: ["codex", "claude-code", "antigravity"], ignore: [] },
  connected: [],
};

function readJson(p, fallback) {
  try {
    return JSON.parse(fs.readFileSync(p, "utf8"));
  } catch {
    return fallback;
  }
}

export function writePrivate(p, data) {
  fs.mkdirSync(path.dirname(p), { recursive: true, mode: 0o700 });
  const tmp = p + "." + crypto.randomUUID() + ".tmp";
  fs.writeFileSync(tmp, typeof data === "string" ? data : JSON.stringify(data, null, 2) + "\n", { mode: 0o600 });
  fs.renameSync(tmp, p);
}

export function loadConfig() {
  const c = readJson(configPath(), null);
  if (!c) return null;
  return { ...DEFAULT_CONFIG, ...c, collect: { ...DEFAULT_CONFIG.collect, ...(c.collect || {}) } };
}

export function saveConfig(c) {
  writePrivate(configPath(), c);
}

export function loadState(cfg) {
  return readJson(statePath(cfg), { initializedAt: null, cursors: {} });
}

export function saveState(cfg, s) {
  writePrivate(statePath(cfg), s);
}

export function removeAppDir() {
  fs.rmSync(appDir(), { recursive: true, force: true });
}
