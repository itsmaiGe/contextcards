// The organizer: runs inside the archive repository's GitHub Actions workflow.
//   notes (submitted by AI tools)      → merged into cards and committed to main
//   sessions (collected conversation)  → merged into cards on a branch, opened as a pull request
import fs from "node:fs";
import path from "node:path";
import { INBOX_DIR, normalizeSlug } from "../shared/cards.mjs";
import { chatJson, friendlyLlmError, GITHUB_MODELS, LlmError } from "../shared/llm.mjs";
import { mergeSystem, mergeUser, ROUTER_SYSTEM, routerUser, TEST_SYSTEM, TEST_USER } from "../shared/prompts.mjs";
import { redact } from "../shared/redact.mjs";
import { renderSection, updateReadme } from "./readme.mjs";
import * as R from "./repo.mjs";

export const VERSION = "1.0.0";
const MAX_ATTEMPTS = 5;
const MAX_ITEMS = 20;
const BUDGET_MS = 9 * 60_000;
const FREE_INPUT_CHARS = 6000;
const BRANCH_PREFIX = "contextcards/";

const KIND_LABEL = { create: "新建", update: "修改", delete: "删除" };

export function pickModel(config, apiKey, githubToken) {
  if (apiKey) return { base_url: config.model.base_url, name: config.model.name, api_key: apiKey, free: false };
  return { ...GITHUB_MODELS, api_key: githubToken, free: true };
}

function parseTargets(raw) {
  const list = Array.isArray(raw?.targets) ? raw.targets : [];
  const out = [];
  const seen = new Set();
  for (const t of list) {
    const action = String(t?.action || "").toLowerCase();
    if (!["update", "create", "delete"].includes(action)) continue;
    const slug = normalizeSlug(String(t?.slug || ""));
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    out.push({ action, slug, title: String(t?.title || "").slice(0, 120), why: String(t?.why || "").slice(0, 300) });
    if (out.length >= 5) break;
  }
  return out;
}

async function merge(ctx, card, target, item) {
  const { model, config, llm } = ctx;
  const maxTokens = model.free ? 4000 : Math.min(20000, Math.ceil(config.card_max_chars * 1.5) + 4000);
  const raw = await llm(model, mergeSystem(config.language, config.card_max_chars), mergeUser(card, target.slug, target.title, item), { maxTokens });
  if (raw?.no_change === true) return null;
  const body = typeof raw?.body_md === "string" ? raw.body_md.trim() : "";
  if (!body) return null;
  if (card && body === card.body.trim()) return null;
  const hardMax = Math.ceil(config.card_max_chars * 1.5);
  return {
    card: {
      slug: target.slug,
      title: redact(String(raw.title || card?.title || target.title || target.slug).trim()).slice(0, 120),
      summary: redact(String(raw.summary || card?.summary || "").trim()).slice(0, 200),
      tags: (Array.isArray(raw.tags) ? raw.tags.map(String) : card?.tags || []).map((t) => redact(t)).slice(0, 10),
      body: redact(body.length > hardMax ? body.slice(0, hardMax) : body),
      updated: ctx.now().toISOString(),
    },
    note: redact(String(raw.change_note || target.why || "更新").trim()).slice(0, 300),
  };
}

/** Work out the card changes for one inbox item. Does not write anything. */
async function plan(ctx, item) {
  const index = R.listCards(ctx.dir);
  const input = { ...item, content: ctx.model.free ? String(item.content).slice(0, FREE_INPUT_CHARS) : String(item.content) };
  const routed = await ctx.llm(ctx.model, ROUTER_SYSTEM, routerUser(index, input), { maxTokens: 4000 });
  const changes = [];
  for (const t of parseTargets(routed)) {
    const card = R.readCard(ctx.dir, t.slug);
    if (t.action === "delete") {
      if (card) changes.push({ action: "delete", slug: t.slug, title: card.title, note: t.why || "删除档案" });
      continue;
    }
    const m = await merge(ctx, card, t, input);
    if (m) changes.push({ action: card ? "update" : "create", slug: t.slug, title: m.card.title, card: m.card, note: m.note });
  }
  return changes;
}

