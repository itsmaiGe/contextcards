// `ctx setup`: log in to GitHub, pick the archive repository, set the model, connect this computer.
import os from "node:os";
import { CONFIG_PATH, DEVICES_DIR, STATUS_PATH, fileSafe } from "../shared/cards.mjs";
import { chatJson, friendlyLlmError } from "../shared/llm.mjs";
import { TEST_SYSTEM, TEST_USER } from "../shared/prompts.mjs";
import { DEFAULT_CONFIG, loadConfig, saveConfig } from "./config.mjs";
import { initCursors } from "./collect.mjs";
import {
  deleteSecret,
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
  waitForRun,
} from "./github.mjs";
import { deviceName, entryPath, nodeBinary } from "./paths.mjs";
import { installService } from "./service.mjs";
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
  for (const r of repos) if (await isArchive(token, r.full_name)) archives.push(r);
  return { repos, archives };
}

async function pickRepo(cfg, args, yes) {
  let { repos, archives } = await findArchives(cfg.token);
  if (!archives.length) {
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
    return hit.full_name;
  }
  if (archives.length === 1 || yes) {
    const pref = archives.find((r) => r.full_name === cfg.repo) || archives[0];
    return pref.full_name;
  }
  const i = await choose("  选择要连接的档案库（输入序号）", archives.map((r) => r.full_name));
  return archives[i].full_name;
}

async function readRepoConfig(cfg) {
  const f = await getFile(cfg.token, cfg.repo, CONFIG_PATH);
  let raw = {};
  try {
    raw = JSON.parse(f?.text || "{}");
  } catch {}
  return { raw, sha: f?.sha, model: { ...DEFAULT_CONFIG_MODEL, ...(raw.model || {}) } };
}
const DEFAULT_CONFIG_MODEL = { base_url: "https://api.deepseek.com/v1", name: "deepseek-chat" };

async function readStatus(cfg) {
  const f = await getFile(cfg.token, cfg.repo, STATUS_PATH).catch(() => null);
  try {
    return JSON.parse(f?.text || "{}");
  } catch {
    return {};
  }
}

/** Model settings. Returns { name, free, cloudOk }. */
export async function modelStep(cfg, args, { yes = false, force = false } = {}) {
  const rc = await readRepoConfig(cfg);
  const has = await secretExists(cfg.token, cfg.repo);
  const envKey = process.env.CONTEXTCARDS_API_KEY || "";
  let change = force || !has || !!args["base-url"] || typeof args.model === "string" || !!envKey;
  if (has && !change) {
    ok(`已设置：${rc.model.name}（${rc.model.base_url}）`);
    if (!yes) change = await confirm("  要更换模型吗？", false);
  }
  let model = { ...rc.model };
  let free = !has && !change;
  if (change) {
    if (!yes) info(dim("支持任何 OpenAI 兼容接口，例如 DeepSeek、OpenRouter、硅基流动、自建的中转。"));
    let key = "";
    for (let tries = 0; ; tries++) {
      const base_url = String(args["base-url"] || (yes ? model.base_url : await ask("  接口地址", model.base_url))).replace(/\/+$/, "");
      const name = String((typeof args.model === "string" && args.model) || (yes ? model.name : await ask("  模型名", model.name)));
      key = envKey || (yes ? "" : await askHidden("  API Key（输入时不显示；直接回车则先用 GitHub 免费模型试用）："));
      model = { base_url, name };
      if (!key) {
        free = true;
        warn("先用 GitHub 免费模型（openai/gpt-4.1）。它单次能读的内容较短，长会话效果会差一些；以后运行 ctx model 可以换成自己的。");
        break;
      }
      free = false;
      process.stdout.write("  测试模型… ");
      try {
        await chatJson({ ...model, api_key: key }, TEST_SYSTEM, TEST_USER, { maxTokens: 300, timeoutMs: 60_000 });
        console.log("通过");
        break;
      } catch (e) {
        console.log(`没有通过：${friendlyLlmError(e)}`);
        if (yes) throw new Error("模型测试没有通过，设置没有保存。");
        if (tries < 4 && (await confirm("  重新填写？", true))) continue;
        if (await confirm("  仍然保存这些设置？", false)) break;
        throw new Error("已取消，模型设置没有保存。");
      }
    }
    if (free) await deleteSecret(cfg.token, cfg.repo);
    else await setSecret(cfg.token, cfg.repo, key);
    const next = { ...rc.raw, model };
    if (!has) next.timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || next.timezone || "UTC";
    if (JSON.stringify(next) !== JSON.stringify(rc.raw)) {
      await putFile(cfg.token, cfg.repo, CONFIG_PATH, JSON.stringify(next, null, 2) + "\n", `设置模型：${model.name}`, rc.sha);
    }
    ok(free ? "已保存（使用 GitHub 免费模型）" : "已保存。API Key 存在仓库的 Secrets 里，这台电脑上不保存。");
  }

  const shownName = free ? "openai/gpt-4.1（GitHub 免费模型）" : model.name;
  const status = await readStatus(cfg);
  if (!change && status.model?.ok) return { name: shownName, free, cloudOk: true };
  info("在 GitHub 上实际运行一次测试（通常 30–60 秒）…");
  const since = Date.now();
  await dispatch(cfg.token, cfg.repo, "test");
  const run = await waitForRun(cfg.token, cfg.repo, since, { onTick: () => process.stdout.write(dim(".")) });
  process.stdout.write("\n");
  const after = await readStatus(cfg);
  if (run?.conclusion === "success" && after.model?.ok) {
    ok("GitHub 上测试通过");
    return { name: shownName, free, cloudOk: true };
  }
  if (!run) warn(`4 分钟内没有等到结果。可以稍后在 https://github.com/${cfg.repo}/actions 查看。`);
  else warn(`GitHub 上测试没有通过：${after.model?.error || run.conclusion}。详情：${run.html_url}`);
  return { name: shownName, free, cloudOk: false };
}

