#!/usr/bin/env node
// ContextCards command-line tool: `ctx`
import fs from "node:fs";
import path from "node:path";
import { checkState, startCheck } from "./verify.mjs";
import { redact } from "../shared/redact.mjs";
import { CONFIG_PATH, modelReady, DEVICES_DIR, STATUS_PATH, fileSafe, renderCard } from "../shared/cards.mjs";
import { loadConfig, removeAppDir, saveConfig, writePrivate } from "./config.mjs";
import { appDir, entryPath, home, installedEntry, legacyOutbox, logPath, outboxDir, scopeDir } from "./paths.mjs";
import { TOOLS, cleanupSharedGeminiBlock } from "./tools.mjs";
import { ADAPTERS } from "./adapters/index.mjs";
import { collectOnce, initCursors } from "./collect.mjs";
import { installService, uninstallService, serviceStatus, serviceInstalled } from "./service.mjs";
import { installRelease, latestRelease, launcherLinks, newer } from "./update.mjs";
import { envProxy, reexecWithProxy } from "./net.mjs";
import { assertPrivate, dispatch, deleteFile, getFile, gh } from "./github.mjs";
import { flushOutbox, getCards, listCards, queued, submitNote, submitReview } from "./archive.mjs";
import { serveMcp } from "./mcp.mjs";
import { fmtTime } from "../action/readme.mjs";
import { connectTools, modelStep, registerDevice, runSetup } from "./setup.mjs";
import { ask, confirm, bold, dim, green, info, interactive, ok, red, warn, yellow } from "./ui.mjs";

const VERSION = "1.0.3";

const HELP = `ContextCards ${VERSION}

用法：ctx <命令>

  setup                      设置这台电脑：登录 GitHub、选择档案库、设置模型、配置 AI 工具
      --repo 用户名/仓库名     指定档案库（有多个时）
      --tools codex,claude-code   只配置指定的工具（默认：检测到的全部）
      --no-collect           不开启本地会话预览
      --relogin              重新登录 GitHub
      --yes                  不逐项询问
  status                     查看设置进度和运行状态
  model                      更换整理用的模型或 API Key
  tools                      重新配置这台电脑上的 AI 工具（新装了工具之后）
  list [关键词]               列出档案
  show <档案编号>              查看一份档案，例如 ctx show infra/home-router
  note "<说明>" [--slug 编号]  手动提交一条变更说明
  verify                     验证 AI 提交和读回测试资料
  sync                       补交当前档案库的离线说明；有积压时触发整理
  sync --legacy              逐条确认旧版本中没有目标库的离线说明
  collect on|off             开启 / 关闭本地会话预览（默认关闭）
  collect [--dry-run]        手写补录说明（--dry-run 只在本机预览）
  ignore <目录> / unignore <目录>   预览时跳过 / 恢复某个目录下的会话
  adapters [enable|disable <名称>]  查看或开关会话来源（codex, claude-code, antigravity, hermes）
  proxy <地址|off>            通过 HTTP 代理访问 GitHub，例如 ctx proxy http://127.0.0.1:7890
  update                     更新 ctx 到最新版本（开启本地预览时，后台服务会自动更新）
  disconnect [--keep-data]   断开这台电脑：移除 AI 工具配置、后台服务和本地数据
  mcp                        以 MCP 服务方式运行（由 AI 工具启动，不需要手动运行）
`;

