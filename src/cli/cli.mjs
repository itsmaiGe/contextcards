#!/usr/bin/env node
// ContextCards command-line tool: `ctx`
import fs from "node:fs";
import path from "node:path";
import { DEVICES_DIR, STATUS_PATH, fileSafe, renderCard } from "../shared/cards.mjs";
import { loadConfig, loadState, removeAppDir, saveConfig, saveState } from "./config.mjs";
import { appDir, entryPath, home, installedEntry, logPath, outboxDir } from "./paths.mjs";
import { TOOLS, cleanupSharedGeminiBlock } from "./tools.mjs";
import { ADAPTERS } from "./adapters/index.mjs";
import { collectOnce, initCursors } from "./collect.mjs";
import { installService, uninstallService, serviceStatus, serviceInstalled } from "./service.mjs";
import { installRelease, latestRelease, launcherLinks, newer } from "./update.mjs";
import { envProxy, reexecWithProxy } from "./net.mjs";
import { deleteFile, getFile, gh } from "./github.mjs";
import { flushOutbox, getCards, listCards, submitNote } from "./archive.mjs";
import { serveMcp } from "./mcp.mjs";
import { fmtTime } from "../action/readme.mjs";
import { connectTools, modelStep, runSetup } from "./setup.mjs";
import { bold, dim, green, info, interactive, ok, red, warn, yellow } from "./ui.mjs";

const VERSION = "1.0.0";

const HELP = `ContextCards ${VERSION}

用法：ctx <命令>

  setup                      设置这台电脑：登录 GitHub、选择档案库、设置模型、配置 AI 工具
      --repo 用户名/仓库名     指定档案库（有多个时）
      --tools codex,claude-code   只配置指定的工具（默认：检测到的全部）
      --no-collect           不开启会话采集
      --relogin              重新登录 GitHub
      --yes                  不逐项询问
  status                     查看设置进度和运行状态
  model                      更换整理用的模型或 API Key
  tools                      重新配置这台电脑上的 AI 工具（新装了工具之后）
  list [关键词]               列出档案
  show <档案编号>              查看一份档案，例如 ctx show infra/home-router
  note "<说明>" [--slug 编号]  手动提交一条变更说明
  collect on|off             开启 / 关闭会话采集（后台常驻）
  collect [--dry-run]        立即采集一次（--dry-run 只显示将上传的内容）
  ignore <目录> / unignore <目录>   不采集 / 恢复采集某个目录下的会话
  adapters [enable|disable <名称>]  查看或开关会话来源（codex, claude-code, antigravity, hermes）
  proxy <地址|off>            通过 HTTP 代理访问 GitHub，例如 ctx proxy http://127.0.0.1:7890
  update                     更新 ctx 到最新版本（后台服务也会自动更新）
  disconnect [--keep-data]   断开这台电脑：移除 AI 工具配置、后台服务和本地数据
  mcp                        以 MCP 服务方式运行（由 AI 工具启动，不需要手动运行）
`;

function parseArgs(argv) {
  const args = { _: [] };
  const flags = ["yes", "dry-run", "keep-data", "relogin", "force"];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const key = a.slice(2);
      if (key.startsWith("no-")) args[key.slice(3)] = false;
      else if (i + 1 < argv.length && !argv[i + 1].startsWith("--") && !flags.includes(key)) args[key] = argv[++i];
      else args[key] = true;
    } else args._.push(a);
  }
  return args;
}

function need() {
  const cfg = loadConfig();
  if (!cfg?.repo || !cfg?.token) {
    console.error("这台电脑还没有设置。请先运行：ctx setup");
    process.exit(1);
  }
  return cfg;
}

async function remoteJson(cfg, rel) {
  try {
    const f = await getFile(cfg.token, cfg.repo, rel);
    return f ? JSON.parse(f.text) : null;
  } catch {
    return null;
  }
}