const describe = (changes) => changes.map((c) => `${KIND_LABEL[c.action]} ${c.slug}`).join("；");

function prBody(item, changes) {
  const fence = "~~~~";
  const excerpt = String(item.content || "").slice(0, 4000).replaceAll(fence, "~~~");
  return [
    `从 **${item.harness || "AI 工具"}** 的会话记录里整理出下面的修改。合并后生效；不需要的话直接关闭。`,
    "",
    "| 档案 | 改动 | 说明 |",
    "| --- | --- | --- |",
    ...changes.map((c) => `| \`${c.slug}\` | ${KIND_LABEL[c.action]} | ${String(c.note).replace(/\|/g, "\\|")} |`),
    "",
    "<details>",
    "<summary>会话摘录（已去除密码等内容）</summary>",
    "",
    `${fence}text`,
    excerpt,
    fence,
    "",
    "</details>",
  ].join("\n");
}

function readItem(dir, rel) {
  const it = R.readJson(dir, rel, null);
  if (!it || typeof it.content !== "string") return null;
  return { ...it, kind: it.kind === "session" ? "session" : "note", _path: rel };
}

function writeBack(dir, item, patch) {
  const { _path, ...rest } = item;
  R.writeFile(dir, _path, JSON.stringify({ ...rest, ...patch }, null, 2) + "\n");
}

/**
 * Run one task. Dependencies are injected so tests can run it against a local git remote.
 * ctx: { dir, repo, task, event, payload, model, config, llm, api, now }
 */
