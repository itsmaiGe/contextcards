// Background collector as a per-user service (launchd on macOS, systemd --user on Linux).
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { appDir, home, logPath } from "./paths.mjs";

const LABEL = "com.contextcards.collector";
const plistPath = () => path.join(home(), "Library", "LaunchAgents", `${LABEL}.plist`);
const unitPath = () => path.join(home(), ".config", "systemd", "user", "contextcards-collector.service");
const appCopy = () => path.join(appDir(), "app");

function nodeBinary() {
  for (const c of ["/opt/homebrew/bin/node", "/usr/local/bin/node", "/usr/bin/node"]) {
    if (fs.existsSync(c)) return c;
  }
  return process.execPath;
}

/** The service runs the copy in ~/.contextcards/app (where the installer puts it); copy there when run from elsewhere. */
function installAppCopy() {
  const src = path.dirname(fileURLToPath(import.meta.url));
  const dest = path.join(appCopy(), "src");
  if (path.resolve(src) === path.resolve(dest)) return path.join(dest, "cli.mjs");
  fs.rmSync(appCopy(), { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  fs.cpSync(src, dest, { recursive: true });
  fs.writeFileSync(path.join(appCopy(), "package.json"), JSON.stringify({ type: "module" }) + "\n");
  return path.join(dest, "cli.mjs");
}

const xml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function installService() {
  const cli = installAppCopy();
  const node = nodeBinary();
  if (process.platform === "darwin") {
    const plist = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0"><dict>
  <key>Label</key><string>${LABEL}</string>
  <key>ProgramArguments</key><array><string>${xml(node)}</string><string>${xml(cli)}</string><string>daemon</string></array>
  <key>EnvironmentVariables</key><dict><key>HOME</key><string>${xml(home())}</string></dict>
  <key>RunAtLoad</key><true/>
  <key>KeepAlive</key><true/>
  <key>ThrottleInterval</key><integer>30</integer>
  <key>ProcessType</key><string>Background</string>
  <key>StandardOutPath</key><string>${xml(logPath())}</string>
  <key>StandardErrorPath</key><string>${xml(logPath())}</string>
</dict></plist>
`;
    fs.mkdirSync(path.dirname(plistPath()), { recursive: true });
    try {
      execFileSync("launchctl", ["bootout", `gui/${process.getuid()}/${LABEL}`], { stdio: "ignore" });
    } catch {}
    fs.writeFileSync(plistPath(), plist);
    execFileSync("launchctl", ["bootstrap", `gui/${process.getuid()}`, plistPath()]);
    return `已安装后台采集服务（launchd：${plistPath()}）`;
  }
  if (process.platform === "linux") {
    const unit = `[Unit]
Description=ContextCards collector

[Service]
ExecStart=${node} ${cli} daemon
Restart=always
RestartSec=30

[Install]
WantedBy=default.target
`;
    fs.mkdirSync(path.dirname(unitPath()), { recursive: true });
    fs.writeFileSync(unitPath(), unit);
    execFileSync("systemctl", ["--user", "daemon-reload"]);
    execFileSync("systemctl", ["--user", "enable", "--now", "contextcards-collector.service"]);
    return `已安装后台采集服务（systemd：${unitPath()}）`;
  }
  throw new Error("这个系统暂不支持自动安装后台服务，请自行定时运行 `ctx collect`");
}

export function uninstallService() {
  const removed = [];
  if (process.platform === "darwin" && fs.existsSync(plistPath())) {
    try {
      execFileSync("launchctl", ["bootout", `gui/${process.getuid()}/${LABEL}`], { stdio: "ignore" });
    } catch {}
    fs.rmSync(plistPath(), { force: true });
    removed.push(plistPath());
  }
  if (process.platform === "linux" && fs.existsSync(unitPath())) {
    try {
      execFileSync("systemctl", ["--user", "disable", "--now", "contextcards-collector.service"], { stdio: "ignore" });
    } catch {}
    fs.rmSync(unitPath(), { force: true });
    try {
      execFileSync("systemctl", ["--user", "daemon-reload"], { stdio: "ignore" });
    } catch {}
    removed.push(unitPath());
  }
  return removed;
}

export function serviceInstalled() {
  return (process.platform === "darwin" && fs.existsSync(plistPath())) || (process.platform === "linux" && fs.existsSync(unitPath()));
}

export function serviceStatus() {
  if (process.platform === "darwin") {
    if (!fs.existsSync(plistPath())) return "未安装";
    try {
      const out = execFileSync("launchctl", ["print", `gui/${process.getuid()}/${LABEL}`], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
      const state = out.match(/state = (\S+)/)?.[1] || "unknown";
      return state === "running" ? "运行中" : `已安装（${state}）`;
    } catch {
      return "已安装但未加载";
    }
  }
  if (process.platform === "linux") {
    if (!fs.existsSync(unitPath())) return "未安装";
    try {
      return execFileSync("systemctl", ["--user", "is-active", "contextcards-collector.service"], { encoding: "utf8" }).trim() === "active" ? "运行中" : "已安装（未运行）";
    } catch {
      return "已安装（未运行）";
    }
  }
  return "不支持";
}
