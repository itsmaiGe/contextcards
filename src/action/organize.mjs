// The organizer: runs inside the archive repository's GitHub Actions workflow.
//   notes (submitted by AI tools)      → merged into cards and committed to main
//   sessions (collected conversation)  → merged into cards on a branch, opened as a pull request
import fs from "node:fs";
import path from "node:path";
import { INBOX_DIR, normalizeSlug, boundModel, modelReady } from "../shared/cards.mjs";
import { chatJson, checkTest, friendlyLlmError, LlmError } from "../shared/llm.mjs";
import { mergeSystem, mergeUser, ROUTER_SYSTEM, routerUser, TEST_SYSTEM, TEST_USER } from "../shared/prompts.mjs";
import { redact, redactDeep } from "../shared/redact.mjs";
import { renderSection, updateReadme } from "./readme.mjs";
import * as R from "./repo.mjs";

export const VERSION = "1.0.1";
const MAX_ATTEMPTS = 5;
const MAX_ITEMS = 20;
const BUDGET_MS = 9 * 60_000;
const BRANCH_PREFIX = "contextcards/";

const KIND_LABEL = { create: "新建", update: "修改", delete: "删除" };

export const pickModel = boundModel;

const invalid = (what) => { throw new LlmError("模型返回无效：" + what, true); };

function parseTargets(raw) {
  if (!Array.isArray(raw?.targets) || raw.targets.length > 5) invalid("需要 0–5 个 targets");
  const seen = new Set();
  return raw.targets.map((t) => {
    const slug = normalizeSlug(t?.slug);
    if (!slug || slug !== t.slug || seen.has(slug) || !["update", "create", "delete"].includes(t.action)) invalid("目标或操作不正确");
    seen.add(slug);
    return { action: t.action, slug, title: redact(String(t.title || "")).slice(0, 120), why: redact(String(t.why || "")).slice(0, 300) };
  });
}

// Small edits can be applied directly. Loss of facts, broad rewrites and
// edits outside the requested subject need a human diff, not a second guess.
export function reviewReason(card, next, item, count) {
  if (count > 1 || (item.slug_hint && item.slug_hint !== next.slug)) return "涉及多个档案或与指定目标不符";
  if (!card) return "";
  const old = card.body.trim();
  if (next.body.length < old.length * 0.75) return "正文缩短超过四分之一";
  const facts = old.match(/[\x60][^\x60\n]+[\x60]|(?:https?:\/\/|\/)[^\s，。；、）]+|[a-z0-9-]+(?:\.[a-z0-9-]+)+|\b\d{2,5}\b|^.*(?:禁止|不得|必须|不要|MUST|NEVER|注意事项).*$/gim) || [];
  if (facts.some((fact) => !next.body.includes(fact))) return "原有地址、命令、数字或重要提示被改动";
  const lines = old.split("\n").map((l) => l.trim()).filter((l) => l && !l.startsWith("#"));
  const removed = lines.filter((l) => !next.body.includes(l));
  if (removed.length > lines.length / 2 && (lines.length > 1 || old.length > 40)) return "正文大幅改写";
  return "";
}

async function merge(ctx, card, target, item) {
  const { model, config, llm } = ctx;
  const maxTokens = Math.min(20000, Math.ceil(config.card_max_chars * 1.5) + 4000);
  const raw = await llm(model, mergeSystem(config.language, config.card_max_chars), mergeUser(card, target.slug, target.title, item), { maxTokens });
  if (raw?.no_change === true && !raw.body_md && card) return null;
  if (raw?.no_change !== undefined && raw.no_change !== false) invalid("变更标志与正文不一致");
  const body = typeof raw?.body_md === "string" ? raw.body_md.trim() : "";
  if (!body) invalid("缺少正文或明确的无变化标记");
  if (body.length > config.card_max_chars) invalid("正文超出字数上限，未截断原文");
  if (card && body === card.body.trim()) return null;
  return {
    card: {
      slug: target.slug,
      title: redact(String(raw.title || card?.title || target.title || target.slug).trim()).slice(0, 120),
      summary: redact(String(raw.summary || card?.summary || "").trim()).slice(0, 200),
      tags: (Array.isArray(raw.tags) ? raw.tags.map(String) : card?.tags || []).map((t) => redact(t)).slice(0, 10),
      body: redact(body),
      updated: ctx.now().toISOString(),
    },
    note: redact(String(raw.change_note || target.why || "更新").trim()).slice(0, 300),
  };
}

/** Work out the card changes for one inbox item. Does not write anything. */
async function plan(ctx, item) {
  const index = R.listCards(ctx.dir);
  const input = redactDeep(item);
  const routed = await ctx.llm(ctx.model, ROUTER_SYSTEM, routerUser(redactDeep(index), input), { maxTokens: 4000 });
  const changes = [];
  const targets = parseTargets(routed);
  for (const t of targets) {
    const card = R.readCard(ctx.dir, t.slug);
    if (t.action === "create" ? !!card : !card) invalid("目标档案与操作不匹配");
    if (t.action === "delete") {
      if (card) changes.push({ action: "delete", slug: t.slug, title: card.title, note: t.why || "删除档案" });
      continue;
    }
    const m = await merge(ctx, redactDeep(card), t, input);
    if (m) changes.push({ review: reviewReason(card, m.card, input, targets.length), action: card ? "update" : "create", slug: t.slug, title: m.card.title, card: m.card, note: m.note });
  }
  return changes;
}

