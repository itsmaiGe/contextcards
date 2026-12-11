import type { Env } from "./env.ts";
import {
  bearer,
  checkPasscode,
  clearSessionCookie,
  createDevice,
  deviceFromToken,
  hasSession,
  listDevices,
  passcodeConfigured,
  revokeDevice,
  sameOrigin,
  sessionCookie,
  type Device,
} from "./auth.ts";
import {
  deleteCard,
  getCard,
  getRevision,
  listCards,
  listRevisions,
  normalizeSlug,
  recentRevisions,
  renderCardMarkdown,
  saveCard,
} from "./db.ts";
import { chatJson } from "./llm.ts";
import { enqueue, processInbox, retryFailed } from "./processor.ts";
import { loadSettings, publicSettings, saveSettings } from "./settings.ts";
import { errorJson, json, nowIso, parseTags } from "./util.ts";

export const VERSION = "0.4.0";
const MAX_BODY = 1_000_000;

async function readJson(req: Request): Promise<any> {
  const len = Number(req.headers.get("content-length") || 0);
  if (len > MAX_BODY) throw new HttpError("内容太大", 413);
  const t = await req.text();
  if (t.length > MAX_BODY) throw new HttpError("内容太大", 413);
  if (!t) return {};
  try {
    return JSON.parse(t);
  } catch {
    throw new HttpError("请求内容不是有效的 JSON", 400);
  }
}

class HttpError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

function slugFrom(parts: string[]): string {
  const slug = normalizeSlug(`${parts[0] || ""}/${parts[1] || ""}`);
  if (!slug) throw new HttpError("档案编号格式不对，应为 infra|projects|prefs/英文小写短横线名称", 400);
  return slug;
}

export async function handleApi(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  try {
    return await route(req, env, ctx);
  } catch (e) {
    if (e instanceof HttpError) return errorJson(e.message, e.status);
    console.error("api error", e);
    return errorJson("服务器内部错误：" + String((e as Error)?.message || e).slice(0, 200), 500);
  }
}

