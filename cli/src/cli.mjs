#!/usr/bin/env node
// ContextCards command-line tool: `ctx`
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { DEFAULT_CONFIG, loadConfig, loadState, removeAppDir, saveConfig } from "./config.mjs";
import { appDir, logPath } from "./paths.mjs";
import { call } from "./api.mjs";
import { TOOLS, detectTools, cleanupSharedGeminiBlock } from "./tools.mjs";
import { ADAPTERS } from "./adapters/index.mjs";
import { collectOnce, initCursors } from "./collect.mjs";
import { installService, uninstallService, serviceStatus, serviceInstalled } from "./service.mjs";
import { fetchBundle, writeBundle, launcherLinks } from "./update.mjs";
import { home } from "./paths.mjs";
import { checkServer, envProxy, reexecWithProxy } from "./net.mjs";

const VERSION = "0.5.0";

const HELP = `ContextCards ${VERSION}

用法：ctx <命令> [参数]

  connect <服务器地址> --token <令牌>   连接这台电脑（自动配置 AI 工具、安装后台采集）
        --tools codex,claude-code      只连接指定工具（默认：检测到的全部）
        --no-collect                   不采集会话记录，只配置 AI 工具
        --no-service                   不安装后台服务
        --backfill-days <天数>         首次采集时补传最近 N 天的会话（默认 0，只采集以后的）
        --proxy http://127.0.0.1:7890  通过 HTTP 代理连接（保存下来，后台服务也会用；--proxy off 取消）
        --yes                          不逐项询问
  set-url <新地址>                      服务器换了地址（例如绑定了自己的域名）后，把这台电脑切到新地址
  update                               从服务器更新 ctx 到最新版本（后台服务也会自动更新）
  disconnect [--keep-data]             断开：移除所有 AI 工具配置、后台服务和本地数据
  status                               查看连接和采集状态
  collect [--dry-run]                  立即采集一次（--dry-run 只显示将上传的内容）
  note "<说明>" [--slug <档案编号>]      手动提交一条变更说明
  list [关键词]                         列出档案
  show <档案编号>                        查看一份档案
  ignore <目录> / unignore <目录>        不采集 / 恢复采集某个目录下的会话
  adapters [enable|disable <名称>]       查看或开关会话来源（codex, claude-code, antigravity, hermes）
  service install|uninstall|status     管理后台采集服务
  daemon                               前台持续采集（后台服务使用）
`;

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      if (key.startsWith("no-")) args[key.slice(3)] = false;
      else if (i + 1 < argv.length && !argv[i + 1].startsWith("--") && !["yes", "dry-run", "keep-data"].includes(key)) args[key] = argv[++i];
      else args[key] = true;
    } else args._.push(a);
  }
  return args;
}

function need() {
  const cfg = loadConfig();
  if (!cfg?.server || !cfg?.token) {
    console.error("这台电脑还没有连接。请先运行：ctx connect <服务器地址> --token <令牌>");
    process.exit(1);
  }
  return cfg;
}

async function ask(rl, q, def = true) {
  if (!rl) return def;
  const a = (await rl.question(`${q} ${def ? "[Y/n]" : "[y/N]"} `)).trim().toLowerCase();
  return a ? a.startsWith("y") : def;
}

