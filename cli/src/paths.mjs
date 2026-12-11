import os from "node:os";
import path from "node:path";

export const home = () => process.env.HOME || os.homedir();
export const appDir = () => process.env.CONTEXTCARDS_DIR || path.join(home(), ".contextcards");
export const configPath = () => path.join(appDir(), "config.json");
export const statePath = () => path.join(appDir(), "state.json");
export const logPath = () => path.join(appDir(), "collector.log");
