// `ctx setup`: log in to GitHub, pick the archive repository, set the model, connect this computer.
import os from "node:os";
import { randomUUID } from "node:crypto";
import { CONFIG_PATH, DEVICES_DIR, STATUS_PATH, fileSafe, modelReady, parseConfig, validateModel } from "../shared/cards.mjs";
import { chatJson, checkTest, friendlyLlmError } from "../shared/llm.mjs";
import { TEST_SYSTEM, TEST_USER } from "../shared/prompts.mjs";
import { DEFAULT_CONFIG, loadConfig, saveConfig } from "./config.mjs";
import { initCursors } from "./collect.mjs";
import {
  assertPrivate,
  eligible,
  dispatch,
  finishDeviceLogin,
  getFile,
  gh,
  installUrl,
  installedRepos,
  isArchive,
  newRepoUrl,
  prepareRepo,
  putFile,
  secretExists,
  setSecret,
  startDeviceLogin,
  recentRunIds,
  waitForRun,
} from "./github.mjs";
import { deviceName, entryPath, nodeBinary } from "./paths.mjs";
import { installService, serviceInstalled, uninstallService } from "./service.mjs";
import { TOOLS, detectTools } from "./tools.mjs";
import { ask, askHidden, bold, choose, confirm, copyText, dim, info, interactive, ok, openUrl, step, warn } from "./ui.mjs";
import { envProxy } from "./net.mjs";

const TOTAL = 4;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function mcpEntry() {
  return { command: nodeBinary(), args: [entryPath(), "mcp"] };
}

async function login(cfg, args) {
  if (cfg.token && !args.relogin) {
    try {
      return await gh(cfg.token, "GET", "/user");
    } catch (e) {
      if (e.network) throw e;
    }
  }
  const d = await startDeviceLogin();
  const copied = copyText(d.user_code);
  info(`在浏览器打开 ${bold(d.verification_uri)} ，输入验证码 ${bold(d.user_code)}${copied ? dim("（已复制）") : ""}`);
  info(dim("页面上点 Continue → Authorize ContextCards，然后回到这里。"));
  openUrl(d.verification_uri);
  cfg.token = await finishDeviceLogin(d);
  return gh(cfg.token, "GET", "/user");
}

async function findArchives(token) {
  const repos = await installedRepos(token);
  const archives = [];
  for (const r of repos) {
    if (!eligible(r)) {
      warn(r.full_name + " 不是以 main 为默认分支的私有档案库，已跳过。");
      continue;
    }
    if (await isArchive(token, r.full_name)) archives.push(r);
  }
  if (!archives.length && repos.some((r) => !eligible(r))) throw new Error("请只授权私有档案库，默认分支须为 main。");
  return { repos, archives };
}

async function pickRepo(cfg, args, yes) {
  let { repos, archives } = await findArchives(cfg.token);
  if (!archives.length) {
    if (yes) throw new Error("找不到已授权的私有档案库，请先安装 GitHub App。");
    if (repos.length) warn(`ContextCards 已安装在 ${repos.map((r) => r.full_name).join("、")}，但这些仓库里没有 contextcards.json，不是档案库。`);
    info(`还没有档案库的话，先用模板建一个私有仓库：${bold(newRepoUrl())}`);
    info(`然后把 ContextCards 安装到这个仓库：${bold(installUrl())}`);
    info(dim("安装页面上选 Only select repositories，只勾选档案库，点 Install。完成后这里会自动继续。"));
    openUrl(installUrl());
    const deadline = Date.now() + 20 * 60_000;
    while (!archives.length) {
      if (Date.now() > deadline) throw new Error("等了 20 分钟还没检测到档案库，请完成上面两步后重新运行 ctx setup。");
      await sleep(5000);
      process.stdout.write(dim("."));
      ({ archives } = await findArchives(cfg.token));
    }
    process.stdout.write("\n");
  }
  if (args.repo) {
    const hit = archives.find((r) => r.full_name.toLowerCase() === String(args.repo).toLowerCase());
    if (!hit) throw new Error(`没有找到 ${args.repo}。可用的档案库：${archives.map((r) => r.full_name).join("、")}`);
    return hit;
  }
  if (yes && archives.length > 1 && !archives.some((r) => r.id === cfg.repoId)) throw new Error("存在多个档案库，请用 --repo 明确选择。");
  if (archives.length === 1 || yes) {
    const pref = archives.find((r) => r.id === cfg.repoId) || archives[0];
    return pref;
  }
  const i = await choose("  选择要连接的档案库（输入序号）", archives.map((r) => r.full_name));
  return archives[i];
}

async function readRepoConfig(cfg) {
  const f = await getFile(cfg.token, cfg.repo, CONFIG_PATH);
  const parsed = parseConfig(f?.text);
  return { raw: JSON.parse(f.text), sha: f.sha, model: parsed.model };
}

async function readStatus(cfg) {
  const f = await getFile(cfg.token, cfg.repo, STATUS_PATH).catch(() => null);
  try {
    return JSON.parse(f?.text || "{}");
  } catch {
    return {};
  }
}