async function cmdStatus() {
  const cfg = loadConfig();
  if (!cfg?.repo) return console.log("这台电脑还没有设置。运行 ctx setup 开始。");
  const mark = (done) => (done ? green("✓") : yellow("○"));
  console.log(`${bold("档案库")}　https://github.com/${cfg.repo}（GitHub 账号 ${cfg.login || "?"}）`);
  let reachable = true;
  let status = {};
  let devices = [];
  let pending = [];
  let cards = [];
  try {
    status = (await remoteJson(cfg, STATUS_PATH)) || {};
    const dir = await gh(cfg.token, "GET", `/repos/${cfg.repo}/contents/${DEVICES_DIR}`, { allow404: true });
    devices = Array.isArray(dir) ? dir.filter((f) => f.name.endsWith(".json")).map((f) => f.name.replace(/\.json$/, "")) : [];
    const prs = await gh(cfg.token, "GET", `/repos/${cfg.repo}/pulls?state=open&per_page=100`);
    pending = (prs || []).filter((p) => String(p.head?.ref || "").startsWith("contextcards/"));
    cards = (await listCards(cfg)).cards;
  } catch (e) {
    reachable = false;
    warn(e.message);
  }
  if (reachable) {
    const me = devices.includes(fileSafe(cfg.device, "computer"));
    console.log(`\n${bold("开始使用")}`);
    console.log(`  ${mark(true)} ① 创建档案库`);
    console.log(`  ${mark(me)} ② 连接电脑${me ? `（这台：${cfg.device}）` : "：运行 ctx setup"}${devices.length > 1 ? dim(`，共 ${devices.length} 台`) : ""}`);
    const mo = status.model;
    console.log(`  ${mark(!!mo?.ok)} ③ 模型测试${mo?.ok ? `通过（${mo.name}）` : mo?.error ? `没有通过：${mo.error}。运行 ctx model 重新设置` : "：运行 ctx model"}`);
    console.log(`  ${dim("·")} ④ 手机（可选）：在 ChatGPT 或 Claude 里打开 GitHub 连接，选择 ${cfg.repo}`);
    console.log(`\n${bold("档案")}　${cards.length} 份`);
    console.log(`${bold("待确认")}　${pending.length ? `${pending.length} 个修改提议：https://github.com/${cfg.repo}/pulls` : "没有"}`);
    if (status.last_run?.at) console.log(`${bold("最近整理")}　${fmtTime(status.last_run.at, Intl.DateTimeFormat().resolvedOptions().timeZone)}　${status.last_run.error ? red(status.last_run.error) : status.last_run.summary || ""}`);
    if (status.pr_error) warn(`无法创建修改提议：${status.pr_error}（运行一次 ctx setup 可以修复）`);
  }
  const st = loadState();
  let queued = 0;
  try {
    queued = fs.readdirSync(outboxDir()).filter((n) => n.endsWith(".json")).length;
  } catch {}
  console.log(`\n${bold("这台电脑")}　${cfg.device}（ctx ${VERSION}）`);
  console.log(`  AI 工具：${cfg.connected.length ? cfg.connected.map((id) => TOOLS.find((t) => t.id === id)?.label || id).join("、") : "无"}`);
  console.log(`  会话采集：${cfg.collect.enabled ? `开启（来源：${cfg.collect.adapters.join("、")}）` : "关闭"}　后台服务：${serviceStatus()}`);
  if (cfg.collect.enabled) console.log(`  上次采集：${st.lastRun || "从未"}　上次上传：${st.lastUpload || "从未"}　累计 ${st.uploads || 0} 段`);
  if (queued) console.log(`  离线暂存：${queued} 条，联网后自动提交`);
  if (cfg.proxy) console.log(`  代理：${cfg.proxy}`);
  if (st.lastError) console.log(`  最近错误：${st.lastError}`);
}

async function cmdCollect(args) {
  const cfg = need();
  const sub = args._[1];
  if (sub === "on" || sub === "off") {
    cfg.collect.enabled = sub === "on";
    saveConfig(cfg);
    if (sub === "on") {
      await initCursors(cfg, {});
      console.log(installService());
      console.log("已开启会话采集（只采集从现在起的新会话）。");
    } else {
      uninstallService();
      console.log("已关闭会话采集，后台服务已移除。");
    }
    return;
  }
  if (!cfg.collect.enabled && !args["dry-run"]) return console.log("会话采集没有开启。运行 ctx collect on 开启。");
  const r = await collectOnce(cfg, { dryRun: !!args["dry-run"], log: console.log });
  if (args["dry-run"]) {
    if (!r.sessions.length) return console.log("目前没有需要上传的新会话（正在进行的会话要静默 3 分钟后才会采集）。");
    for (const s of r.sessions) console.log(`\n===== ${s.session_ref} =====\n${s.content}`);
    console.log(`\n共 ${r.sessions.length} 段（未上传）`);
  } else console.log(`上传了 ${r.uploaded} 段会话`);
}

async function cmdDaemon() {
  need();
  const stamp = () => new Date().toISOString().replace("T", " ").slice(0, 19);
  console.log(`${stamp()} 采集服务启动（ctx ${VERSION}）`);
  let lastVersionCheck = 0;
  for (;;) {
    if (Date.now() - lastVersionCheck > 6 * 3600_000 && entryPath() === installedEntry()) {
      lastVersionCheck = Date.now();
      try {
        const rel = await latestRelease();
        if (newer(rel.version, VERSION)) {
          await installRelease(rel);
          console.log(`${stamp()} 已更新到 ${rel.version}，重新启动`);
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
      const fresh = need();
      const sent = await flushOutbox(fresh).catch(() => 0);
      if (sent) console.log(`${stamp()} 补交了 ${sent} 条离线暂存的变更`);
      if (fresh.collect.enabled) {
        const r = await collectOnce(fresh, { log: (m) => console.log(`${stamp()} ${m}`) });
        if (r.uploaded) console.log(`${stamp()} 上传了 ${r.uploaded} 段会话`);
      }
    } catch (e) {
      console.log(`${stamp()} 出错：${e.message}`);
      try {
        const st = loadState();
        st.lastError = `${stamp()} ${e.message}`;
        saveState(st);
      } catch {}
    }
    await new Promise((r) => setTimeout(r, 60_000));
  }
}

async function cmdUpdate(args) {
  const rel = await latestRelease();
  if (!newer(rel.version, VERSION) && !args.force) return console.log(`已是最新版本 ${VERSION}`);
  const dest = await installRelease(rel);
  if (serviceInstalled()) installService();
  console.log(`已更新到 ${rel.version}（${dest}）。已打开的 AI 工具重启后使用新版本。`);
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
  if (uninstallService().length) results.push("后台服务");
  if (cfg?.repo && cfg?.token) {
    try {
      if (await deleteFile(cfg.token, cfg.repo, `${DEVICES_DIR}/${fileSafe(cfg.device, "computer")}.json`, `断开电脑：${cfg.device}`)) results.push(`档案库里的电脑登记（${cfg.device}）`);
    } catch (e) {
      console.log(`  ! 没能从档案库删除这台电脑的登记：${e.message}`);
    }
  }
  if (!args["keep-data"]) {
    for (const l of launcherLinks(home())) {
      fs.rmSync(l, { force: true });
      results.push(`命令 ${l}`);
    }
    removeAppDir();
  }
  console.log(results.length ? `已移除：${results.join("、")}` : "没有找到需要移除的配置。");
  console.log(args["keep-data"] ? `本地配置保留在 ${appDir()}` : `已删除本地数据 ${appDir()}`);
  console.log("档案库本身没有改动。如果不再使用 ContextCards：GitHub → Settings → Applications 里撤销和卸载 ContextCards，再删除档案库仓库即可。");
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const cmd = args._[0] || (args.version ? "version" : undefined);
  if (cmd && !["disconnect", "version", "help", "proxy"].includes(cmd)) {
    const saved = loadConfig()?.proxy || "";
    reexecWithProxy(typeof args.proxy === "string" ? args.proxy : saved || envProxy());
  }
  switch (cmd) {
    case "setup":
      return runSetup(args, VERSION);
    case "model": {
      const cfg = need();
      const m = await modelStep(cfg, args, { yes: !!args.yes || !interactive(), force: true });
      return console.log(m.cloudOk ? "完成。" : "设置已保存，但 GitHub 上的测试还没通过。");
    }
    case "tools": {
      const cfg = need();
      const { confirm } = await import("./ui.mjs");
      const yes = !!args.yes || !interactive();
      await connectTools(cfg, args, async (q, def = true) => (yes ? def : confirm(q, def)));
      saveConfig(cfg);
      return console.log("完成。已打开的 AI 工具需要重启后生效。");
    }
    case "status":
      return cmdStatus();
    case "collect":
      return cmdCollect(args);
    case "daemon":
      return cmdDaemon();
    case "mcp":
      return serveMcp(() => loadConfig(), VERSION);
    case "note": {
      const cfg = need();
      const text = args._.slice(1).join(" ").trim();
      if (!text) return console.error('用法：ctx note "说明" [--slug infra/xxx]');
      const r = await submitNote(cfg, { content: text, slug_hint: args.slug, cwd: process.cwd(), harness: "ctx" });
      return console.log(r.queued ? "暂时连不上 GitHub，已存在本机，联网后自动提交。" : `已提交（${r.path}）`);
    }
    case "list": {
      const cfg = need();
      const r = await listCards(cfg, { query: args._.slice(1).join(" ") });
      if (!r.cards.length) return console.log("没有档案");
      for (const c of r.cards) console.log(`${c.slug.padEnd(32)} ${c.title} — ${c.summary}`);
      if (r.offline) console.log(dim("（来自本机缓存）"));
      return;
    }
    case "show": {
      const cfg = need();
      if (!args._[1]) return console.error("用法：ctx show infra/home-router");
      const r = await getCards(cfg, [args._[1]]);
      if (!r.found.length) return console.log(`没有找到 ${args._[1]}`);
      return console.log(renderCard(r.found[0], (iso) => fmtTime(iso, Intl.DateTimeFormat().resolvedOptions().timeZone)));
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
    case "proxy": {
      const cfg = loadConfig() || need();
      const v = args._[1];
      if (!v) return console.log(cfg.proxy ? `当前代理：${cfg.proxy}` : "没有设置代理");
      if (v !== "off" && !/^https?:\/\//.test(v)) return console.error("代理地址需要以 http:// 开头，例如 http://127.0.0.1:7890");
      cfg.proxy = v === "off" ? "" : v;
      saveConfig(cfg);
      return console.log(cfg.proxy ? `已设置代理 ${cfg.proxy}（后台服务和 AI 工具里的 ctx 也会使用）` : "已取消代理");
    }
    case "service": {
      const sub = args._[1];
      if (sub === "install") return console.log(installService());
      if (sub === "uninstall") return console.log(uninstallService().length ? "已卸载后台服务" : "后台服务未安装");
      return console.log(`后台服务：${serviceStatus()}`);
    }
    case "update":
      return cmdUpdate(args);
    case "disconnect":
      return cmdDisconnect(args);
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
