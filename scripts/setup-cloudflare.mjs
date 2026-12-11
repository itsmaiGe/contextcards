// One-shot Cloudflare setup: login, create D1 + KV, set passcode, migrate, deploy.
// Usage: npm run setup -- [--domain ctx.example.com]
// Optional: CONTEXTCARDS_PASSCODE=... sets the panel passcode without prompting.
import { execFileSync, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const workerDir = path.join(root, "worker");
const templateFile = path.join(workerDir, "wrangler.jsonc");
// Account-specific IDs and the domain go into a git-ignored copy so the template stays clean.
const configFile = path.join(workerDir, "wrangler.deploy.jsonc");
const wranglerBin = path.join(root, "node_modules", ".bin", "wrangler");
const args = process.argv.slice(2);
const domain = args.includes("--domain") ? args[args.indexOf("--domain") + 1] : "";

const withConfig = (a) => (["whoami", "login", "d1", "kv"].includes(a[0]) && !(a[0] === "d1" && a[1] === "migrations") ? a : [...a, "--config", configFile]);
const run = (a, opts = {}) => execFileSync(wranglerBin, withConfig(a), { cwd: workerDir, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], ...opts });
const step = (msg) => console.log(`\n▸ ${msg}`);

function readConfig() {
  if (!fs.existsSync(configFile)) fs.copyFileSync(templateFile, configFile);
  return fs.readFileSync(configFile, "utf8");
}
function writeConfig(text) {
  fs.writeFileSync(configFile, text);
}

async function main() {
  step("检查 Cloudflare 登录");
  let who = "";
  try {
    who = run(["whoami"]);
  } catch (e) {
    who = String(e.stdout || "");
  }
  if (/not authenticated/i.test(who)) {
    console.log("将打开浏览器登录 Cloudflare，授权后回到这里。");
    const r = spawnSync(wranglerBin, ["login"], { cwd: workerDir, stdio: "inherit" });
    if (r.status !== 0) throw new Error("登录没有完成");
  }
  console.log("已登录");

  let cfg = readConfig();

  step("数据库（D1）");
  if (cfg.includes('"database_id": "00000000-0000-0000-0000-000000000000"')) {
    let id = "";
    const list = JSON.parse(run(["d1", "list", "--json"]) || "[]");
    const found = list.find((d) => d.name === "contextcards");
    if (found) id = found.uuid;
    else {
      const out = run(["d1", "create", "contextcards"]);
      id = out.match(/"database_id":\s*"([0-9a-f-]{36})"/)?.[1] || out.match(/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})/)?.[1] || "";
    }
    if (!id) throw new Error("没拿到数据库 ID");
    cfg = cfg.replace('"database_id": "00000000-0000-0000-0000-000000000000"', `"database_id": "${id}"`);
    writeConfig(cfg);
    console.log(`数据库 contextcards：${found ? "已存在，直接使用" : "已创建"}`);
  } else console.log("已配置，跳过");

  step("授权存储（KV）");
  if (cfg.includes('"id": "00000000000000000000000000000000"')) {
    let id = "";
    const list = JSON.parse(run(["kv", "namespace", "list"]) || "[]");
    const found = list.find((n) => n.title === "contextcards-oauth");
    if (found) id = found.id;
    else {
      const out = run(["kv", "namespace", "create", "contextcards-oauth"]);
      id = out.match(/"id":\s*"([0-9a-f]{32})"/)?.[1] || out.match(/\b([0-9a-f]{32})\b/)?.[1] || "";
    }
    if (!id) throw new Error("没拿到 KV ID");
    cfg = cfg.replace('"id": "00000000000000000000000000000000"', `"id": "${id}"`);
    writeConfig(cfg);
    console.log(`KV contextcards-oauth：${found ? "已存在，直接使用" : "已创建"}`);
  } else console.log("已配置，跳过");

  if (domain) {
    step(`绑定自定义域名 ${domain}`);
    if (!cfg.includes(`"pattern": "${domain}"`)) {
      cfg = cfg.replace(/\n\s*"triggers"/, `\n  "routes": [{ "pattern": "${domain}", "custom_domain": true }],\n  "triggers"`);
      writeConfig(cfg);
    }
    console.log("已写入配置（域名需已托管在这个 Cloudflare 账号下）");
  }

  step("创建数据表");
  run(["d1", "migrations", "apply", "contextcards", "--remote"], { env: { ...process.env, CI: "1" } });
  console.log("完成");

  step("部署");
  const out = run(["deploy"]);
  const url = domain ? `https://${domain}` : out.match(/https:\/\/[a-z0-9.-]+\.workers\.dev/)?.[0] || "";
  console.log(`已部署${url ? `：${url}` : ""}`);

  step("管理口令");
  const secrets = (() => {
    try {
      return JSON.parse(run(["secret", "list", "--format", "json"]));
    } catch {
      return [];
    }
  })();
  let generated = "";
  if (secrets.some((s) => s.name === "ADMIN_PASSCODE") && !args.includes("--reset-passcode")) {
    console.log("已设置过，保持不变（要重设请加 --reset-passcode）");
  } else {
    let pass = (process.env.CONTEXTCARDS_PASSCODE || "").trim();
    if (!pass && process.stdin.isTTY) {
      const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
      pass = (await rl.question("输入管理口令（至少 12 位；直接回车则自动生成）：")).trim();
      rl.close();
    }
    if (!pass) pass = generated = crypto.randomBytes(15).toString("base64url");
    if (pass.length < 12) throw new Error("口令太短，至少 12 位");
    run(["secret", "put", "ADMIN_PASSCODE"], { input: pass });
    console.log(generated ? `已生成口令：${generated}\n请立刻存进密码管理器，之后不会再显示。` : "已设置");
  }

  console.log(`\n全部完成。${url ? `打开 ${url} 登录面板，` : "打开 Worker 网址登录面板，"}先在「设置」里填写模型和 API Key。`);
  if (!domain) console.log("国内网络访问 *.workers.dev 可能不稳定，建议之后用 --domain 绑定自己的域名重新运行一次。");
}

main().catch((e) => {
  console.error(`\n出错：${e.message}`);
  if (e.stderr) console.error(String(e.stderr).slice(-1500));
  process.exit(1);
});