/** Model settings. Returns { name, cloudOk }. */
export async function modelStep(cfg, args, { yes = false, force = false } = {}) {
  await assertPrivate(cfg);
  const rc = await readRepoConfig(cfg);
  const has = await secretExists(cfg.token, cfg.repo);
  const envKey = process.env.CONTEXTCARDS_API_KEY || "";
  let change = force || !rc.model.revision || !has || !!args["base-url"] || typeof args.model === "string" || !!envKey;
  if (has && !change) {
    ok(`已设置：${rc.model.name}（${rc.model.base_url}）`);
    if (!yes) change = await confirm("  要更换模型吗？", false);
  }
  let model = { ...rc.model };
  if (change) {
    if (!yes) info(dim("支持任何 OpenAI 兼容接口，例如 DeepSeek、OpenRouter、硅基流动、自建的中转。"));
    if (yes && typeof args["base-url"] !== "string") throw new Error("非交互设置必须用 --base-url 明确指定凭据的目标接口。");
    let key = "";
    for (let tries = 0; ; tries++) {
      const base_url = String(args["base-url"] || (yes ? model.base_url : await ask("  接口地址", model.base_url))).replace(/\/+$/, "");
      const name = String((typeof args.model === "string" && args.model) || (yes ? model.name : await ask("  模型名", model.name)));
      model = validateModel({ base_url, name });
      if (!yes && !(await confirm("  确认向 " + model.base_url + " 发送授权并测试 " + model.name + "？", false))) throw new Error("已取消。");
      key = envKey || (yes ? "" : await askHidden("  API Key（输入时不显示）："));
      if (!key) {
        if (yes) throw new Error("需要模型的 API Key：交互运行 ctx setup，或用环境变量 CONTEXTCARDS_API_KEY 传入。");
        warn("API Key 不能为空。整理档案要用你自己的模型。");
        continue;
      }
      process.stdout.write("  测试模型… ");
      try {
        checkTest(await chatJson({ ...model, api_key: key }, TEST_SYSTEM, TEST_USER, { maxTokens: 300, timeoutMs: 60_000 }));
        console.log("通过");
        break;
      } catch (e) {
        console.log(`没有通过：${friendlyLlmError(e)}`);
        if (yes) throw new Error("模型测试没有通过，设置没有保存。");
        if (tries < 4 && (await confirm("  重新填写？", true))) continue;
        throw new Error("已取消，模型设置没有保存。");
      }
    }
    model.revision = randomUUID();
    await assertPrivate(cfg);
    await setSecret(cfg.token, cfg.repo, JSON.stringify({ ...model, key }));
    const next = { ...rc.raw, model };
    delete next.auto_apply_sessions;
    if (!has) next.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || next.timezone || "UTC";
    if (JSON.stringify(next) !== JSON.stringify(rc.raw)) {
      await assertPrivate(cfg);
      await putFile(cfg.token, cfg.repo, CONFIG_PATH, JSON.stringify(next, null, 2) + "\n", `设置模型：${model.name}`, rc.sha);
    }
    ok("已保存。API Key 存在仓库的 Secrets 里，这台电脑上不保存。");
  }

  const shownName = model.name;
  const status = await readStatus(cfg);
  if (!change && modelReady(status, model)) return { name: shownName, cloudOk: true };
  info("在 GitHub 上实际运行一次测试（通常 30–60 秒）…");
  await assertPrivate(cfg);
  const known = await recentRunIds(cfg.token, cfg.repo).catch(() => new Set());
  const since = Date.now();
  await dispatch(cfg.token, cfg.repo, "test");
  const run = await waitForRun(cfg.token, cfg.repo, since, { known, onTick: () => process.stdout.write(dim(".")) });
  process.stdout.write("\n");
  const after = await readStatus(cfg);
  if (run?.conclusion === "success" && modelReady(after, model)) {
    ok("GitHub 上测试通过");
    return { name: shownName, cloudOk: true };
  }
  if (!run) warn(`4 分钟内没有等到结果。可以稍后在 https://github.com/${cfg.repo}/actions 查看。`);
  else warn(`GitHub 上测试没有通过：${after.model?.error || run.conclusion}。详情：${run.html_url}`);
  return { name: shownName, cloudOk: false };
}

export async function registerDevice(cfg, version) {
  await assertPrivate(cfg);
  const rel = `${DEVICES_DIR}/${fileSafe(cfg.device, "computer")}.json`;
  const prev = await getFile(cfg.token, cfg.repo, rel);
  let old = {};
  try {
    old = JSON.parse(prev?.text || "{}");
  } catch {}
  const data = {
    name: cfg.device,
    os: `${os.type()} ${os.release()}`,
    ctx: version,
    tools: cfg.connected,
    collect: !!cfg.collect.enabled,
    verified: cfg.verified || false,
    connected_at: old.connected_at || new Date().toISOString(),
  };
  const { connected_at: _a, ...a } = old;
  const { connected_at: _b, ...b } = data;
  if (prev && JSON.stringify(a) === JSON.stringify(b)) return;
  await putFile(cfg.token, cfg.repo, rel, JSON.stringify(data, null, 2) + "\n", `连接电脑：${cfg.device}`, prev?.sha);
}

