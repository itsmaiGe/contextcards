import type { Env } from "./env.ts";
import { cardIndex, getCard, normalizeSlug, saveCard, type Card } from "./db.ts";
import { chatJson, LlmError } from "./llm.ts";
import { mergeSystem, mergeUser, ROUTER_SYSTEM, routerUser, type InboxItem } from "./prompts.ts";
import { loadSettings, type Settings } from "./settings.ts";
import { nowIso } from "./util.ts";
import { redact } from "../../cli/src/redact.mjs";

const LEASE_MS = 10 * 60_000;
const MAX_ATTEMPTS = 5;

interface Target {
  action: "update" | "create" | "delete";
  slug: string;
  title: string;
  why: string;
}

export async function enqueue(
  env: Env,
  item: { kind: InboxItem["kind"]; content: string; device_id?: string | null; harness?: string; session_ref?: string; cwd?: string; slug_hint?: string },
): Promise<number> {
  const ts = nowIso();
  const r = await env.DB.prepare(
    "INSERT INTO inbox (kind, device_id, harness, session_ref, cwd, slug_hint, content, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?) RETURNING id",
  )
    .bind(
      item.kind,
      item.device_id ?? null,
      (item.harness || "").slice(0, 40),
      (item.session_ref || "").slice(0, 200),
      redact(item.cwd || "").slice(0, 500),
      (item.slug_hint || "").slice(0, 80),
      redact(item.content),
      ts,
      ts,
    )
    .first<{ id: number }>();
  return r!.id;
}

async function claimNext(env: Env): Promise<InboxItem | null> {
  const now = nowIso();
  const lease = new Date(Date.now() + LEASE_MS).toISOString();
  return env.DB.prepare(
    `UPDATE inbox SET status='processing', lease_until=?, attempts=attempts+1, updated_at=?
     WHERE id = (
       SELECT id FROM inbox
       WHERE (status='pending' AND (lease_until IS NULL OR lease_until < ?))
          OR (status='processing' AND lease_until < ?)
       ORDER BY id LIMIT 1)
     RETURNING id, kind, harness, session_ref, cwd, slug_hint, content, created_at, attempts`,
  )
    .bind(lease, now, now, now)
    .first<InboxItem & { attempts: number }>();
}

async function finish(env: Env, id: number, status: "done" | "failed" | "pending", fields: { result?: string; error?: string; notBefore?: string | null; refund?: boolean }) {
  await env.DB.prepare(
    `UPDATE inbox SET status=?, result=?, error=?, lease_until=?, attempts=attempts - ?, updated_at=? WHERE id=?`,
  )
    .bind(status, fields.result ?? "", fields.error ?? "", fields.notBefore ?? null, fields.refund ? 1 : 0, nowIso(), id)
    .run();
}

function parseTargets(raw: any, item: InboxItem): Target[] {
  const list = Array.isArray(raw?.targets) ? raw.targets : [];
  const out: Target[] = [];
  const seen = new Set<string>();
  for (const t of list) {
    const action = String(t?.action || "").toLowerCase();
    if (!["update", "create", "delete"].includes(action)) continue;
    const slug = normalizeSlug(String(t?.slug || ""));
    if (!slug || seen.has(slug)) continue;
    seen.add(slug);
    out.push({ action: action as Target["action"], slug, title: String(t?.title || "").slice(0, 120), why: String(t?.why || "").slice(0, 300) });
    if (out.length >= 5) break;
  }
  return out;
}

function shouldAutoApply(s: Settings, kind: InboxItem["kind"]): boolean {
  if (kind === "note") return s.auto_apply_notes;
  if (kind === "session") return s.auto_apply_sessions;
  return false; // imports always go through confirmation
}

async function addProposal(
  env: Env,
  item: InboxItem,
  p: { action: string; slug: string; title?: string; summary?: string; tags?: string[]; body_md?: string; base_version: number; change_note: string },
) {
  await env.DB.prepare(
    "INSERT INTO proposals (inbox_id, action, slug, category, title, summary, tags_json, body_md, base_version, change_note, source, created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)",
  )
    .bind(
      item.id,
      p.action,
      p.slug,
      p.slug.split("/")[0],
      redact(p.title || ""),
      redact(p.summary || ""),
      JSON.stringify((p.tags || []).map((t) => redact(String(t)))),
      redact(p.body_md || ""),
      p.base_version,
      redact(p.change_note || ""),
      item.kind,
      nowIso(),
    )
    .run();
}

interface MergeResult {
  title: string;
  summary: string;
  tags: string[];
  body_md: string;
  change_note: string;
}

