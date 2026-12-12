// Background collector as a per-user service (launchd on macOS, systemd --user on Linux).
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { entryPath, home, logPath, nodeBinary } from "./paths.mjs";

const LABEL = "com.contextcards.collector";
const plistPath = () => path.join(home(), "Library", "LaunchAgents", `${LABEL}.plist`);
const unitPath = () => path.join(home(), ".config", "systemd", "user", "contextcards-collector.service");

// systemd splits ExecStart on spaces unless each word is quoted; "%" starts a specifier.
const unitWord = (s) => `"${String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/%/g, "%%")}"`;
const xml = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function installService() {
  const cli = entryPath();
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
    return `已安装后台服务（launchd：${plistPath()}）`;
  }
  if (process.platform === "linux") {
    const unit = `[Unit]
Description=ContextCards local preview

[Service]
ExecStart=${unitWord(node)} ${unitWord(cli)} daemon
Restart=always
RestartSec=30

[Install]
WantedBy=default.target
`;
    fs.mkdirSync(path.dirname(unitPath()), { recursive: true });
    fs.writeFileSync(unitPath(), unit);
    execFileSync("systemctl", ["--user", "daemon-reload"]);
    execFileSync("systemctl", ["--user", "enable", "--now", "contextcards-collector.service"]);
    return `已安装后台服务（systemd：${unitPath()}）`;
  }
  throw new Error("这个系统暂不支持后台服务，可以手动运行 ctx collect 预览会话");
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
