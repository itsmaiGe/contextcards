// MCP server over stdio (newline-delimited JSON-RPC). AI tools start it as `ctx mcp`.
import { observeCheck } from "./verify.mjs";
import readline from "node:readline";
import { CATEGORIES, renderCard } from "../shared/cards.mjs";
import { getCards, listCards, submitNote } from "./archive.mjs";

const SUPPORTED = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

export const INSTRUCTIONS = `这是用户的个人档案库（ContextCards），记录设备、网络、服务器、服务、项目和工作偏好的当前状态。
- 任务涉及这些对象时，先用 list_cards 查目录，再用 get_cards 读全文，不要让用户重复交代背景。
- 改动了它们的状态，或用户说明了新的长期偏好后，用 submit_update 提交最终结果：只写现状，不写过程；不写密码、token 等凭据，只写存放位置。`;

export const TOOL_DEFS = [
  {
    name: "list_cards",
    title: "列出档案",
    description: "列出用户的档案目录（设备、服务器、服务、项目、偏好）。每行包含档案编号 slug、标题和简介。可按关键词或分类过滤。读取全文请用 get_cards。",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "关键词，空格分隔，可选" },
        category: { type: "string", enum: ["infra", "projects", "prefs"], description: "infra=设备与服务器，projects=项目，prefs=偏好与习惯" },
      },
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "get_cards",
    title: "读取档案",
    description: '按档案编号读取 1～5 份档案的完整内容，例如 ["infra/home-router"]。',
    inputSchema: {
      type: "object",
      properties: { slugs: { type: "array", items: { type: "string" }, minItems: 1, maxItems: 5, description: "档案编号列表" } },
      required: ["slugs"],
    },
    annotations: { readOnlyHint: true, openWorldHint: false },
  },
  {
    name: "submit_update",
    title: "提交变更",
    description:
      "在你改动了用户的设备、服务器、服务、项目的状态，或用户说明了新的长期偏好之后调用。用几行文字写清最终结果与现状（是什么、在哪、怎么用、不能做什么），不写过程，不写任何密码、token、密钥。普通更新会直接生效，大幅改动需用户确认。",
    inputSchema: {
      type: "object",
      properties: {
        summary: { type: "string", minLength: 10, maxLength: 6000, description: "变更后的最终状态说明" },
        slug: { type: "string", description: "相关档案编号（如果知道），例如 infra/home-router" },
        cwd: { type: "string", description: "当前工作目录（如有）" },
        tool: { type: "string", description: "你所在的软件名称，例如 Claude Code、Codex" },
      },
      required: ["summary"],
    },
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
  },
];

// Calendar day on this computer, not in UTC (a card updated at 07:00 in Shanghai is still "today").
const localDay = (iso) => {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso).slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

const OFFLINE_NOTE = "\n\n（暂时连不上 GitHub，以上来自本机缓存，可能不是最新。）";

export async function callTool(cfg, name, args = {}) {
  if (name === "list_cards") {
    const { cards, offline } = await listCards(cfg, { query: args.query, category: args.category });
    if (!cards.length) return args.query || args.category ? "没有匹配的档案。可以去掉过滤条件再试。" : "档案库还是空的。";
    const lines = cards.map((c) => `- [${c.slug}] ${c.title}（${CATEGORIES[c.slug.split("/")[0]] || ""}${c.updated ? `，更新于 ${localDay(c.updated)}` : ""}）：${c.summary}`);
    return `共 ${cards.length} 份档案：\n${lines.join("\n")}${offline ? OFFLINE_NOTE : ""}`;
  }
  if (name === "get_cards") {
    const slugs = Array.isArray(args.slugs) ? args.slugs.slice(0, 5) : [];
    if (!slugs.length) throw new Error("slugs 不能为空");
    const { found, missing, offline } = await getCards(cfg, slugs);
    if (!offline) for (const card of found) observeCheck(cfg, "read", card.body);
    const parts = found.map((c) => renderCard(c));
    if (missing.length) parts.push(`未找到：${missing.join("、")}（可先用 list_cards 查看目录）`);
    return parts.join("\n\n---\n\n") + (offline ? OFFLINE_NOTE : "");
  }
  if (name === "submit_update") {
    const summary = String(args.summary || "").trim();
    if (summary.length < 10) throw new Error("summary 太短，请写清最终状态");
    if (summary.length > 6000) throw new Error("说明超过 6000 字，请精简后提交");
    const r = await submitNote(cfg, { content: summary, slug_hint: args.slug, cwd: args.cwd, harness: args.tool || "MCP" });
    observeCheck(cfg, "submit", summary);
    return r.queued ? "已收到。暂时连不上 GitHub，已存在本机，联网后运行 ctx sync 或再次提交时补交。" : `已提交（${r.path}），整理后请检查档案或修改提议。`;
  }
  throw new Error(`未知工具：${name}`);
}

export function handleMessage(cfg, msg, version) {
  const { id, method, params } = msg || {};
  const reply = (result) => ({ jsonrpc: "2.0", id, result });
  const fail = (code, message) => ({ jsonrpc: "2.0", id, error: { code, message } });
  if (method === "initialize") {
    const asked = params?.protocolVersion;
    return Promise.resolve(
      reply({
        protocolVersion: SUPPORTED.includes(asked) ? asked : SUPPORTED[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: "contextcards", title: "ContextCards", version },
        instructions: INSTRUCTIONS,
      }),
    );
  }
  if (method === "ping") return Promise.resolve(reply({}));
  if (method === "tools/list") return Promise.resolve(reply({ tools: TOOL_DEFS }));
  if (method === "tools/call") {
    if (!cfg?.repo || !cfg?.token) return Promise.resolve(reply({ content: [{ type: "text", text: "这台电脑还没有完成 ContextCards 设置，请在终端运行 ctx setup。" }], isError: true }));
    return callTool(cfg, params?.name, params?.arguments || {}).then(
      (text) => reply({ content: [{ type: "text", text }] }),
      (e) => reply({ content: [{ type: "text", text: `出错：${e.message || e}` }], isError: true }),
    );
  }
  if (id === undefined || id === null) return Promise.resolve(null); // notification
  return Promise.resolve(fail(-32601, `Method not found: ${method}`));
}

export function serveMcp(loadCfg, version) {
  const rl = readline.createInterface({ input: process.stdin });
  const send = (obj) => obj && process.stdout.write(JSON.stringify(obj) + "\n");
  rl.on("line", (line) => {
    if (!line.trim()) return;
    let msg;
    try {
      msg = JSON.parse(line);
    } catch {
      return send({ jsonrpc: "2.0", id: null, error: { code: -32700, message: "Parse error" } });
    }
    const batch = Array.isArray(msg) ? msg : [msg];
    for (const m of batch) handleMessage(loadCfg(), m, version).then(send, (e) => send({ jsonrpc: "2.0", id: m?.id ?? null, error: { code: -32603, message: String(e?.message || e) } }));
  });
  rl.on("close", () => process.exit(0));
}