export async function connectTools(cfg, args, ask1) {
  const only = typeof args.tools === "string" ? args.tools.split(",").map((s) => s.trim()) : null;
  const found = detectTools().filter((t) => (only ? only.includes(t.id) : t.found));
  if (!found.length) info("没有检测到支持的 AI 工具（Codex、Claude Code、Gemini CLI、Antigravity、OpenCode、Cursor）。装好后重新运行 ctx setup 即可。");
  const connected = [];
  const entry = mcpEntry();
  for (const t of found) {
    if (!(await ask1(`  配置 ${t.label}？`))) continue;
    try {
      TOOLS.find((x) => x.id === t.id).connect(entry);
      connected.push(t.id);
      ok(t.label);
    } catch (e) {
      warn(`${t.label}：${e.message}`);
    }
  }
  cfg.connected = [...new Set([...(cfg.connected || []), ...connected])];
  return connected.map((id) => TOOLS.find((t) => t.id === id).label);
}

export async function runSetup(args, version) {
  const yes = !!args.yes || !interactive();
  const ask1 = async (q, def = true) => (yes ? def : confirm(q, def));
  const previous = loadConfig();
  const cfg = { ...DEFAULT_CONFIG, ...(previous || {}) };
  cfg.device ||= String(args.device || deviceName());
  if (typeof args.proxy === "string") cfg.proxy = args.proxy === "off" ? "" : args.proxy;
  else if (!cfg.proxy && envProxy()) cfg.proxy = envProxy();

  console.log(bold("ContextCards 设置") + dim(`（ctx ${version}）`));
  if (cfg.proxy) info(dim("使用已设置的代理"));

  step(1, TOTAL, "登录 GitHub");
  const user = await login(cfg, args);
  cfg.login = user.login;
  cfg.userId = user.id;
  // Never pair a replacement login with the previous archive, even briefly.
  if (!previous?.repo) saveConfig({ ...cfg, repo: "", repoId: undefined, collect: DEFAULT_CONFIG.collect });
  ok(`已登录：${user.login}`);

  step(2, TOTAL, "选择档案库");
  const repo = await pickRepo(cfg, args, yes);
  cfg.repo = repo.full_name;
  cfg.repoId = repo.id;
  if (previous?.userId !== cfg.userId || previous?.repoId !== cfg.repoId) {
    cfg.collect = { ...DEFAULT_CONFIG.collect, ignore: previous?.collect?.ignore || [] };
    cfg.verified = false;
    cfg.connected = [];
  }
  await assertPrivate(cfg);
  await readRepoConfig(cfg);
  await prepareRepo(cfg);
  ok(`档案库：${cfg.repo}`);

  step(3, TOTAL, "设置模型");
  const m = await modelStep(cfg, args, { yes });
  if (!m.cloudOk) throw new Error("设置未完成：请先检查 GitHub Actions 的测试结果，再运行 ctx setup。");

  step(4, TOTAL, "连接这台电脑");
  const labels = await connectTools(cfg, args, ask1);
  cfg.collect = { ...DEFAULT_CONFIG.collect, ...cfg.collect, enabled: false };
  const sources = cfg.collect.adapters.join("、");
  const wantCollect = !yes && args.collect !== false && await confirm(
    "  启用本地会话预览？来源：" + sources + "。后台每分钟检查新会话，开机自启；仅手写并确认的摘要会上传。", false);
  // Pause the old worker before switching its active archive or resetting cursors.
  if (serviceInstalled()) uninstallService();
  saveConfig(cfg);
  if (!cfg.connected.length) throw new Error("设置未完成：尚未连接 AI 工具，请运行 ctx tools。");
  let serviceError = false;
  if (wantCollect) {
    try {
      await initCursors(cfg);
      cfg.collect.enabled = true;
      saveConfig(cfg);
      ok(installService());
    } catch {
      uninstallService();
      cfg.collect.enabled = false;
      saveConfig(cfg);
      serviceError = true;
      warn("后台服务启动失败，会话预览未开启。修复后运行 ctx collect on。");
    }
  }
  await registerDevice(cfg, version);
  ok("已登记这台电脑：" + cfg.device);
  ok("档案库　https://github.com/" + cfg.repo);
  ok("模型　　" + m.name);
  info("会话预览　" + (cfg.collect.enabled ? "已开启，仅本地预览" : "未开启"));
  ok("AI 工具　" + (labels.join("、") || cfg.connected.join("、")));
  info("重启已打开的 AI 工具。运行 ctx verify，检查一条测试资料能否提交并在新会话中读回。");
  info("手机可选：在 ChatGPT 或 Claude 的 GitHub 连接中选择档案库。");
  if (serviceError) process.exitCode = 1;
}
