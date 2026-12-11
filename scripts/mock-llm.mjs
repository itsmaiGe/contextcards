// Deterministic stand-in for an OpenAI-compatible model, used by the end-to-end test.
import { fileURLToPath } from "node:url";
import http from "node:http";

const port = Number(process.env.MOCK_LLM_PORT || 8799);
export const calls = [];

function reply(obj) {
  return { id: "mock", object: "chat.completion", choices: [{ index: 0, message: { role: "assistant", content: JSON.stringify(obj) }, finish_reason: "stop" }] };
}

function route(system, user) {
  if (system.includes('Reply with JSON only: {"ok": true}')) return { ok: true };
  if (system.includes("decide which cards must change")) {
    const input = user.split("INPUT:")[1] || "";
    if (/闲聊|天气/.test(input)) return { targets: [] };
    if (/路由器|router/i.test(input)) {
      const exists = /infra\/home-router/.test(user.split("INPUT:")[0]);
      return { targets: [{ action: exists ? "update" : "create", slug: "infra/home-router", title: "家庭路由器", why: "路由器配置变化" }] };
    }
    if (input.includes("projects/contextcards-demo")) return { targets: [{ action: "create", slug: "projects/contextcards-demo", title: "演示项目" }] };
    if (/博客|blog/i.test(input)) return { targets: [{ action: "create", slug: "projects/blog", title: "个人博客", why: "导入资料" }] };
    return { targets: [] };
  }
  if (system.includes("You edit ONE context card")) {
    const input = (user.split("INPUT:")[1] || "").split("---")[1]?.trim() || "";
    const current = user.match(/body_md:\n([\s\S]*?)\n\nINPUT:/)?.[1] || "## 现状";
    const fact = input.split("\n").filter((l) => l.trim() && !l.startsWith("会话来源") && !l.startsWith("文档：")).map((l) => `- ${l.replace(/^用户：|^AI：/, "")}`).slice(0, 3).join("\n");
    return { no_change: false, title: user.includes("个人博客") ? "个人博客" : "家庭路由器", summary: "测试档案", tags: ["test"], body_md: `${current}\n${fact}`, change_note: "合并新信息" };
  }
  return { error: "unknown prompt" };
}

const server = http.createServer((req, res) => {
  let body = "";
  req.on("data", (c) => (body += c));
  req.on("end", () => {
    if (req.headers.authorization !== "Bearer test-key") {
      res.writeHead(401, { "content-type": "application/json" });
      return res.end(JSON.stringify({ error: { message: "bad key" } }));
    }
    const data = JSON.parse(body || "{}");
    const system = data.messages?.[0]?.content || "";
    const user = data.messages?.[1]?.content || "";
    calls.push({ system: system.slice(0, 60), user });
    res.writeHead(200, { "content-type": "application/json" });
    res.end(JSON.stringify(reply(route(system, user))));
  });
});

export function start() {
  return new Promise((r) => server.listen(port, "127.0.0.1", () => r(server)));
}

if (fileURLToPath(import.meta.url) === process.argv[1]) start().then(() => console.log(`mock LLM on ${port}`));