function parseArgs(argv) {
  const args = { _: [] };
  const flags = ["yes", "legacy", "dry-run", "keep-data", "relogin", "force"];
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
  scopeDir(cfg);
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
  scopeDir(cfg);
  let reachable = true;
  let ready = false;
  let verified = false;
  let status = {};
  let devices = [];
  let pending = [];
  let cards = [];
  try {
    await assertPrivate(cfg);
    status = (await remoteJson(cfg, STATUS_PATH)) || {};
    ready = modelReady(status, (await remoteJson(cfg, CONFIG_PATH))?.model || {});
    verified = ready && cfg.verified === status.model?.revision;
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
    const me = cfg.connected.length > 0 && devices.includes(fileSafe(cfg.device, "computer"));
    console.log(`\n${bold("开始使用")}`);
    console.log(`  ${mark(true)} ① 创建档案库`);
    console.log(`  ${mark(me)} ② 连接电脑${me ? `（这台：${cfg.device}）` : "：运行 ctx setup"}${devices.length > 1 ? dim(`，共 ${devices.length} 台`) : ""}`);
    const mo = status.model;
    console.log(`  ${mark(ready)} ③ 模型测试${ready ? `通过（${mo.name}）` : mo?.error ? `没有通过：${mo.error}。运行 ctx model 重新设置` : "：运行 ctx model"}`);
    console.log("  " + mark(me && verified) + " ④ AI 读写验证" + (me && verified ? "：已验证" : "：运行 ctx verify"));
    console.log(`  ${dim("·")} 手机（可选）：在 ChatGPT 或 Claude 里打开 GitHub 连接，选择 ${cfg.repo}`);
    console.log(`\n${bold("档案")}　${cards.length} 份`);
    console.log(`${bold("待确认")}　${pending.length ? `${pending.length} 个修改提议：https://github.com/${cfg.repo}/pulls` : "没有"}`);
    if (status.last_run?.at) console.log(`${bold("最近整理")}　${fmtTime(status.last_run.at, Intl.DateTimeFormat().resolvedOptions().timeZone)}　${status.last_run.error ? red(status.last_run.error) : status.last_run.summary || ""}`);
    if (status.queue) console.log("收件箱　待处理 " + status.queue.pending + "，待重试 " + status.queue.waiting + "，失败 " + status.queue.failed);
    if (status.pr_error) warn("无法创建修改提议：" + status.pr_error + "。");
  }
  const count = queued(outboxDir(cfg)).length;
  const legacy = queued(legacyOutbox()).length;
  console.log(`\n${bold("这台电脑")}　${cfg.device}（ctx ${VERSION}）`);
  // Without the background service nothing updates ctx automatically, so say when a new version exists.
  if (!serviceInstalled()) {
    const rel = await latestRelease({ timeoutMs: 5000 }).catch(() => null);
    if (rel && newer(rel.version, VERSION)) warn(`有新版本 ${rel.version}，运行 ctx update 更新。`);
  }
  console.log(`  AI 工具：${cfg.connected.length ? cfg.connected.map((id) => TOOLS.find((t) => t.id === id)?.label || id).join("、") : "无"}`);
  console.log(`  本地会话预览：${cfg.collect.enabled ? `开启（来源：${cfg.collect.adapters.join("、")}）` : "关闭"}　后台服务：${serviceStatus()}`);
  if (count) console.log("  离线暂存：" + count + " 条，联网后运行 ctx sync");
  if (legacy) warn("旧版有 " + legacy + " 条未指定仓库的说明，仅 ctx sync --legacy 可逐条确认。");
  if (cfg.collect.enabled) {
    try {
      const stats = JSON.parse(fs.readFileSync(path.join(scopeDir(cfg), "preview.json"), "utf8"));
      console.log("  本机可预览：" + stats.count + " 段（" + stats.at + "）");
    } catch {}
  }
}

async function cmdVerify() {
  const cfg = need();
  await assertPrivate(cfg);
  if (!cfg.connected?.length) throw new Error("请先运行 ctx tools 连接 AI 工具。");
  const current = (await remoteJson(cfg, CONFIG_PATH))?.model || {};
  if (!modelReady(await remoteJson(cfg, STATUS_PATH), current)) throw new Error("当前模型未通过测试，请运行 ctx model。");
  const prior = checkState(cfg);
  const check = prior?.revision === current.revision ? prior : startCheck(cfg, current.revision);
  if (check.submitted && check.read) {
    cfg.verified = current.revision;
    await registerDevice(cfg, VERSION);
    saveConfig(cfg);
    return ok("已验证 AI 提交和在线读回。测试档案可在 GitHub 删除。");
  }
  console.log("① 请在已接入的 AI 工具里说：");
  console.log("请用 submit_update 记录：我的演示项目固定代号是 " + check.label + "。使用单独档案 projects/contextcards-demo。");
  console.log("② 等 GitHub 整理完成（有提议请先核对），换一个工具或开新会话，问：");
  console.log("请用 list_cards 和 get_cards 查我的演示项目固定代号。");
  console.log("③ 核对回答后，再运行 ctx verify。" + (check.submitted ? " 已检测到提交，等待读回。" : ""));
}

async function cmdSync(args) {
  const cfg = need();
  await assertPrivate(cfg);
  if (args.legacy) {
    if (!interactive()) throw new Error("请在终端逐条确认旧版离线说明。");
    for (const name of queued(legacyOutbox())) {
      const file = path.join(legacyOutbox(), name);
      const item = JSON.parse(fs.readFileSync(file, "utf8"));
      if (item.kind !== "note" || typeof item.content !== "string") continue;
      const content = redact(item.content);
      console.log(safePreview(content));
      if (await confirm("  转为待确认提议，提交到 " + cfg.repo + "？", false)) {
        await submitReview(cfg, content);
        fs.unlinkSync(file);
      }
    }
  }
  const sent = await flushOutbox(cfg);
  ok("已补交 " + sent + " 条。");
  const q = (await remoteJson(cfg, STATUS_PATH))?.queue;
  if (!sent || q?.pending || q?.waiting) {
    await assertPrivate(cfg);
    await dispatch(cfg.token, cfg.repo, "organize");
    info("已触发整理，未到重试时间的条目将保留。");
  }
}

const safePreview = (text) => text.replace(/[\x00-\x09\x0b-\x1f\x7f-\x9f]/g, "");
async function cmdCollect(args) {
  const cfg = need();
  const sub = args._[1];
  if (sub === "on" || sub === "off") {
    cfg.collect.enabled = false;
    saveConfig(cfg);
    if (serviceInstalled()) uninstallService();
    if (sub === "on") {
      await initCursors(cfg);
      try {
        cfg.collect.enabled = true;
        saveConfig(cfg);
        console.log(installService());
      } catch {
        cfg.collect.enabled = false;
        saveConfig(cfg);
        uninstallService();
        throw new Error("后台服务启动失败，预览保持关闭。");
      }
      console.log("已开启本地预览，仅查看现在起的新内容，来源：" + cfg.collect.adapters.join("、") + "。不会自动上传对话。");
    } else console.log("本地会话预览已关闭。");
    await registerDevice(cfg, VERSION).catch(() => warn("本地设置已保存，远端登记暂未更新。"));
    return;
  }
  if (sub) throw new Error("用法：ctx collect [on|off|--dry-run]");
  if (!cfg.collect.enabled) return info("本地预览默认关闭。运行 ctx collect on 后从当前时间开始。");
  const dry = args["dry-run"] || !interactive();
  const review = async ({ content }) => {
    console.log(safePreview(content));
    const summary = redact(await ask("手写简短变更说明（回车跳过本条，输入 /stop 暂停）"));
    if (summary === "/stop") return false;
    if (!summary) return true;
    console.log("仅提交以下说明，不含原对话：\n" + safePreview(summary));
    if (!await confirm("  确认提交到 " + cfg.repo + " 并创建待确认提议？", false)) return false;
    const result = await submitReview(cfg, summary);
    ok(result.queued ? "已离线暂存，联网后运行 ctx sync。" : "已提交说明，整理后请核对提议。");
    return true;
  };
  const r = await collectOnce(cfg, { review: dry ? undefined : review, log: warn });
  if (!r.sessions.length) return info("暂时没有可预览的会话，正在进行的会话须静默 3 分钟。");
  if (dry) for (const s of r.sessions) console.log(safePreview(s.content));
}

async function cmdDaemon() {
  const initial = loadConfig();
  if (!initial?.repoId || !initial?.userId || !initial.collect.enabled) {
    // Stop a pre-upgrade worker without letting it read or send the old queue.
    if (initial?.collect.enabled) {
      initial.collect.enabled = false;
      saveConfig(initial);
    }
    if (serviceInstalled()) uninstallService();
    return;
  }
  const stamp = () => new Date().toISOString().replace("T", " ").slice(0, 19);
  console.log(`${stamp()} 后台服务启动（ctx ${VERSION}）`);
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
      if (fresh.collect.enabled) {
        const r = await collectOnce(fresh, { log: warn });
        writePrivate(path.join(scopeDir(fresh), "preview.json"), { count: r.sessions.length, at: stamp() });
        await flushOutbox(fresh);
      }
    } catch {
      console.log(stamp() + " 预览或补交失败，请运行 ctx status 检查。");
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
      await assertPrivate(cfg);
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
      if (!m.cloudOk) throw new Error("未完成：GitHub 上的模型测试还没通过。");
      return ok("模型测试通过。");
    }
    case "tools": {
      const cfg = need();
      await assertPrivate(cfg);
      const yes = !!args.yes || !interactive();
      await connectTools(cfg, args, async (q, def = true) => (yes ? def : confirm(q, def)));
      saveConfig(cfg);
      if (!cfg.connected.length) throw new Error("未接入任何工具。");
      await registerDevice(cfg, VERSION);
      return info("重启工具后运行 ctx verify 验证读写。");
    }
    case "sync": return cmdSync(args);
    case "verify": return cmdVerify();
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
      return console.log(r.queued ? "暂时连不上 GitHub，已存在本机，联网后运行 ctx sync 或再次提交。" : `已提交（${r.path}）`);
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
      return console.log(`${cmd === "ignore" ? "预览时跳过" : "恢复预览"}：${dir}`);
    }
    case "adapters": {
      const cfg = need();
      const [, action, id] = args._;
      if (action && !ADAPTERS[id]) return console.error(`未知来源：${id}。可选：${Object.keys(ADAPTERS).join(", ")}`);
      if (action === "enable" && cfg.collect.enabled) await initCursors(cfg, { adapters: [id] });
      if (action === "enable") cfg.collect.adapters = [...new Set([...cfg.collect.adapters, id])];
      if (action === "disable") cfg.collect.adapters = cfg.collect.adapters.filter((x) => x !== id);
      if (action) saveConfig(cfg);
      for (const [k, a] of Object.entries(ADAPTERS)) console.log(`${cfg.collect.adapters.includes(k) ? "●" : "○"} ${k.padEnd(12)} ${a.label}`);
      return;
    }
    case "proxy": {
      const cfg = loadConfig() || need();
      const v = args._[1];
      if (!v) return console.log(cfg.proxy ? "已设置代理" : "没有设置代理");
      if (v !== "off" && !/^https?:\/\//.test(v)) return console.error("代理地址需要以 http:// 开头，例如 http://127.0.0.1:7890");
      cfg.proxy = v === "off" ? "" : v;
      saveConfig(cfg);
      return console.log(cfg.proxy ? "已设置代理（后台服务和 AI 工具里的 ctx 也会使用）" : "已取消代理");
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