async function route(req: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(req.url);
  const path = url.pathname.replace(/^\/api\/?/, "").replace(/\/+$/, "");
  const seg = path.split("/").filter(Boolean).map(decodeURIComponent);
  const m = req.method;

  if (m !== "GET" && m !== "HEAD" && !sameOrigin(req)) return errorJson("跨站请求被拒绝", 403);

  // ---------- public ----------
  if (path === "health") return json({ ok: true, version: VERSION, passcode_configured: passcodeConfigured(env) });
  if (path === "login" && m === "POST") {
    if (!passcodeConfigured(env)) return errorJson("服务器还没有设置管理口令（ADMIN_PASSCODE，至少 8 位）", 503);
    const body = await readJson(req);
    const r = await checkPasscode(env, req, String(body.passcode || ""));
    if (r === "locked") return errorJson("失败次数太多，请 10 分钟后再试", 429);
    if (r === "wrong") return errorJson("口令不对", 401);
    return json({ ok: true }, 200, { "set-cookie": await sessionCookie(env, req) });
  }
  if (path === "logout" && m === "POST") return json({ ok: true }, 200, { "set-cookie": clearSessionCookie() });

  // ---------- device token (collector / CLI) ----------
  const token = bearer(req);
  let device: Device | null = null;
  if (token) {
    device = await deviceFromToken(env, token);
    if (!device) return errorJson("设备令牌无效或已作废", 401);
  }
  const session = device ? false : await hasSession(env, req);
  if (!device && !session) return errorJson("请先登录", 401);

  if (path === "whoami") return json({ ok: true, version: VERSION, device: device ? { id: device.id, name: device.name } : null, owner: session });

  if (path === "ingest" && m === "POST") {
    const body = await readJson(req);
    const sessions = Array.isArray(body.sessions) ? body.sessions.slice(0, 20) : [];
    const ids: number[] = [];
    for (const s of sessions) {
      const content = String(s?.content || "").slice(0, 60_000);
      if (content.trim().length < 20) continue;
      ids.push(
        await enqueue(env, {
          kind: "session",
          content,
          device_id: device?.id ?? null,
          harness: String(s?.harness || ""),
          session_ref: String(s?.session_ref || ""),
          cwd: String(s?.cwd || ""),
        }),
      );
    }
    if (ids.length) ctx.waitUntil(processInbox(env, { maxItems: 2, budgetMs: 25_000 }).catch(() => undefined));
    return json({ ok: true, queued: ids });
  }

  if (path === "notes" && m === "POST") {
    const body = await readJson(req);
    const summary = String(body.summary || "").trim();
    if (summary.length < 5) return errorJson("说明太短");
    const id = await enqueue(env, {
      kind: "note",
      content: summary.slice(0, 6000),
      device_id: device?.id ?? null,
      harness: String(body.tool || device?.name || "manual"),
      cwd: String(body.cwd || ""),
      slug_hint: body.slug ? normalizeSlug(String(body.slug)) || "" : "",
    });
    ctx.waitUntil(processInbox(env, { maxItems: 1, budgetMs: 25_000 }).catch(() => undefined));
    return json({ ok: true, id });
  }

  // read-only card access for both devices and the owner
  if (seg[0] === "cards" && m === "GET" && seg.length === 1) {
    const cards = await listCards(env.DB, { query: url.searchParams.get("query") || "", category: url.searchParams.get("category") || "" });
    return json({ cards: cards.map(({ body_md, ...c }) => c) });
  }
  if (seg[0] === "cards" && m === "GET" && seg.length === 3) {
    const slug = slugFrom(seg.slice(1));
    const card = await getCard(env.DB, slug);
    if (!card) return errorJson("档案不存在", 404);
    if (url.searchParams.get("format") === "markdown") {
      return new Response(renderCardMarkdown(card), { headers: { "content-type": "text/markdown; charset=utf-8", "cache-control": "no-store" } });
    }
    return json({ card, revisions: session ? await listRevisions(env.DB, slug) : [] });
  }

  if (!session) return errorJson("这个操作需要在面板登录", 403);

  // ---------- owner panel ----------
  if (path === "overview") {
    const q = (sql: string) => env.DB.prepare(sql).first<{ n: number }>().then((r) => r?.n ?? 0);
    const [cards, proposals, pending, failed] = await Promise.all([
      q("SELECT COUNT(*) AS n FROM cards"),
      q("SELECT COUNT(*) AS n FROM proposals WHERE status='pending'"),
      q("SELECT COUNT(*) AS n FROM inbox WHERE status IN ('pending','processing')"),
      q("SELECT COUNT(*) AS n FROM inbox WHERE status='failed'"),
    ]);
    const s = await loadSettings(env);
    return json({ cards, proposals, pending, failed, llm_ready: !!s.llm_api_key, llm_broken: s.llm_api_key_broken, recent: await recentRevisions(env.DB, 30) });
  }

  if (path === "stats") {
    // Daily counts for the dashboard charts (last 210 days, UTC dates).
    const since = new Date(Date.now() - 210 * 86400_000).toISOString().slice(0, 10);
    const daily = async (table: "card_revisions" | "proposals" | "inbox") => {
      const { results } = await env.DB.prepare(`SELECT substr(created_at, 1, 10) AS d, COUNT(*) AS n FROM ${table} WHERE created_at >= ? GROUP BY d`)
        .bind(since)
        .all<{ d: string; n: number }>();
      return Object.fromEntries(results.map((r) => [r.d, r.n]));
    };
    const [revisions, proposals, inbox, cats, devices] = await Promise.all([
      daily("card_revisions"),
      daily("proposals"),
      daily("inbox"),
      env.DB.prepare("SELECT category, COUNT(*) AS n FROM cards GROUP BY category").all<{ category: string; n: number }>(),
      listDevices(env),
    ]);
    return json({
      daily: { revisions, proposals, inbox },
      categories: Object.fromEntries(cats.results.map((r) => [r.category, r.n])),
      devices: devices.map((d) => ({ name: d.name, last_seen_at: d.last_seen_at, revoked: !!d.revoked_at })),
    });
  }

  if (seg[0] === "cards" && seg.length === 3 && m === "PUT") {
    const slug = slugFrom(seg.slice(1));
    const body = await readJson(req);
    const r = await saveCard(
      env.DB,
      { slug, title: String(body.title || ""), summary: String(body.summary || ""), tags: Array.isArray(body.tags) ? body.tags : [], body_md: String(body.body_md || "") },
      String(body.change_note || "手动编辑"),
      "manual",
      Number(body.expected_version ?? 0),
    );
    if (!r.ok) return errorJson("档案已被其他地方修改，请刷新后再改", 409);
    return json({ ok: true, card: r.card });
  }
  if (seg[0] === "cards" && seg.length === 3 && m === "DELETE") {
    const slug = slugFrom(seg.slice(1));
    const ok = await deleteCard(env.DB, slug, "手动删除", "manual");
    return ok ? json({ ok: true }) : errorJson("档案不存在", 404);
  }
  if (seg[0] === "cards" && seg.length === 4 && seg[3] === "revert" && m === "POST") {
    const slug = slugFrom(seg.slice(1));
    const body = await readJson(req);
    const rev = await getRevision(env.DB, slug, Number(body.version));
    if (!rev || !rev.body_md) return errorJson("找不到这个版本", 404);
    const current = await getCard(env.DB, slug);
    const r = await saveCard(
      env.DB,
      { slug, title: rev.title, summary: rev.summary, tags: parseTags(rev.tags_json), body_md: rev.body_md },
      `回滚到第 ${rev.version} 版`,
      "revert",
      current?.version ?? 0,
    );
    return r.ok ? json({ ok: true, card: r.card }) : errorJson("回滚时档案正被修改，请重试", 409);
  }

  if (seg[0] === "proposals" && seg.length === 1 && m === "GET") {
    const status = url.searchParams.get("status") || "pending";
    const { results } = await env.DB.prepare("SELECT * FROM proposals WHERE status=? ORDER BY id DESC LIMIT 100").bind(status).all<any>();
    const withCurrent = await Promise.all(
      results.map(async (p) => {
        const cur = await getCard(env.DB, p.slug);
        return { ...p, tags: parseTags(p.tags_json), current: cur ? { version: cur.version, title: cur.title, summary: cur.summary, body_md: cur.body_md } : null };
      }),
    );
    return json({ proposals: withCurrent });
  }
  if (seg[0] === "proposals" && seg.length === 3 && m === "POST") {
    const id = Number(seg[1]);
    const p = await env.DB.prepare("SELECT * FROM proposals WHERE id=? AND status='pending'").bind(id).first<any>();
    if (!p) return errorJson("这条建议不存在或已处理", 404);
    const resolve = (status: string) => env.DB.prepare("UPDATE proposals SET status=?, resolved_at=? WHERE id=?").bind(status, nowIso(), id).run();
    if (seg[2] === "reject") {
      await resolve("rejected");
      return json({ ok: true });
    }
    if (seg[2] !== "accept") return errorJson("未知操作", 404);
    const body = await readJson(req);
    const current = await getCard(env.DB, p.slug);
    if ((current?.version ?? 0) !== p.base_version) {
      // The card changed after this proposal was generated: regenerate from the original input.
      await resolve("requeued");
      if (p.inbox_id) await env.DB.prepare("UPDATE inbox SET status='pending', attempts=0, lease_until=NULL, error='' WHERE id=?").bind(p.inbox_id).run();
      ctx.waitUntil(processInbox(env, { maxItems: 1, budgetMs: 25_000 }).catch(() => undefined));
      return json({ ok: true, requeued: true, message: "档案在这条建议生成后又被改过，已按最新版本重新生成，稍后刷新查看。" });
    }
    if (p.action === "delete") {
      await deleteCard(env.DB, p.slug, p.change_note || "删除", "proposal");
      await resolve("accepted");
      return json({ ok: true });
    }
    const r = await saveCard(
      env.DB,
      {
        slug: p.slug,
        title: String(body.title ?? p.title),
        summary: String(body.summary ?? p.summary),
        tags: Array.isArray(body.tags) ? body.tags : parseTags(p.tags_json),
        body_md: String(body.body_md ?? p.body_md),
      },
      p.change_note,
      p.source || "proposal",
      p.base_version,
    );
    if (!r.ok) return errorJson("档案正被修改，请刷新后重试", 409);
    await resolve("accepted");
    return json({ ok: true, card: r.card });
  }

  if (seg[0] === "inbox" && seg.length === 1 && m === "GET") {
    const { results } = await env.DB.prepare(
      "SELECT id, kind, harness, cwd, slug_hint, substr(content, 1, 400) AS preview, length(content) AS size, status, attempts, result, error, created_at, updated_at FROM inbox ORDER BY id DESC LIMIT 60",
    ).all();
    return json({ items: results });
  }
  if (seg[0] === "inbox" && seg[1] === "process" && m === "POST") {
    const r = await processInbox(env, { maxItems: 3, budgetMs: 25_000 });
    return json({ ok: true, ...r });
  }
  if (seg[0] === "inbox" && seg[1] === "retry-failed" && m === "POST") return json({ ok: true, count: await retryFailed(env) });
  if (seg[0] === "inbox" && seg.length === 3 && seg[2] === "retry" && m === "POST") return json({ ok: true, count: await retryFailed(env, Number(seg[1])) });

  if (path === "import" && m === "POST") {
    const body = await readJson(req);
    const files = Array.isArray(body.files) ? body.files.slice(0, 30) : [];
    const ids: number[] = [];
    for (const f of files) {
      const content = String(f?.content || "").trim();
      if (content.length < 20) continue;
      // Split very long documents into chunks so each fits comfortably in one model call.
      const chunks = splitDoc(content, 24_000);
      for (let i = 0; i < chunks.length; i++) {
        const name = String(f?.name || "粘贴内容");
        ids.push(await enqueue(env, { kind: "import", content: `文档：${name}${chunks.length > 1 ? `（第 ${i + 1}/${chunks.length} 部分）` : ""}\n\n${chunks[i]}`, harness: "import", session_ref: name }));
      }
    }
    if (ids.length) ctx.waitUntil(processInbox(env, { maxItems: 1, budgetMs: 25_000 }).catch(() => undefined));
    return json({ ok: true, queued: ids.length });
  }

  if (path === "settings" && m === "GET") return json({ settings: publicSettings(await loadSettings(env)) });
  if (path === "settings" && m === "PUT") {
    const body = await readJson(req);
    try {
      await saveSettings(env, body);
    } catch (e) {
      return errorJson(String((e as Error).message));
    }
    return json({ settings: publicSettings(await loadSettings(env)) });
  }
  if (path === "settings/test" && m === "POST") {
    const s = await loadSettings(env);
    try {
      const started = Date.now();
      const r = await chatJson(s, 'Reply with JSON only: {"ok": true}', "ping", { maxTokens: 2000, timeoutMs: 60_000 });
      return json({ ok: r?.ok === true, ms: Date.now() - started });
    } catch (e) {
      return json({ ok: false, error: String((e as Error).message) });
    }
  }

  if (seg[0] === "devices" && seg.length === 1 && m === "GET") return json({ devices: await listDevices(env) });
  if (seg[0] === "devices" && seg.length === 1 && m === "POST") {
    const body = await readJson(req);
    const { device, token } = await createDevice(env, String(body.name || ""));
    return json({ device, token });
  }
  if (seg[0] === "devices" && seg.length === 2 && m === "DELETE") {
    const r = await env.DB.prepare("DELETE FROM devices WHERE id=? AND revoked_at IS NOT NULL").bind(seg[1]).run();
    return r.meta.changes ? json({ ok: true }) : errorJson("只能移除已作废的设备", 400);
  }
  if (seg[0] === "devices" && seg.length === 3 && seg[2] === "revoke" && m === "POST") {
    return (await revokeDevice(env, seg[1])) ? json({ ok: true }) : errorJson("设备不存在或已作废", 404);
  }

  return errorJson("接口不存在", 404);
}

function splitDoc(text: string, max: number): string[] {
  if (text.length <= max) return [text];
  const out: string[] = [];
  let rest = text;
  while (rest.length > max) {
    let cut = rest.lastIndexOf("\n## ", max);
    if (cut < max * 0.4) cut = rest.lastIndexOf("\n\n", max);
    if (cut < max * 0.4) cut = max;
    out.push(rest.slice(0, cut));
    rest = rest.slice(cut);
  }
  if (rest.trim()) out.push(rest);
  return out;
}
