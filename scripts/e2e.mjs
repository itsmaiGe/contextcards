// End-to-end test of the ctx tool (dist/ctx.mjs) against a mock GitHub API and a mock model.
//   setup → MCP read/write → offline cache and outbox → status → disconnect
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawn } from "node:child_process";
import { createMockGitHub } from "./mock-github.mjs";
import { start as startLlm } from "./mock-llm.mjs";

const root = new URL("..", import.meta.url).pathname;
const ctxBin = path.join(root, "dist", "ctx.mjs");
const repo = "me/my-contextcards";
const template = (rel) => fs.readFileSync(path.join(root, "template", rel), "utf8");
let failures = 0;
const check = (name, cond, extra = "") => {
  console.log(`${cond ? "✓" : "✗"} ${name}${!cond && extra ? `\n    ${extra}` : ""}`);
  if (!cond) failures++;
};

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cc-e2e-"));
const HOME = path.join(tmp, "home");
fs.mkdirSync(path.join(HOME, ".codex"), { recursive: true });
fs.mkdirSync(path.join(HOME, ".claude"), { recursive: true });
fs.writeFileSync(path.join(HOME, ".codex", "config.toml"), 'model = "gpt-5"\n');
const env = {
  PATH: "/usr/bin:/bin",
  HOME,
  CODEX_HOME: path.join(HOME, ".codex"),
  CONTEXTCARDS_DIR: path.join(HOME, ".contextcards"),
  CONTEXTCARDS_GITHUB_API: "http://127.0.0.1:8798",
  CONTEXTCARDS_GITHUB_WEB: "http://127.0.0.1:8798",
  CONTEXTCARDS_NO_BROWSER: "1",
  NO_COLOR: "1",
};
// Async on purpose: the mock servers live in this process.
const ctx = (args, extra = {}) =>
  new Promise((resolve) => {
    const p = spawn(process.execPath, [ctxBin, ...args], { env: { ...env, ...extra } });
    let stdout = "";
    let stderr = "";
    p.stdout.on("data", (d) => (stdout += d));
    p.stderr.on("data", (d) => (stderr += d));
    const t = setTimeout(() => p.kill(), 90_000);
    p.on("close", (status) => {
      clearTimeout(t);
      resolve({ status, stdout, stderr });
    });
  });

const gh = createMockGitHub({
  repo,
  files: {
    "contextcards.json": template("contextcards.json"),
    "README.md": template("README.md"),
    ".contextcards/index.json": JSON.stringify({ cards: [{ slug: "infra/home-router", title: "家庭路由器", summary: "TR3000，192.168.100.1", tags: ["router"], updated: "2026-12-12T00:00:00Z" }] }),
    "cards/infra/home-router.md": '---\ntitle: "家庭路由器"\nsummary: "TR3000，192.168.100.1"\ntags: ["router"]\nupdated: "2026-12-12T00:00:00Z"\n---\n\n## 现状\n- TR3000\n- 地址 192.168.100.1\n',
  },
});
await gh.start();
const llm = await startLlm();

