import { createMcpHandler, McpServer } from "@modelcontextprotocol/server";
import { z } from "zod";
import type { Env } from "./env.ts";
import { CATEGORY_LABELS, type Category } from "./env.ts";
import { getCards, listCards, normalizeSlug, renderCardMarkdown } from "./db.ts";
import { enqueue, processInbox } from "./processor.ts";
import { loadSettings } from "./settings.ts";

export interface McpIdentity {
  via: "device" | "oauth";
  deviceId?: string;
  deviceName?: string;
  clientId?: string;
}

const INSTRUCTIONS = `ContextCards 是主人的个人档案库，记录主人的设备、网络、服务器、服务、项目和工作偏好的当前状态。
- 任务涉及主人的设备、服务器、服务、项目或偏好时，先用 list_cards 找相关档案，再用 get_cards 读全文，基于档案工作，不要让主人重复交代背景。
- 你改动了上述对象的状态（安装、卸载、改配置、改端口、部署、迁移、停用等），或主人说明了新的长期偏好后，用 submit_update 提交一条说明：只写最终结果和现状（是什么、在哪、怎么用、不能做什么），不写过程，不写密码、token 等凭据（只写存放位置）。
- 档案由云端统一整理合并，提交后不需要等待结果。`;

function text(t: string) {
  return { content: [{ type: "text" as const, text: t }] };
}

export function buildServer(env: Env, who: McpIdentity, ctx: ExecutionContext): McpServer {
  const server = new McpServer({ name: "contextcards", version: "0.1.0" }, { instructions: INSTRUCTIONS });

  server.registerTool(
    "list_cards",
    {
      title: "列出档案",
      description:
        "列出主人的档案目录（设备、服务器、服务、项目、偏好）。每行包含档案编号 slug、标题和简介。可按关键词或分类过滤。读取全文请用 get_cards。",
      inputSchema: z.object({
        query: z.string().optional().describe("关键词，空格分隔，可选"),
        category: z.enum(["infra", "projects", "prefs"]).optional().describe("infra=设备与服务器，projects=项目，prefs=偏好与习惯"),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ query, category }) => {
      const cards = await listCards(env.DB, { query, category });
      if (!cards.length) return text(query || category ? "没有匹配的档案。可以去掉过滤条件再试。" : "档案库还是空的。");
      const lines = cards.map(
        (c) => `- [${c.slug}] ${c.title}（${CATEGORY_LABELS[c.category as Category] ?? c.category}，更新于 ${c.updated_at.slice(0, 10)}）：${c.summary}`,
      );
      return text(`共 ${cards.length} 份档案：\n${lines.join("\n")}`);
    },
  );

  server.registerTool(
    "get_cards",
    {
      title: "读取档案",
      description: "按档案编号读取 1～5 份档案的完整内容，例如 [\"infra/home-router\"]。",
      inputSchema: z.object({
        slugs: z.array(z.string()).min(1).max(5).describe("档案编号列表"),
      }),
      annotations: { readOnlyHint: true, openWorldHint: false },
    },
    async ({ slugs }) => {
      const wanted = slugs.map((s) => normalizeSlug(s) || s);
      const cards = await getCards(env.DB, wanted);
      const missing = wanted.filter((s) => !cards.some((c) => c.slug === s));
      const parts = cards.map(renderCardMarkdown);
      if (missing.length) parts.push(`未找到：${missing.join("、")}（可先用 list_cards 查看目录）`);
      return text(parts.join("\n\n---\n\n"));
    },
  );

  server.registerTool(
    "submit_update",
    {
      title: "提交变更",
      description:
        "在你改动了主人的设备、服务器、服务、项目的状态，或主人说明了新的长期偏好之后调用。用几行文字写清最终结果与现状（是什么、在哪、怎么用、不能做什么），不写过程，不写任何密码、token、密钥。云端会自动合并进对应档案。",
      inputSchema: z.object({
        summary: z.string().min(10).max(6000).describe("变更后的最终状态说明"),
        slug: z.string().optional().describe("相关档案编号（如果知道），例如 infra/home-router"),
        cwd: z.string().optional().describe("当前工作目录（如有）"),
        tool: z.string().optional().describe("你所在的软件名称，例如 Claude Code、Codex"),
      }),
      annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false },
    },
    async ({ summary, slug, cwd, tool }) => {
      const id = await enqueue(env, {
        kind: "note",
        content: summary,
        device_id: who.deviceId ?? null,
        harness: tool || who.deviceName || who.clientId || "",
        cwd: cwd || "",
        slug_hint: slug ? normalizeSlug(slug) || "" : "",
      });
      const ready = !!(await loadSettings(env)).llm_api_key;
      if (ready) ctx.waitUntil(processInbox(env, { maxItems: 1, budgetMs: 25_000 }).catch(() => undefined));
      return text(ready ? `已收到（编号 ${id}），云端会在几分钟内合并进档案。` : `已收到（编号 ${id}）。云端还没有配置整理用的模型，主人在面板「设置」里填好后会自动处理。`);
    },
  );

  return server;
}

export async function handleMcp(request: Request, env: Env, ctx: ExecutionContext, who: McpIdentity): Promise<Response> {
  const handler = createMcpHandler(() => buildServer(env, who, ctx), { responseMode: "json" });
  return handler.fetch(request);
}