async function registerDevice(cfg, version) {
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
  cfg.connected = [...new Set([...(cfg.connected || []).filter((id) => !found.some((f) => f.id === id)), ...connected])];
  return connected.map((id) => TOOLS.find((t) => t.id === id).label);
}

export async function runSetup(args, version) {
  const yes = !!args.yes || !interactive();
  const ask1 = async (q, def = true) => (yes ? def : confirm(q, def));
  const cfg = { ...DEFAULT_CONFIG, ...(loadConfig() || {}) };
  cfg.device ||= String(args.device || deviceName());
  if (typeof args.proxy === "string") cfg.proxy = args.proxy === "off" ? "" : args.proxy;
  else if (!cfg.proxy && envProxy()) cfg.proxy = envProxy();

  console.log(bold("ContextCards 设置") + dim(`（ctx ${version}）`));
  if (cfg.proxy) info(dim(`使用代理 ${cfg.proxy}`));

  step(1, TOTAL, "登录 GitHub");
  const user = await login(cfg, args);
  cfg.login = user.login;
  saveConfig(cfg);
  ok(`已登录：${user.login}`);

  step(2, TOTAL, "选择档案库");
  cfg.repo = await pickRepo(cfg, args, yes);
  saveConfig(cfg);
  await prepareRepo(cfg.token, cfg.repo);
  ok(`档案库：${cfg.repo}`);

  step(3, TOTAL, "设置模型");
  const m = await modelStep(cfg, args, { yes });

  step(4, TOTAL, "连接这台电脑");
  const labels = await connectTools(cfg, args, ask1);
  if (args.collect !== false && !yes) {
    info(dim("会话采集：在后台常驻一个小程序（开机自启），每分钟检查一次新的 AI 对话，去掉密码等内容后上传，"));
    info(dim("用来补上 AI 忘记提交的修改；整理结果要你在 GitHub 上确认后才生效。不开启也能正常读写档案，以后可用 ctx collect on 开启。"));
  }
  const wantCollect = args.collect !== false && (await ask1("  开启会话采集？", !yes));
  cfg.collect = { ...DEFAULT_CONFIG.collect, ...(cfg.collect || {}), enabled: wantCollect };
  saveConfig(cfg);
  if (wantCollect) {
    await initCursors(cfg, { backfillDays: Number(args["backfill-days"] || 0) });
    if (args.service !== false) {
      try {
        ok(installService());
      } catch (e) {
        warn(`后台服务安装失败：${e.message}`);
      }
    }
  }
  await registerDevice(cfg, version);
  ok(`已登记这台电脑：${cfg.device}`);

  console.log(`\n${bold("完成")}`);
  ok(`档案库　https://github.com/${cfg.repo}`);
  (m.cloudOk ? ok : warn)(`模型　　${m.name}${m.cloudOk ? "" : "（GitHub 上的测试还没通过）"}`);
  if (labels.length) ok(`AI 工具　${labels.join("、")}（已打开的需要重启后生效）`);
  else warn("AI 工具　没有配置");
  ok(`会话采集　${wantCollect ? "已开启（后台常驻，开机自启）" : "未开启"}`);
  info(`· 手机（可选）：在 ChatGPT 或 Claude 里打开 GitHub 连接，选择 ${cfg.repo}`);
  info(dim("常用命令：ctx status 查看状态　ctx model 更换模型　ctx disconnect 断开这台电脑"));
}