try {
  // ---- setup with a wrong key: refused, nothing saved
  let r = await ctx(["setup", "--yes", "--no-collect", "--tools", "codex,claude-code", "--base-url", "http://127.0.0.1:8799/v1", "--model", "mock"], { CONTEXTCARDS_API_KEY: "wrong" });
  check("setup refuses a key that fails the model test", r.status !== 0 && /模型测试没有通过/.test(r.stderr + r.stdout), r.stdout + r.stderr);
  check("  after logging in with the device code", /ABCD-1234/.test(r.stdout) && /已登录：me/.test(r.stdout));
  check("  and stores no secret", !gh.state.secrets.has("CONTEXTCARDS_API_KEY"));

  // ---- setup
  r = await ctx(["setup", "--yes", "--no-collect", "--tools", "codex,claude-code", "--base-url", "http://127.0.0.1:8799/v1", "--model", "mock"], { CONTEXTCARDS_API_KEY: "test-key" });
  check("setup succeeds", r.status === 0, r.stdout + r.stderr);
  check("  reuses the saved login", !/ABCD-1234/.test(r.stdout) && /已登录：me/.test(r.stdout));
  check("  picks the archive repository", r.stdout.includes(`档案库：${repo}`));
  check("  stores the API key as an encrypted repository secret", gh.state.secrets.get("CONTEXTCARDS_API_KEY") === "test-key");
  const rc = JSON.parse(gh.state.files.get("contextcards.json"));
  check("  writes the model to contextcards.json", rc.model.base_url === "http://127.0.0.1:8799/v1" && rc.model.name === "mock" && !!rc.timezone);
  check("  lets the workflow open pull requests", gh.state.workflowPerms.can_approve_pull_request_reviews === true && gh.state.repoSettings.delete_branch_on_merge === true);
  check("  runs the model test on GitHub", gh.state.dispatches.some((d) => d.inputs?.task === "test") && /GitHub 上测试通过/.test(r.stdout));
  const dev = [...gh.state.files.keys()].find((k) => k.startsWith(".contextcards/devices/"));
  check("  registers this computer", !!dev && JSON.parse(gh.state.files.get(dev)).tools.includes("codex"));
  const toml = fs.readFileSync(path.join(HOME, ".codex", "config.toml"), "utf8");
  check("  configures Codex with a local command", toml.includes('[mcp_servers.contextcards]') && toml.includes(`"${ctxBin}", "mcp"`) && toml.startsWith('model = "gpt-5"'));
  const claude = JSON.parse(fs.readFileSync(path.join(HOME, ".claude.json"), "utf8"));
  check("  configures Claude Code", claude.mcpServers.contextcards.type === "stdio" && claude.mcpServers.contextcards.args[1] === "mcp");
  const cfg = JSON.parse(fs.readFileSync(path.join(env.CONTEXTCARDS_DIR, "config.json"), "utf8"));
  check("  keeps no API key on this computer", !JSON.stringify(cfg).includes("test-key") && cfg.repo === repo);
  check("  config file is private", (fs.statSync(path.join(env.CONTEXTCARDS_DIR, "config.json")).mode & 0o077) === 0);

  // ---- second run is quiet: no new login, no model change
  const before = gh.state.dispatches.length;
  r = await ctx(["setup", "--yes", "--no-collect", "--tools", "codex"]);
  check("re-running setup keeps the login and the model", r.status === 0 && !/ABCD-1234/.test(r.stdout) && /已设置：mock/.test(r.stdout) && gh.state.dispatches.length === before, r.stdout + r.stderr);

  // ---- MCP
  const mcp = async (messages, extraEnv = {}) => {
    const p = spawn(process.execPath, [ctxBin, "mcp"], { env: { ...env, ...extraEnv } });
    let out = "";
    p.stdout.on("data", (d) => (out += d));
    for (const m of messages) p.stdin.write(JSON.stringify(m) + "\n");
    const want = messages.filter((m) => m.id !== undefined).length;
    const deadline = Date.now() + 20_000;
    while (out.split("\n").filter(Boolean).length < want && Date.now() < deadline) await new Promise((r) => setTimeout(r, 50));
    p.kill();
    return out.split("\n").filter(Boolean).map((l) => JSON.parse(l));
  };
  const call = (id, name, args) => ({ jsonrpc: "2.0", id, method: "tools/call", params: { name, arguments: args } });
  let replies = await mcp([
    { jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "t", version: "1" } } },
    { jsonrpc: "2.0", method: "notifications/initialized" },
    { jsonrpc: "2.0", id: 2, method: "tools/list" },
    call(3, "list_cards", {}),
    call(4, "get_cards", { slugs: ["infra/home-router", "infra/nope"] }),
    call(5, "submit_update", { summary: "路由器 5G 信道改为 36，已验证。password=hunter2hunter2", tool: "Codex", slug: "infra/home-router" }),
  ]);
  const byId = Object.fromEntries(replies.map((x) => [x.id, x]));
  check("MCP initialize", byId[1]?.result?.protocolVersion === "2025-06-18" && byId[1].result.serverInfo.name === "contextcards");
  check("MCP lists three tools", byId[2]?.result?.tools?.map((t) => t.name).join(",") === "list_cards,get_cards,submit_update");
  check("MCP list_cards", byId[3]?.result?.content?.[0]?.text.includes("[infra/home-router] 家庭路由器"), JSON.stringify(byId[3]));
  const got = byId[4]?.result?.content?.[0]?.text || "";
  check("MCP get_cards", got.includes("# 家庭路由器") && got.includes("地址 192.168.100.1") && got.includes("未找到：infra/nope"));
  const inbox = [...gh.state.files.keys()].filter((k) => k.startsWith("inbox/"));
  check("MCP submit_update writes one inbox file", byId[5]?.result?.content?.[0]?.text.startsWith("已提交（inbox/") && inbox.length === 1);
  const item = JSON.parse(gh.state.files.get(inbox[0]));
  check("  the note is redacted and tagged", item.kind === "note" && item.harness === "Codex" && item.slug_hint === "infra/home-router" && !item.content.includes("hunter2"));

  // ---- offline: cache for reads, outbox for writes
  await gh.stop();
  replies = await mcp([call(1, "list_cards", { query: "路由器" }), call(2, "get_cards", { slugs: ["infra/home-router"] }), call(3, "submit_update", { summary: "离线时提交的一条变更说明，内容足够长。", tool: "Codex" })]);
  const off = Object.fromEntries(replies.map((x) => [x.id, x]));
  check("offline list_cards uses the cache", off[1]?.result?.content?.[0]?.text.includes("家庭路由器") && off[1].result.content[0].text.includes("本机缓存"));
  check("offline get_cards uses the cache", off[2]?.result?.content?.[0]?.text.includes("地址 192.168.100.1"));
  check("offline submit_update is queued", off[3]?.result?.content?.[0]?.text.includes("联网后会自动提交") && fs.readdirSync(path.join(env.CONTEXTCARDS_DIR, "outbox")).length === 1);
  await gh.start();
  r = await ctx(["note", "回到在线后用命令行提交的说明"]);
  const inbox2 = [...gh.state.files.keys()].filter((k) => k.startsWith("inbox/"));
  check("the next submission sends the queued note first", r.status === 0 && inbox2.length === 3 && fs.readdirSync(path.join(env.CONTEXTCARDS_DIR, "outbox")).length === 0, r.stdout + r.stderr);

  // ---- status
  r = await ctx(["status"]);
  check("status shows the checklist", r.status === 0 && /✓ ② 连接电脑/.test(r.stdout) && /✓ ③ 模型测试通过（mock）/.test(r.stdout) && /档案　1 份/.test(r.stdout), r.stdout + r.stderr);

  // ---- model change with a bad key is rejected; nothing changes
  r = await ctx(["model", "--yes"], { CONTEXTCARDS_API_KEY: "bad" });
  check("ctx model rejects a failing key", r.status !== 0 && gh.state.secrets.get("CONTEXTCARDS_API_KEY") === "test-key");

  // ---- disconnect
  r = await ctx(["disconnect"]);
  check("disconnect succeeds", r.status === 0, r.stdout + r.stderr);
  check("  removes the Codex block", fs.readFileSync(path.join(HOME, ".codex", "config.toml"), "utf8").trim() === 'model = "gpt-5"');
  check("  removes the Claude Code server", !JSON.parse(fs.readFileSync(path.join(HOME, ".claude.json"), "utf8")).mcpServers?.contextcards);
  check("  removes the device from the archive", ![...gh.state.files.keys()].some((k) => k.startsWith(".contextcards/devices/")));
  check("  removes local data", !fs.existsSync(env.CONTEXTCARDS_DIR));
} finally {
  await gh.stop().catch(() => {});
  llm.close();
  fs.rmSync(tmp, { recursive: true, force: true });
}

console.log(failures ? `\n${failures} 项失败` : "\n全部通过");
process.exit(failures ? 1 : 0);
