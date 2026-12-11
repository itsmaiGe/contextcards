// End-to-end test: local Worker (wrangler dev) + mock model + real MCP client.
import { spawn, execFile, execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";
import { start as startMock, calls } from "./mock-llm.mjs";
import { writeBundle } from "./build-cli-bundle.mjs";
writeBundle();

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const workerDir = root;
const PORT = 8787;
const BASE = `http://127.0.0.1:${PORT}`;
const PASS = "e2e-passcode-123";
const persist = fs.mkdtempSync(path.join(os.tmpdir(), "cc-e2e-"));
let failures = 0;

function check(cond, msg) {
  if (cond) console.log(`  ✓ ${msg}`);
  else {
    failures++;
    console.log(`  ✗ ${msg}`);
  }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function waitFor(fn, ms = 15000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    const v = await fn().catch(() => null);
    if (v) return v;
    await sleep(300);
  }
  return null;
}

const wrangler = path.join(root, "node_modules", ".bin", "wrangler");
execFileSync(wrangler, ["d1", "migrations", "apply", "DB", "--local", "--persist-to", persist], { cwd: workerDir, stdio: "ignore", env: { ...process.env, CI: "1" } });
await startMock();
const dev = spawn(wrangler, ["dev", "--port", String(PORT), "--ip", "127.0.0.1", "--persist-to", persist, "--test-scheduled", "--var", `ADMIN_PASSCODE:${PASS}`, "--show-interactive-dev-session=false"], {
  cwd: workerDir,
  env: { ...process.env, CI: "1" },
  stdio: ["ignore", "pipe", "pipe"],
});
let devLog = "";
dev.stdout.on("data", (d) => (devLog += d));
dev.stderr.on("data", (d) => (devLog += d));
const cleanup = () => {
  dev.kill("SIGTERM");
  fs.rmSync(persist, { recursive: true, force: true });
};
process.on("exit", cleanup);

try {
  const up = await waitFor(() => fetch(`${BASE}/api/health`).then((r) => r.ok), 60000);
  if (!up) throw new Error("worker did not start\n" + devLog);

  console.log("面板登录");
  let r = await fetch(`${BASE}/api/login`, { method: "POST", body: JSON.stringify({ passcode: "wrong" }) });
  check(r.status === 401, "错误口令被拒绝");
  r = await fetch(`${BASE}/api/login`, { method: "POST", body: JSON.stringify({ passcode: PASS }) });
  const cookie = (r.headers.get("set-cookie") || "").split(";")[0];
  check(r.ok && cookie.startsWith("cc_session="), "正确口令登录成功");
  const panel = (p, opts = {}) =>
    fetch(`${BASE}/api/${p}`, { ...opts, headers: { cookie, origin: BASE, ...(opts.body ? { "content-type": "application/json" } : {}) } }).then(async (res) => ({ status: res.status, data: await res.json().catch(() => ({})) }));
  check((await fetch(`${BASE}/api/overview`)).status === 401, "未登录不能访问面板接口");
  check((await fetch(`${BASE}/api/settings`, { method: "PUT", headers: { cookie, origin: "https://evil.example" }, body: "{}" })).status === 403, "跨站请求被拒绝");
  const html = await fetch(`${BASE}/`).then((x) => x.text());
  check(html.includes("ContextCards") && html.includes("nonce-") === false && html.includes('<script nonce="'), "面板页面可打开");

  let su = await panel("setup");
  check(su.status === 200 && !su.data.model.done && !su.data.computer.done && !su.data.phone.done && !su.data.complete, "使用引导：初始状态全部未完成");

  console.log("模型设置");
  let s = await panel("settings", { method: "PUT", body: JSON.stringify({ llm_base_url: "http://127.0.0.1:8799/v1", llm_model: "mock", llm_api_key: "test-key" }) });
  check(s.data.settings?.llm_api_key_set === true && !JSON.stringify(s.data).includes("test-key"), "API Key 已加密保存且不回显");
  s = await panel("settings/test", { method: "POST" });
  check(s.data.ok === true, "测试模型连接成功");
  check((await panel("setup")).data.model.done === true, "使用引导：模型测试通过后打勾");
  await panel("settings", { method: "PUT", body: JSON.stringify({ llm_base_url: "http://127.0.0.1:8799/v1", llm_model: "mock-2" }) });
  check((await panel("setup")).data.model.done === false, "使用引导：换了模型需要重新测试");
  await panel("settings", { method: "PUT", body: JSON.stringify({ llm_model: "mock" }) });
  await panel("settings/test", { method: "POST" });

  console.log("设备令牌");
  const dev1 = await panel("devices", { method: "POST", body: JSON.stringify({ name: "测试 Mac" }) });
  const token = dev1.data.token;
  check(/^cc_/.test(token), "生成设备令牌");
  check((await panel("setup")).data.computer.done === false, "使用引导：只生成命令不算连上");
  const who = await fetch(`${BASE}/api/whoami`, { headers: { authorization: `Bearer ${token}` } }).then((x) => x.json());
  check(who.device?.name === "测试 Mac", "令牌可识别设备");
  su = await panel("setup");
  check(su.data.computer.done === true && su.data.computer.name === "测试 Mac" && !su.data.complete, "使用引导：电脑第一次连上后打勾");
  su = await panel("setup", { method: "POST", body: JSON.stringify({ phone_skipped: true }) });
  check(su.data.complete === true && su.data.phone.skipped === true, "使用引导：手机这步可以跳过");
  su = await panel("setup", { method: "POST", body: JSON.stringify({ phone_skipped: false }) });
  check(su.data.complete === false, "使用引导：可以撤销跳过");
  check((await fetch(`${BASE}/api/settings`, { headers: { authorization: `Bearer ${token}` } })).status === 403, "设备令牌不能改设置");

  console.log("MCP（设备令牌，2025 协议）");
  const mk = async (mode, headers) => {
    const client = new Client({ name: "e2e", version: "1.0.0" }, mode ? { versionNegotiation: { mode } } : {});
    await client.connect(new StreamableHTTPClientTransport(new URL(`${BASE}/mcp`), { requestInit: { headers } }));
    return client;
  };
  const c1 = await mk(null, { authorization: `Bearer ${token}` });
  const tools = (await c1.listTools()).tools.map((t) => t.name).sort();
  check(JSON.stringify(tools) === JSON.stringify(["get_cards", "list_cards", "submit_update"]), `工具列表：${tools.join(", ")}`);
  let res = await c1.callTool({ name: "list_cards", arguments: {} });
  check(res.content[0].text.includes("空"), "空档案库提示");
  res = await c1.callTool({ name: "submit_update", arguments: { summary: "家里路由器 OpenWrt 24.10，网关 192.168.31.1，SSH 端口改为 2222，仅密钥登录。", tool: "Claude Code" } });
  check(res.content[0].text.includes("已收到"), "提交变更");
  const card = await waitFor(async () => {
    const x = await panel("cards/infra/home-router");
    return x.status === 200 ? x.data.card : null;
  });
  check(card && card.body_md.includes("2222"), "AI 提交的变更自动生成档案 infra/home-router");
  res = await c1.callTool({ name: "get_cards", arguments: { slugs: ["infra/home-router", "infra/nope"] } });
  check(res.content[0].text.includes("2222") && res.content[0].text.includes("未找到：infra/nope"), "get_cards 读回档案");
  await c1.close();

  console.log("MCP（2026-07-28 协议协商）");
  try {
    const c2 = await mk("auto", { authorization: `Bearer ${token}` });
    const r2 = await c2.callTool({ name: "list_cards", arguments: { query: "路由器" } });
    check(r2.content[0].text.includes("infra/home-router"), "新版协议客户端可用");
    await c2.close();
  } catch (e) {
    check(false, `新版协议客户端：${e.message}`);
  }

  console.log("会话采集 → 待确认");
  r = await fetch(`${BASE}/api/ingest`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: JSON.stringify({ sessions: [
      { harness: "Codex", session_ref: "codex:x", cwd: "/tmp", content: "会话来源：Codex\n用户：路由器上装好了 AdGuard Home，监听 3000 端口\nAI：已安装并启动" },
      { harness: "Codex", session_ref: "codex:y", cwd: "/tmp", content: "会话来源：Codex\n用户：今天天气怎么样，随便闲聊几句" },
    ] }),
  });
  check(r.ok, "上传会话");
  await panel("inbox/process", { method: "POST" });
  const props = await waitFor(async () => {
    const x = await panel("proposals");
    return x.data.proposals?.length ? x.data.proposals : null;
  });
  check(props?.length === 1 && props[0].action === "update" && props[0].body_md.includes("3000"), "会话中的变更生成 1 条修改建议，闲聊被忽略");
  const acc = await panel(`proposals/${props[0].id}/accept`, { method: "POST", body: "{}" });
  check(acc.data.card?.version === 2, "确认建议后档案升到第 2 版");

  console.log("导入、编辑、回滚、删除");
  await panel("import", { method: "POST", body: JSON.stringify({ files: [{ name: "blog.md", content: "# 博客\n博客部署在 Cloudflare Pages，仓库 example/blog，域名 blog.example.com" }] }) });
  await panel("inbox/process", { method: "POST" });
  const imp = await waitFor(async () => {
    const x = await panel("proposals");
    return x.data.proposals?.find((p) => p.slug === "projects/blog");
  });
  check(imp && imp.action === "create", "导入资料生成新建建议");
  const put = await panel("cards/infra/home-router", { method: "PUT", body: JSON.stringify({ title: "家庭路由器", summary: "手改", tags: ["x"], body_md: "## 现状\n- 手动内容", expected_version: 2 }) });
  check(put.data.card?.version === 3, "手动编辑");
  const stale = await panel("cards/infra/home-router", { method: "PUT", body: JSON.stringify({ title: "x", summary: "", tags: [], body_md: "y", expected_version: 2 }) });
  check(stale.status === 409, "基于旧版本的编辑被拒绝");
  const rev = await panel("cards/infra/home-router/revert", { method: "POST", body: JSON.stringify({ version: 1 }) });
  check(rev.data.card?.version === 4 && rev.data.card.body_md.includes("2222") && !rev.data.card.body_md.includes("3000"), "回滚到第 1 版");
  const sec = await panel("cards/prefs/secrets-test", { method: "PUT", body: JSON.stringify({ title: "t", summary: "", tags: [], body_md: `token: ${"Zq9".repeat(8)}`, expected_version: 0 }) });
  check(sec.data.card && !sec.data.card.body_md.includes("Zq9Zq9") && sec.data.card.body_md.includes("[REDACTED]"), "写入档案前再次脱敏");
  check((await panel("cards/prefs/secrets-test", { method: "DELETE" })).status === 200, "删除档案");

  console.log("OAuth（手机/网页连接器）");
  const prm = await fetch(`${BASE}/.well-known/oauth-protected-resource/mcp`).then((x) => x.json()).catch(() => null);
  check(prm?.resource === `${BASE}/mcp`, "受保护资源元数据");
  const asm = await fetch(`${BASE}/.well-known/oauth-authorization-server`).then((x) => x.json());
  check(!!asm.registration_endpoint && !!asm.authorization_endpoint, "授权服务器元数据");
  const unauth = await fetch(`${BASE}/mcp`, { method: "POST", headers: { "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }) });
  check(unauth.status === 401 && (unauth.headers.get("www-authenticate") || "").includes("resource_metadata"), "未授权的 MCP 请求返回 401 并指向元数据");
  const reg = await fetch(asm.registration_endpoint, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ client_name: "Test Phone", redirect_uris: ["http://localhost:9999/cb"], token_endpoint_auth_method: "none", grant_types: ["authorization_code", "refresh_token"], response_types: ["code"] }) }).then((x) => x.json());
  check(!!reg.client_id, "动态注册客户端");
  const verifier = crypto.randomBytes(32).toString("base64url");
  const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
  const authUrl = `${asm.authorization_endpoint}?response_type=code&client_id=${encodeURIComponent(reg.client_id)}&redirect_uri=${encodeURIComponent("http://localhost:9999/cb")}&code_challenge=${challenge}&code_challenge_method=S256&state=xyz&scope=cards&resource=${encodeURIComponent(`${BASE}/mcp`)}`;
  const page = await fetch(authUrl);
  const pageHtml = await page.text();
  const handle = pageHtml.match(/name="handle" value="([^"]+)"/)?.[1];
  const consentCookies = (page.headers.getSetCookie?.() || []).map((c) => c.split(";")[0]).join("; ");
  check(page.ok && !!handle && pageHtml.includes("Test Phone"), "授权页显示应用名称并要求口令");
  const post = (pass) => fetch(asm.authorization_endpoint, { method: "POST", redirect: "manual", headers: { "content-type": "application/x-www-form-urlencoded", cookie: consentCookies, origin: BASE }, body: new URLSearchParams({ handle, passcode: pass, decision: "approve" }) });
  const bad = await post("nope");
  check(bad.status === 401, "授权页错误口令被拒绝");
  const good = await post(PASS);
  const loc = good.headers.get("location") || "";
  const code = new URL(loc, BASE).searchParams.get("code");
  check(good.status === 302 && !!code, "输入口令后跳回应用并带授权码");
  const tok = await fetch(`${BASE}/oauth/token`, { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "authorization_code", code, redirect_uri: "http://localhost:9999/cb", client_id: reg.client_id, code_verifier: verifier, resource: `${BASE}/mcp` }) }).then((x) => x.json());
  check(!!tok.access_token && !!tok.refresh_token, "换取访问令牌和刷新令牌");
  const c3 = await mk(null, { authorization: `Bearer ${tok.access_token}` });
  const r3 = await c3.callTool({ name: "list_cards", arguments: {} });
  check(r3.content[0].text.includes("infra/home-router"), "OAuth 令牌可调用 MCP");
  await new Promise((r) => setTimeout(r, 300));
  su = await panel("setup");
  check(su.data.phone.done === true && su.data.complete === true, "使用引导：手机授权后打勾，全部完成");
  su = await panel("setup", { method: "POST", body: JSON.stringify({ dismissed: true }) });
  check(su.data.dismissed === true && (await panel("overview")).data.setup?.dismissed === true, "使用引导：可以收起");
  await c3.close();

  console.log("命令行工具（临时 HOME）");
  {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), "cc-home-"));
    fs.mkdirSync(path.join(home, ".codex", "sessions", "2026", "12"), { recursive: true });
    fs.writeFileSync(path.join(home, ".codex", "config.toml"), 'model = "gpt"\n');
    fs.writeFileSync(path.join(home, ".codex", "sessions", "2026", "12", "old.jsonl"), JSON.stringify({ type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text: "旧会话，路由器" }] } }) + "\n");
    const env = { ...process.env, HOME: home, CODEX_HOME: path.join(home, ".codex"), PATH: "/usr/bin:/bin" };
    const ctx = (...a) => execFileSync(process.execPath, [path.join(root, "cli", "src", "cli.mjs"), ...a], { env, encoding: "utf8" });
    const out = ctx("connect", BASE, "--token", token, "--yes", "--no-service");
    check(out.includes("Codex") && out.includes("✓"), "connect 自动配置检测到的 Codex");
    const toml = fs.readFileSync(path.join(home, ".codex", "config.toml"), "utf8");
    check(toml.includes("[mcp_servers.contextcards]") && toml.includes('model = "gpt"'), "写入 Codex MCP 配置且保留原配置");
    check(fs.readFileSync(path.join(home, ".codex", "AGENTS.md"), "utf8").includes("submit_update"), "写入 Codex 全局说明");
    const cfgFile = path.join(home, ".contextcards", "config.json");
    check((fs.statSync(cfgFile).mode & 0o777) === 0o600, "本地配置文件权限 600");
    const cfg = JSON.parse(fs.readFileSync(cfgFile, "utf8"));
    cfg.collect.idleSeconds = 0;
    fs.writeFileSync(cfgFile, JSON.stringify(cfg));
    check(ctx("collect", "--dry-run").includes("没有需要上传"), "首次连接不上传已有的旧会话");
    const sess = path.join(home, ".codex", "sessions", "2026", "12", "new.jsonl");
    fs.writeFileSync(sess, [
      { type: "session_meta", payload: { cwd: "/srv/app" } },
      { type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text: `路由器管理密码 password=${"Hx7".repeat(5)}，把 DHCP 范围改成 100-200` }] } },
    ].map((x) => JSON.stringify(x)).join("\n") + "\n");
    const past = new Date(Date.now() - 600_000);
    fs.utimesSync(sess, past, past);
    const dry = ctx("collect", "--dry-run");
    check(dry.includes("DHCP") && !dry.includes("Hx7Hx7") && dry.includes("[REDACTED]"), "新会话被采集且密码在本地已脱敏");
    check(ctx("collect").includes("上传了 1 段"), "上传新会话");
    check(ctx("collect").includes("上传了 0 段"), "同一会话不重复上传");
    check(ctx("status").includes("连接：正常"), "status 显示连接正常");
    check(ctx("list").includes("infra/home-router"), "list 列出档案");
    check(ctx("note", "路由器", "NTP", "服务器改为", "ntp.aliyun.com").includes("已提交"), "note 手动提交");
    const ctxFail = (...a) => {
      try {
        ctx(...a);
        return "";
      } catch (e) {
        return String(e.stderr || "") + String(e.stdout || "");
      }
    };
    check(ctxFail("connect", "http://127.0.0.1:9", "--token", token, "--yes", "--no-service").includes("连不上"), "连不上服务器时给出明确提示");
    check(ctxFail("connect", BASE, "--token", "cc_invalid", "--yes", "--no-service").includes("令牌无效"), "令牌错误时给出明确提示");
    {
      const http = await import("node:http");
      const net = await import("node:net");
      let proxied = 0;
      const proxy = http.createServer((req, res) => {
        proxied++;
        const u = new URL(req.url);
        const up = http.request({ host: u.hostname, port: u.port, path: u.pathname + u.search, method: req.method, headers: req.headers }, (r) => {
          res.writeHead(r.statusCode, r.headers);
          r.pipe(res);
        });
        req.pipe(up);
      });
      proxy.on("connect", (req, sock, head) => {
        proxied++;
        const [h, p] = req.url.split(":");
        const up = net.connect(Number(p), h, () => {
          sock.write("HTTP/1.1 200 OK\r\n\r\n");
          up.write(head);
          up.pipe(sock);
          sock.pipe(up);
        });
      });
      await new Promise((r) => proxy.listen(8798, "127.0.0.1", r));
      const ctxAsync = (...a) => new Promise((resolve) => execFile(process.execPath, [path.join(root, "cli", "src", "cli.mjs"), ...a], { env }, (err, stdout, stderr) => resolve(stdout + stderr)));
      const out2 = await ctxAsync("connect", BASE, "--token", token, "--yes", "--no-service", "--no-collect", "--proxy", "http://127.0.0.1:8798");
      check(out2.includes("使用代理") && proxied > 0, `--proxy 时请求经过代理（${proxied} 次）`);
      const before = proxied;
      const st2 = await ctxAsync("status");
      check(st2.includes("连接：正常") && proxied > before, "保存的代理设置后续命令也使用");
      await ctxAsync("connect", BASE, "--token", token, "--yes", "--no-service", "--proxy", "off");
      proxy.close();
    }
    const alt = BASE.replace("127.0.0.1", "localhost");
    check(ctx("set-url", alt).includes("已从"), "set-url 切换到新地址");
    check(fs.readFileSync(path.join(home, ".codex", "config.toml"), "utf8").includes(`${alt}/mcp`) && JSON.parse(fs.readFileSync(cfgFile, "utf8")).server === alt, "set-url 同步更新了 AI 工具配置和本地配置");
    check(ctx("status").includes("连接：正常"), "新地址连接正常");
    check(ctx("--version").trim() === JSON.parse(fs.readFileSync(path.join(root, "cli", "package.json"), "utf8")).version, "--version 输出版本号");
    const dis = ctx("disconnect");
    check(dis.includes("Codex") && !fs.existsSync(path.join(home, ".contextcards")), "disconnect 移除配置和本地数据");
    check(fs.readFileSync(path.join(home, ".codex", "config.toml"), "utf8").trim() === 'model = "gpt"' && !fs.existsSync(path.join(home, ".codex", "AGENTS.md")), "Codex 配置恢复原样");
    fs.rmSync(home, { recursive: true, force: true });
  }

  console.log("安装脚本（curl | sh）");
  {
    const home = fs.mkdtempSync(path.join(os.tmpdir(), "cc-inst-"));
    fs.mkdirSync(path.join(home, ".local", "bin"), { recursive: true });
    const env = { ...process.env, HOME: home, PATH: `${path.join(home, ".local", "bin")}:${path.dirname(process.execPath)}:/usr/bin:/bin` };
    delete env.CONTEXTCARDS_DIR;
    const bundle = await fetch(`${BASE}/cli/bundle.json`).then((x) => x.json());
    check(bundle.version === JSON.parse(fs.readFileSync(path.join(root, "cli", "package.json"), "utf8")).version && Object.keys(bundle.files).length > 10, `服务器分发 ctx ${bundle.version}`);
    const sh = (cmd) => new Promise((resolve) => execFile("/bin/sh", ["-c", cmd], { env, cwd: home }, (err, stdout, stderr) => resolve({ code: err ? err.code || 1 : 0, out: stdout + stderr })));
    const inst = await sh(`curl -fsSL ${BASE}/install | sh -s -- --token ${token} --no-service`);
    check(inst.code === 0 && inst.out.includes("已连接到") && inst.out.includes("ctx status"), "一行命令完成安装和连接");
    if (process.env.SHOW_INSTALL) console.log(inst.out);
    check(fs.existsSync(path.join(home, ".contextcards", "app", "src", "cli.mjs")) && fs.lstatSync(path.join(home, ".local", "bin", "ctx")).isSymbolicLink(), "工具装到 ~/.contextcards，ctx 命令可直接使用");
    check((await sh("ctx status")).out.includes("连接：正常"), "ctx status 正常");
    check((await sh("ctx update")).out.includes("已是最新版本"), "ctx update 从服务器更新");
    const bad = await sh(`curl -fsSL ${BASE}/install | sh -s -- --token cc_wrong --no-service`);
    check(bad.code !== 0 && bad.out.includes("令牌无效"), "安装时令牌错误给出提示");
    const dis = await sh("ctx disconnect");
    check(dis.out.includes("已删除本地数据") && !fs.existsSync(path.join(home, ".contextcards")) && !fs.existsSync(path.join(home, ".local", "bin", "ctx")), "disconnect 删除工具、数据和 ctx 命令");
    fs.rmSync(home, { recursive: true, force: true });
  }

  console.log("定时任务与作废");
  r = await fetch(`${BASE}/__scheduled?cron=*/5+*+*+*+*`);
  check(r.ok, "定时任务可运行");
  const devs = await panel("devices");
  await panel(`devices/${devs.data.devices[0].id}/revoke`, { method: "POST" });
  const after = await fetch(`${BASE}/mcp`, { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json, text/event-stream" }, body: JSON.stringify({ jsonrpc: "2.0", id: 1, method: "tools/list" }) });
  check(after.status === 401, "作废后的设备令牌被拒绝");
  check((await fetch(`${BASE}/api/whoami`, { headers: { authorization: `Bearer ${token}` } })).status === 401, "作废后不能上传");
  const dev2 = await panel("devices", { method: "POST", body: JSON.stringify({ name: "另一台" }) });
  check((await panel(`devices/${dev2.data.device?.id || "x"}`, { method: "DELETE" })).status === 400, "未作废的设备不能直接移除");
  check((await panel(`devices/${devs.data.devices[0].id}`, { method: "DELETE" })).status === 200, "已作废的设备可以从列表移除");
  check(calls.every((c) => !c.user.includes("test-key")), "模型收到的内容不含 API Key");
} catch (e) {
  failures++;
  console.error("出错：", e);
  console.error(devLog.slice(-3000));
} finally {
  cleanup();
}
console.log(failures ? `\n${failures} 项失败` : "\n全部通过");
process.exit(failures ? 1 : 0);
