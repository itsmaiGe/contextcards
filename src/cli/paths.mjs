import fs from "node:fs";
import os from "node:os";
import path from "node:path";

export const home = () => process.env.HOME || os.homedir();
export const appDir = () => process.env.CONTEXTCARDS_DIR || path.join(home(), ".contextcards");
export const configPath = () => path.join(appDir(), "config.json");
export function scopeDir(cfg) {
  if (![cfg?.userId, cfg?.repoId].every((n) => Number.isSafeInteger(n) && n > 0)) {
    throw new Error("需要确认账号与私有仓库。请使用新版 ctx setup 重新连接。");
  }
  return path.join(appDir(), "archives", String(cfg.userId), String(cfg.repoId));
}
export const statePath = (cfg) => path.join(scopeDir(cfg), "state.json");
export const logPath = () => path.join(appDir(), "collector.log");
export const cacheDir = (cfg) => path.join(scopeDir(cfg), "cache");
export const outboxDir = (cfg) => path.join(scopeDir(cfg), "outbox");
export const legacyOutbox = () => path.join(appDir(), "outbox");
export const installedEntry = () => path.join(appDir(), "app", "ctx.mjs");

/** The script AI tools and the background service should run: the installed copy if present, else this one. */
export function entryPath() {
  return fs.existsSync(installedEntry()) ? installedEntry() : path.resolve(process.argv[1]);
}

/** A stable path to the running node (e.g. /opt/homebrew/bin/node rather than a versioned Cellar path). */
export function nodeBinary() {
  const real = (f) => {
    try {
      return fs.realpathSync(f);
    } catch {
      return null;
    }
  };
  const me = real(process.execPath);
  const dirs = [...String(process.env.PATH || "").split(path.delimiter), "/opt/homebrew/bin", "/usr/local/bin", "/usr/bin"];
  for (const d of dirs) {
    if (!d) continue;
    const f = path.join(d, "node");
    if (me && real(f) === me) return f;
  }
  return process.execPath;
}

export function deviceName() {
  return os.hostname().replace(/\.(local|lan|home)$/i, "") || "computer";
}