async function merge(s: Settings, card: Card | null, target: Target, item: InboxItem): Promise<MergeResult | null> {
  const raw = await chatJson(s, mergeSystem(s.card_language, s.card_max_chars), mergeUser(card, target.slug, target.title, item), {
    maxTokens: Math.min(16000, Math.ceil(s.card_max_chars * 1.5) + 1000),
  });
  if (raw?.no_change === true) return null;
  const body = typeof raw?.body_md === "string" ? raw.body_md.trim() : "";
  if (!body) return null;
  if (card && body === card.body_md.trim()) return null;
  const hardMax = Math.ceil(s.card_max_chars * 1.5);
  return {
    title: String(raw.title || card?.title || target.title || target.slug).trim(),
    summary: String(raw.summary || card?.summary || "").trim(),
    tags: Array.isArray(raw.tags) ? raw.tags.map(String) : card?.tags || [],
    body_md: body.length > hardMax ? body.slice(0, hardMax) : body,
    change_note: String(raw.change_note || target.why || "更新").trim(),
  };
}

/** Process one inbox item. Returns a human-readable result line. */
async function processItem(env: Env, s: Settings, item: InboxItem): Promise<string> {
  const index = await cardIndex(env.DB);
  const routed = await chatJson(s, ROUTER_SYSTEM, routerUser(index, item), { maxTokens: 1500 });
  const targets = parseTargets(routed, item);
  if (!targets.length) return "无需改动";
  const results: string[] = [];
  const auto = shouldAutoApply(s, item.kind);
  for (const t of targets) {
    const card = await getCard(env.DB, t.slug);
    if (t.action === "delete") {
      if (!card) continue;
      await addProposal(env, item, { action: "delete", slug: t.slug, title: card.title, base_version: card.version, change_note: t.why || "删除档案" });
      results.push(`删除建议 ${t.slug}`);
      continue;
    }
    let current = card;
    for (let round = 0; round < 2; round++) {
      const m = await merge(s, current, t, item);
      if (!m) {
        results.push(`${t.slug} 无变化`);
        break;
      }
      const input = { slug: t.slug, title: m.title, summary: m.summary, tags: m.tags, body_md: m.body_md };
      if (auto) {
        const saved = await saveCard(env.DB, input, m.change_note, item.kind, current?.version ?? 0);
        if (saved.ok) {
          results.push(`${current ? "已更新" : "已新建"} ${t.slug}`);
          break;
        }
        current = await getCard(env.DB, t.slug); // someone else changed it; merge again on top
        continue;
      }
      await addProposal(env, item, { action: current ? "update" : "create", ...input, base_version: current?.version ?? 0, change_note: m.change_note });
      results.push(`${current ? "修改建议" : "新建建议"} ${t.slug}`);
      break;
    }
  }
  return results.join("；") || "无需改动";
}

/**
 * Drain the inbox for up to `budgetMs`. Safe to run concurrently (items are leased).
 */
export async function processInbox(env: Env, opts: { maxItems?: number; budgetMs?: number } = {}): Promise<{ processed: number; stopped?: string }> {
  const started = Date.now();
  const maxItems = opts.maxItems ?? 5;
  const budget = opts.budgetMs ?? 60_000;
  let processed = 0;
  let settings: Settings | null = null;
  while (processed < maxItems && Date.now() - started < budget) {
    settings ??= await loadSettings(env);
    if (!settings.llm_api_key) return { processed, stopped: "no_api_key" };
    const item = await claimNext(env);
    if (!item) break;
    processed++;
    try {
      const result = await processItem(env, settings, item);
      await finish(env, item.id, "done", { result });
    } catch (e) {
      const err = e instanceof LlmError ? e : new LlmError(String((e as Error)?.message || e), true);
      const attempts = (item as any).attempts ?? 1;
      if (err.retryable && attempts < MAX_ATTEMPTS) {
        const backoff = Math.min(60, 2 ** attempts) * 60_000;
        await finish(env, item.id, "pending", { error: err.message, notBefore: new Date(Date.now() + backoff).toISOString() });
      } else {
        await finish(env, item.id, "failed", { error: err.message });
      }
      if (!err.retryable) return { processed, stopped: err.message };
    }
  }
  return { processed };
}

export async function retryFailed(env: Env, id?: number): Promise<number> {
  const r = id
    ? await env.DB.prepare("UPDATE inbox SET status='pending', attempts=0, lease_until=NULL, error='' WHERE id=? AND status IN ('failed','pending')").bind(id).run()
    : await env.DB.prepare("UPDATE inbox SET status='pending', attempts=0, lease_until=NULL, error='' WHERE status='failed'").run();
  return r.meta?.changes ?? 0;
}
