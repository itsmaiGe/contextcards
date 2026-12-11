// Command-line alternative to the Deploy to Cloudflare button.
// Usage: npm run setup -- [--domain ctx.example.com] [--name contextcards] [--reset-passcode]
// Optional: CONTEXTCARDS_PASSCODE=... sets the panel passcode without prompting.
import { execFileSync, spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { deploy, root } from "./deploy.mjs";

const templateFile = path.join(root, "wrangler.jsonc");
// This machine's deployment settings (worker name, domain) live in a git-ignored copy.
const configFile = path.join(root, "wrangler.deploy.jsonc");
const wranglerBin = path.join(root, "node_modules", ".bin", "wrangler");
const args = process.argv.slice(2);
const opt = (k) => (args.includes(`--${k}`) ? args[args.indexOf(`--${k}`) + 1] : "");
const domain = opt("domain").replace(/^https?:\/\//, "").replace(/\/.*$/, "");
const name = opt("name");

const run = (a, opts = {}) => execFileSync(wranglerBin, a, { cwd: root, encoding: "utf8", stdio: ["pipe", "pipe", "pipe"], env: { ...process.env, CI: "1", WRANGLER_HIDE_BANNER: "true" }, ...opts });
const step = (msg) => console.log(`\n▸ ${msg}`);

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
    const r = spawnSync(wranglerBin, ["login"], { cwd: root, stdio: "inherit" });
    if (r.status !== 0) throw new Error("登录没有完成");
  }
  console.log("已登录");

  step("部署配置");
  if (!fs.existsSync(configFile)) fs.copyFileSync(templateFile, configFile);
  let cfg = fs.readFileSync(configFile, "utf8");
  if (name) {
    cfg = cfg.replace(/"name":\s*"[^"]*"/, `"name": "${name}"`).replace(/"database_name":\s*"[^"]*"/, `"database_name": "${name}"`);
  }
  if (domain && !cfg.includes(`"pattern": "${domain}"`)) {
    cfg = cfg.replace(/\n\s*"routes":[^\n]*/, "").replace(/\n\s*"triggers"/, `\n  "routes": [{ "pattern": "${domain}", "custom_domain": true }],\n  "triggers"`);
  }
  fs.writeFileSync(configFile, cfg);
  console.log(`使用 ${path.basename(configFile)}${domain ? `（域名 ${domain}，需已托管在这个 Cloudflare 账号下）` : ""}`);

  step("部署（第一次会自动创建数据库和 KV）");
  const { url: devUrl } = deploy({ quiet: true });
  const url = domain ? `https://${domain}` : devUrl;
  console.log(`已部署${url ? `：${url}` : ""}`);

  step("管理口令");
  const secrets = (() => {
    try {
      return JSON.parse(run(["secret", "list", "--format", "json", "--config", configFile]));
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
    run(["secret", "put", "ADMIN_PASSCODE", "--config", configFile], { input: pass });
    console.log(generated ? `已生成口令：${generated}\n请立刻存进密码管理器，之后不会再显示。` : "已设置");
  }

  console.log(`\n全部完成。${url ? `打开 ${url} 登录面板，` : "打开 Worker 网址登录面板，"}先在「设置」里填写模型和 API Key。`);
  if (!domain) console.log("在中国大陆直连 *.workers.dev 可能不稳定：打开代理，或之后用 --domain 绑定自己的域名再运行一次。");
}

main().catch((e) => {
  console.error(`\n出错：${e.message}`);
  if (e.output) console.error(String(e.output).slice(-1500));
  if (e.stderr) console.error(String(e.stderr).slice(-1500));
  process.exit(1);
});