const describe = (changes) => changes.map((c) => `${KIND_LABEL[c.action]} ${c.slug}`).join("；");

function prBody(item, changes) {
  const source = item.kind === "session" ? "手动补录" : "主动提交";
  return [
    source + "：请在 Files changed 核对改动。合并后生效，关闭则不应用。",
    "",
    ...changes.map((c) => "- " + KIND_LABEL[c.action] + " " + c.slug + (c.review ? "：" + c.review : "")),
  ].join("\n");
}

function readItem(dir, rel) {
  const it = R.readJson(dir, rel, null);
  if (!it || typeof it.content !== "string") return null;
  return { ...redactDeep(it), _path: rel };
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
      checkTest(await ctx.llm(ctx.model, TEST_SYSTEM, TEST_USER, { maxTokens: 300, timeoutMs: 60_000 }));
      status.model = { revision: ctx.model.revision, base_url: ctx.model.base_url, ok: true, at: ctx.now().toISOString(), name: ctx.model.name, error: "" };
      log(`模型测试通过：${ctx.model.name}`);
    } catch (e) {
      const msg = e instanceof LlmError ? friendlyLlmError(e) : "模型测试失败，请检查接口与网络";
      status.model = { revision: ctx.model.revision, base_url: ctx.model.base_url, ok: false, at: ctx.now().toISOString(), name: ctx.model.name, error: msg };
      failRun = `模型测试没有通过：${msg}`;
    }
  }

  if (ctx.task !== "test") {
    if (ctx.model.revision && !modelReady(status, ctx.model) && R.listInbox(dir).length) {
      throw new Error("当前模型尚未在 GitHub 通过测试，收件箱已保留。请运行 ctx model。");
    }
    const started = Date.now();
    const now = ctx.now();
    const inbox = R.listInbox(dir).map((rel) => readItem(dir, rel));
    const malformed = inbox.filter((it) => !it || (it.retry_after && !Number.isFinite(Date.parse(it.retry_after)))).length;
    const items = inbox
      .filter((it) => it && (!it.retry_after || new Date(it.retry_after) <= now))
      // notes first, so pull requests are based on cards that already include them
      .sort((a, b) => (a.kind === b.kind ? a._path.localeCompare(b._path) : a.kind === "note" ? -1 : 1))
      .slice(0, MAX_ITEMS);

    const results = [];
    const proposals = [];
    const done = [];
    let stop = malformed ? "收件箱有 " + malformed + " 条格式错误的记录，原文件已保留，请检查。" : null;
    for (const item of items) {
      if (Date.now() - started > BUDGET_MS) break;
      try {
        if (!["session", "note"].includes(item.kind) || !item.content.trim()) throw new LlmError("收件内容或类型不完整", true);
        const changes = await plan(ctx, item);
        const auto = item.kind === "note" && !item.require_review &&
          !changes.some((c) => c.action === "delete" || c.review);
        const now2 = auto ? changes : [];
        const later = auto ? [] : changes;
        for (const c of now2) R.writeCard(dir, c.card);
        if (now2.length) results.push(describe(now2));
        if (later.length) proposals.push({ item, changes: later });
        else done.push(item);
        if (!changes.length) log(`${item._path}：无需改动`);
      } catch (e) {
        const err = e instanceof LlmError ? e : new LlmError("整理发生异常，已保留原始记录", true);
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
        const prior = await ctx.api("GET", "/repos/" + ctx.repo + "/pulls?state=all&head=" + encodeURIComponent(ctx.repo.split("/")[0] + ":" + branch));
        if (!prior?.some((pr) => pr.head?.ref === branch)) {
          const head = R.git(dir, ["rev-parse", "HEAD"]);
          const commit = R.commitOnTop(dir, head, p.changes, title);
          R.git(dir, ["push", "-q", "-f", "origin", commit + ":refs/heads/" + branch]);
          await ctx.api("POST", "/repos/" + ctx.repo + "/pulls", { title, head: branch, base: "main", body: prBody(p.item, p.changes) });
        }
        R.removeFile(dir, p.item._path);
        opened++;
        results.push(`已提交修改提议：${describe(p.changes)}`);
      } catch (e) {
        prError = /not permitted to create or approve pull requests/i.test(String(e.message))
          ? "仓库设置不允许 GitHub Actions 创建 Pull Request"
          : "暂时无法确认修改提议是否已创建，已保留收件。";
        // A timeout may mean GitHub accepted the PR. Never delete that branch on an ambiguous error.
        log(prError);
        break;
      }
    }
    status.pr_error = prError;

    const remaining = R.listInbox(dir).map((rel) => readItem(dir, rel));
    const waiting = remaining.filter((i) => i?.retry_after && new Date(i.retry_after) > now);
    status.queue = {
      waiting: waiting.length,
      pending: remaining.length - waiting.length,
      failed: R.listFailed(dir).length,
      earliest: waiting.map((i) => i.retry_after).sort()[0] || null,
    };
    if (items.length || stop) {
      const count = done.length + opened;
      const summary = ["完成 " + count + " 条", ...results, "待重试 " + waiting.length + " 条",
        "待处理 " + status.queue.pending + " 条", "失败 " + status.queue.failed + " 条"];
      status.last_run = { at: ctx.now().toISOString(), processed: count, summary: summary.join("；").slice(0, 500), error: stop || prError || "" };
    }
    if (prError) failRun = prError;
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