async function cmdConnect(args) {
  const server = String(args._[1] || "").replace(/\/+$/, "");
  const token = String(args.token || "");
  if (!/^https?:\/\//.test(server) || !token.startsWith("cc_")) {
    console.error("用法：ctx connect https://你的服务器地址 --token cc_xxx（令牌在网页面板「设备与连接」里生成）");
    process.exit(1);
  }
  let who;
  try {
    ({ who } = await checkServer(server, token));
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
  console.log(`已连接到 ${server}（设备：${who.device?.name || "?"}）`);

  const rl = process.stdin.isTTY && !args.yes ? readline.createInterface({ input: process.stdin, output: process.stdout }) : null;
  try {
    const prev = loadConfig() || DEFAULT_CONFIG;
    const cfg = { ...DEFAULT_CONFIG, ...prev, server, token, device: who.device?.name || "", collect: { ...DEFAULT_CONFIG.collect, ...(prev.collect || {}) } };
    if (typeof args.proxy === "string") cfg.proxy = args.proxy === "off" ? "" : args.proxy;
    else if (!cfg.proxy && envProxy()) cfg.proxy = envProxy();
    if (cfg.proxy) console.log(`  · 使用代理 ${cfg.proxy}（后台服务也会使用）`);
    const only = typeof args.tools === "string" ? args.tools.split(",").map((s) => s.trim()) : null;
    const found = detectTools().filter((t) => (only ? only.includes(t.id) : t.found));
    if (!found.length) console.log("没有检测到支持的 AI 工具。可以稍后安装工具后重新运行 connect。");
    const connected = [];
    const mcpUrl = `${server}/mcp`;
    for (const t of found) {
      if (!(await ask(rl, `配置 ${t.label}？`))) continue;
      try {
        TOOLS.find((x) => x.id === t.id).connect(mcpUrl, token);
        connected.push(t.id);
        console.log(`  ✓ ${t.label}`);
      } catch (e) {
        console.log(`  ✗ ${t.label}：${e.message}`);
      }
    }
    cfg.connected = [...new Set([...(prev.connected || []).filter((id) => !found.some((f) => f.id === id)), ...connected])];

    if (args.collect !== false && rl) {
      console.log("\n会话采集：在后台常驻一个小程序（开机自启），每分钟检查一次新的 AI 对话，去掉密码等内容后上传，");
      console.log("用来补上 AI 忘记汇报的修改。选 n 也能正常读写档案；以后想开启，在面板重新生成一次连接命令运行即可。");
    }
    const wantCollect = args.collect !== false && (await ask(rl, "开启会话采集？"));
    cfg.collect.enabled = wantCollect;
    saveConfig(cfg);
    if (wantCollect) {
      await initCursors(cfg, { backfillDays: Number(args["backfill-days"] || 0) });
      console.log(`  ✓ 采集来源：${cfg.collect.adapters.join("、")}（只采集从现在起的新会话）`);
      if (args.service !== false) {
        try {
          console.log(`  ✓ ${installService()}`);
        } catch (e) {
          console.log(`  ✗ 后台服务安装失败：${e.message}`);
        }
      }
    }
    console.log(`\n完成。配置保存在 ${appDir()}。已打开的 AI 工具需要重启后才会加载新配置。`);
  } finally {
    rl?.close();
  }
}

async function cmdSetUrl(args) {
  const cfg = need();
  const server = String(args._[1] || "").replace(/\/+$/, "");
  if (!/^https?:\/\//.test(server)) {
    console.error("用法：ctx set-url https://新的地址");
    process.exit(1);
  }
  let who;
  try {
    ({ who } = await checkServer(server, cfg.token));
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
  const old = cfg.server;
  cfg.server = server;
  const mcpUrl = `${server}/mcp`;
  for (const id of cfg.connected) {
    const t = TOOLS.find((x) => x.id === id);
    if (!t) continue;
    try {
      t.connect(mcpUrl, cfg.token);
      console.log(`  ✓ ${t.label}`);
    } catch (e) {
      console.log(`  ✗ ${t.label}：${e.message}`);
    }
  }
  saveConfig(cfg);
  console.log(`已从 ${old} 切换到 ${server}（设备：${who.device?.name || "?"}）。已打开的 AI 工具需要重启；后台服务一分钟内自动使用新地址。`);
  console.log("手机或网页上添加过的连接器需要用新地址重新添加。");
}

async function cmdUpdate() {
  const cfg = need();
  const b = await fetchBundle(cfg.server);
  writeBundle(b);
  if (serviceInstalled()) installService();
  console.log(b.version === VERSION ? `已是最新版本 ${VERSION}（已重新安装）` : `已从 ${VERSION} 更新到 ${b.version}`);
}

async function cmdDisconnect(args) {
  const cfg = loadConfig();
  const results = [];
  for (const t of TOOLS) {
    try {
      if (t.disconnect()) results.push(t.label);
    } catch (e) {
      console.log(`  ✗ ${t.label}：${e.message}`);
    }
  }
  if (cleanupSharedGeminiBlock([])) results.push("GEMINI.md 说明");
  const removed = uninstallService();
  if (removed.length) results.push("后台服务");
  if (!args["keep-data"]) {
    for (const l of launcherLinks(home())) {
      fs.rmSync(l, { force: true });
      results.push(`命令 ${l}`);
    }
    removeAppDir();
  }
  console.log(results.length ? `已移除：${results.join("、")}` : "没有找到需要移除的配置。");
  console.log(args["keep-data"] ? `本地配置保留在 ${appDir()}` : `已删除本地数据 ${appDir()}`);
  if (cfg?.server) console.log(`如不再使用这台设备，请在网页面板「设备与连接」里作废它的令牌。`);
}

async function cmdStatus() {
  const cfg = loadConfig();
  if (!cfg) return console.log("未连接。运行 ctx connect <服务器地址> --token <令牌> 开始。");
  const st = loadState();
  console.log(`服务器：${cfg.server}`);
  try {
    const w = await call(cfg, "whoami");
    console.log(`连接：正常（设备：${w.device?.name}，服务端版本 ${w.version}，本机 ctx ${VERSION}）`);
    if (w.version && w.version !== VERSION) console.log("  本机 ctx 和服务器版本不同，可以运行 ctx update 更新。");
  } catch (e) {
    console.log(`连接：失败（${e.message}）`);
  }
  console.log(`已配置的 AI 工具：${cfg.connected.length ? cfg.connected.join("、") : "无"}`);
  console.log(`会话采集：${cfg.collect.enabled ? `开启（来源：${cfg.collect.adapters.join("、")}）` : "关闭"}`);
  if (cfg.collect.ignore.length) console.log(`不采集的目录：${cfg.collect.ignore.join("、")}`);
  console.log(`后台服务：${serviceStatus()}`);
  console.log(`上次运行：${st.lastRun || "从未"}；上次上传：${st.lastUpload || "从未"}；累计上传 ${st.uploads || 0} 段会话`);
  if (st.lastError) console.log(`最近错误：${st.lastError}`);
}

async function cmdCollect(args) {
  const cfg = need();
  if (!cfg.collect.enabled && !args["dry-run"]) return console.log("会话采集已关闭（ctx connect 时选择了不采集）。");
  const r = await collectOnce(cfg, { dryRun: !!args["dry-run"], log: console.log });
  if (args["dry-run"]) {
    if (!r.sessions.length) return console.log("目前没有需要上传的新会话（正在进行的会话要静默 3 分钟后才会采集）。");
    for (const s of r.sessions) console.log(`\n===== ${s.session_ref} =====\n${s.content}`);
    console.log(`\n共 ${r.sessions.length} 段（未上传）`);
  } else console.log(`上传了 ${r.uploaded} 段会话`);
}

async function cmdDaemon() {
  const cfg = need();
  const stamp = () => new Date().toISOString().replace("T", " ").slice(0, 19);
  console.log(`${stamp()} 采集服务启动（ctx ${VERSION}）`);
  let lastVersionCheck = 0;
  for (;;) {
    if (Date.now() - lastVersionCheck > 6 * 3600_000) {
      lastVersionCheck = Date.now();
      try {
        const fresh = loadConfig() || cfg;
        const h = await fetch(`${fresh.server}/api/health`, { signal: AbortSignal.timeout(15_000) }).then((r) => r.json());
        if (h?.version && h.version !== VERSION) {
          writeBundle(await fetchBundle(fresh.server));
          console.log(`${stamp()} 已更新到 ${h.version}，重新启动`);
          process.exit(0);
        }
      } catch (e) {
        console.log(`${stamp()} 检查更新失败：${e.message}`);
      }
    }
    try {
      const st = fs.statSync(logPath());
      if (st.size > 2 * 1024 * 1024) fs.truncateSync(logPath(), 0);
    } catch {}
    try {
      const fresh = loadConfig() || cfg;
      if (fresh.collect.enabled) {
        const r = await collectOnce(fresh, { log: (m) => console.log(`${stamp()} ${m}`) });
        if (r.uploaded) console.log(`${stamp()} 上传了 ${r.uploaded} 段会话`);
      }
    } catch (e) {
      console.log(`${stamp()} 出错：${e.message}`);
      try {
        const { saveState } = await import("./config.mjs");
        const st = loadState();
        st.lastError = `${stamp()} ${e.message}`;
        saveState(st);
      } catch {}
    }
    await new Promise((r) => setTimeout(r, 60_000));
  }
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const cmd = args._[0] || (args.version ? "version" : undefined);
  // Proxy: --proxy on connect, otherwise the saved setting (also used by the background service).
  if (cmd && !["disconnect", "version", "--version", "help"].includes(cmd)) {
    const saved = loadConfig()?.proxy || "";
    reexecWithProxy(typeof args.proxy === "string" ? args.proxy : saved || envProxy());
  }
  switch (cmd) {
    case "connect":
      return cmdConnect(args);
    case "set-url":
      return cmdSetUrl(args);
    case "update":
      return cmdUpdate();
    case "disconnect":
      return cmdDisconnect(args);
    case "status":
      return cmdStatus();
    case "collect":
      return cmdCollect(args);
    case "daemon":
      return cmdDaemon();
    case "note": {
      const cfg = need();
      const text = args._.slice(1).join(" ").trim();
      if (!text) return console.error('用法：ctx note "说明" [--slug infra/xxx]');
      const r = await call(cfg, "notes", { method: "POST", body: { summary: text, slug: args.slug, cwd: process.cwd(), tool: "ctx" } });
      return console.log(`已提交（编号 ${r.id}）`);
    }
    case "list": {
      const cfg = need();
      const r = await call(cfg, `cards?query=${encodeURIComponent(args._.slice(1).join(" "))}`);
      if (!r.cards.length) return console.log("没有档案");
      for (const c of r.cards) console.log(`${c.slug.padEnd(32)} ${c.title} — ${c.summary}`);
      return;
    }
    case "show": {
      const cfg = need();
      const slug = args._[1];
      if (!slug) return console.error("用法：ctx show infra/home-router");
      const res = await fetch(`${cfg.server}/api/cards/${slug}?format=markdown`, { headers: { authorization: `Bearer ${cfg.token}` } });
      return console.log(res.ok ? await res.text() : `读取失败（${res.status}）`);
    }
    case "ignore":
    case "unignore": {
      const cfg = need();
      const dir = path.resolve(args._[1] || process.cwd());
      const set = new Set(cfg.collect.ignore);
      cmd === "ignore" ? set.add(dir) : set.delete(dir);
      cfg.collect.ignore = [...set];
      saveConfig(cfg);
      return console.log(`${cmd === "ignore" ? "不再采集" : "恢复采集"}：${dir}`);
    }
    case "adapters": {
      const cfg = need();
      const [, action, id] = args._;
      if (action && !ADAPTERS[id]) return console.error(`未知来源：${id}。可选：${Object.keys(ADAPTERS).join(", ")}`);
      if (action === "enable") cfg.collect.adapters = [...new Set([...cfg.collect.adapters, id])];
      if (action === "disable") cfg.collect.adapters = cfg.collect.adapters.filter((x) => x !== id);
      if (action) saveConfig(cfg);
      for (const [k, a] of Object.entries(ADAPTERS)) console.log(`${cfg.collect.adapters.includes(k) ? "●" : "○"} ${k.padEnd(12)} ${a.label}`);
      return;
    }
    case "service": {
      const sub = args._[1];
      if (sub === "install") return console.log(installService());
      if (sub === "uninstall") return console.log(uninstallService().length ? "已卸载后台服务" : "后台服务未安装");
      return console.log(`后台服务：${serviceStatus()}`);
    }
    case "version":
    case "--version":
      return console.log(VERSION);
    default:
      return console.log(HELP);
  }
}

main().catch((e) => {
  console.error(e.message || e);
  process.exit(1);
});