export async function runAction(ctx) {
  ctx.llm ??= chatJson;
  ctx.now ??= () => new Date();
  const { dir } = ctx;
  const log = ctx.log || ((m) => console.log(m));
  const status = R.readStatus(dir);
  status.version = VERSION;
  let failRun = null;

  // A pending-change pull request was closed: remove its branch.
  if (ctx.event === "pull_request" && ctx.payload?.action === "closed") {
    const ref = ctx.payload.pull_request?.head?.ref || "";
    if (ref.startsWith(BRANCH_PREFIX)) {
      await ctx.api("DELETE", `/repos/${ctx.repo}/git/refs/heads/${ref}`).catch(() => undefined);
      log(`已删除分支 ${ref}`);
    }
  }

  if (ctx.task === "test") {
    try {
      await ctx.llm(ctx.model, TEST_SYSTEM, TEST_USER, { maxTokens: 300, timeoutMs: 60_000 });
      status.model = { ok: true, at: ctx.now().toISOString(), name: ctx.model.name, free: !!ctx.model.free, error: "" };
      log(`模型测试通过：${ctx.model.name}`);
    } catch (e) {
      const msg = friendlyLlmError(e);
      status.model = { ok: false, at: ctx.now().toISOString(), name: ctx.model.name, free: !!ctx.model.free, error: msg };
      failRun = `模型测试没有通过：${msg}`;
    }
  }

  if (ctx.task !== "test") {
    const started = Date.now();
    const now = ctx.now();
    const items = R.listInbox(dir)
      .map((rel) => readItem(dir, rel))
      .filter((it) => it && (!it.retry_after || new Date(it.retry_after) <= now))
      // notes first, so pull requests are based on cards that already include them
      .sort((a, b) => (a.kind === b.kind ? a._path.localeCompare(b._path) : a.kind === "note" ? -1 : 1))
      .slice(0, MAX_ITEMS);

    const results = [];
    const proposals = [];
    const done = [];
    let stop = null;
    for (const item of items) {
      if (Date.now() - started > BUDGET_MS) break;
      try {
        const changes = await plan(ctx, item);
        const auto = item.kind === "note" || ctx.config.auto_apply_sessions;
        const now2 = auto ? changes.filter((c) => c.action !== "delete") : [];
        const later = auto ? changes.filter((c) => c.action === "delete") : changes;
        for (const c of now2) R.writeCard(dir, c.card);
        if (now2.length) results.push(describe(now2));
        if (later.length) proposals.push({ item, changes: later });
        else done.push(item);
        if (!changes.length) log(`${item._path}：无需改动`);
      } catch (e) {
        const err = e instanceof LlmError ? e : new LlmError(String(e?.message || e), true);
        if (!err.retryable) {
          stop = friendlyLlmError(err);
          break;
        }
        const attempts = (item.attempts || 0) + 1;
        if (attempts >= MAX_ATTEMPTS) {
          const { _path, ...rest } = item;
          R.writeFile(dir, _path.replace(`${INBOX_DIR}/`, `${INBOX_DIR}/failed/`), JSON.stringify({ ...rest, attempts, last_error: err.message }, null, 2) + "\n");
          R.removeFile(dir, _path);
        } else {
          const retry = new Date(now.getTime() + Math.min(60, 2 ** attempts) * 60_000).toISOString();
          writeBack(dir, item, { attempts, last_error: err.message, retry_after: retry });
        }
        log(`${item._path}：${err.message}`);
      }
    }
    for (const it of done) R.removeFile(dir, it._path);

    // 1) Commit and push what applies directly.
    if (R.hasChanges(dir)) {
      R.commitAll(dir, `整理：${results.join("；") || "处理收件箱"}`);
      R.pushMain(dir);
    }

    // 2) Open a pull request for each pending change, on top of what was just pushed.
    let prError = "";
    let opened = 0;
    for (const p of proposals) {
      const branch = `${BRANCH_PREFIX}${p.item._path.replace(`${INBOX_DIR}/`, "").replace(/\.json$/, "")}`;
      const title = `待确认：${describe(p.changes)}`.slice(0, 120);
      try {
        const head = R.git(dir, ["rev-parse", "HEAD"]);
        const commit = R.commitOnTop(dir, head, p.changes, title);
        R.git(dir, ["push", "-q", "-f", "origin", `${commit}:refs/heads/${branch}`]);
        await ctx.api("POST", `/repos/${ctx.repo}/pulls`, { title, head: branch, base: "main", body: prBody(p.item, p.changes) });
        R.removeFile(dir, p.item._path);
        opened++;
        results.push(`${title}（等待确认）`);
      } catch (e) {
        prError = /not permitted to create or approve pull requests/i.test(String(e.message))
          ? "仓库设置不允许 GitHub Actions 创建 Pull Request"
          : String(e.message).slice(0, 200);
        await ctx.api("DELETE", `/repos/${ctx.repo}/git/refs/heads/${branch}`).catch(() => undefined);
        log(`创建修改提议失败：${e.message}`);
        break;
      }
    }
    status.pr_error = prError;

    const touched = items.length > 0 || stop;
    if (touched) {
      status.last_run = {
        at: ctx.now().toISOString(),
        processed: done.length + opened,
        summary: results.length ? results.join("；").slice(0, 300) : items.length ? `处理 ${items.length} 条，没有需要修改的档案` : "完成",
        error: stop || "",
      };
    }
    if (stop) failRun = `整理停止：${stop}`;
  }

  // 3) Index, README and status.
  const cards = R.listCards(dir);
  R.writeIndex(dir, R.buildIndex(cards));
  let pending = [];
  try {
    const prs = await ctx.api("GET", `/repos/${ctx.repo}/pulls?state=open&per_page=100`);
    pending = (prs || []).filter((p) => String(p.head?.ref || "").startsWith(BRANCH_PREFIX));
  } catch (e) {
    log(`读取 Pull Request 列表失败：${e.message}`);
  }
  R.writeStatus(dir, status);
  const section = renderSection({
    repo: ctx.repo,
    cards,
    devices: R.listDevices(dir),
    status,
    pending,
    failed: R.listFailed(dir),
    config: ctx.config,
  });
  let readme = null;
  try {
    readme = fs.readFileSync(path.join(dir, "README.md"), "utf8");
  } catch {}
  R.writeFile(dir, "README.md", updateReadme(readme, section));
  if (R.hasChanges(dir)) {
    R.commitAll(dir, ctx.task === "test" ? "更新状态：模型测试" : "更新索引和状态");
    R.pushMain(dir);
  }
  if (failRun) throw new Error(failRun);
  return { status, cards };
}
