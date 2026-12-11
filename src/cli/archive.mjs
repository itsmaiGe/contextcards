// Reading and writing the archive repository, with a local cache for reads and an
// outbox for writes, so AI tools keep working when GitHub is briefly unreachable.
import fs from "node:fs";
import path from "node:path";
import { INDEX_PATH, cardPath, filterIndex, inboxName, normalizeSlug, parseCard } from "../shared/cards.mjs";
import { redact } from "../shared/redact.mjs";
import { assertPrivate, gh, getFile, putFile } from "./github.mjs";
import { cacheDir, outboxDir, scopeDir } from "./paths.mjs";
import { writePrivate } from "./config.mjs";

const cacheFile = (cfg, rel) => path.join(cacheDir(cfg), ...rel.split("/"));

function readCache(cfg, rel) {
  try {
    return fs.readFileSync(cacheFile(cfg, rel), "utf8");
  } catch {
    return null;
  }
}

function writeCache(cfg, rel, text) {
  try {
    writePrivate(cacheFile(cfg, rel), text);
  } catch {}
}

async function fetchText(cfg, rel) {
  try {
    await assertPrivate(cfg);
    const f = await getFile(cfg.token, cfg.repo, rel);
    if (f) writeCache(cfg, rel, f.text);
    else fs.rmSync(cacheFile(cfg, rel), { force: true });
    return { text: f ? f.text : null, offline: false };
  } catch (e) {
    if (!e.network) throw e;
    return { text: readCache(cfg, rel), offline: true, error: e };
  }
}

export async function listCards(cfg, filter = {}) {
  const r = await fetchText(cfg, INDEX_PATH);
  let cards = [];
  try {
    cards = JSON.parse(r.text || "{}").cards || [];
  } catch {}
  if (r.offline && r.text == null) throw r.error;
  return { cards: filterIndex(cards, filter), offline: r.offline };
}

export async function getCards(cfg, slugs) {
  const found = [];
  const missing = [];
  let offline = false;
  for (const raw of slugs) {
    const slug = normalizeSlug(raw);
    if (!slug) throw new Error("档案编号无效");
    const r = await fetchText(cfg, cardPath(slug));
    offline ||= r.offline;
    if (r.text == null) missing.push(slug);
    else found.push(parseCard(r.text, slug));
  }
  return { found, missing, offline };
}

function inboxItem(cfg, item) {
  return {
    kind: item.kind,
    require_review: item.kind === "session",
    content: redact(String(item.content || "")),
    harness: redact(String(item.harness || "")).slice(0, 40),
    slug_hint: normalizeSlug(item.slug_hint || "") || "",
    device: redact(cfg.device || ""),
    created_at: new Date().toISOString(),
  };
}

export function queued(dir) {
  try {
    return fs.readdirSync(dir).filter((n) => n.endsWith(".json")).sort();
  } catch (e) {
    if (e.code === "ENOENT") return [];
    throw e;
  }
}

// Use the original filename on retry. A lost response can mean the commit
// already landed, even if the organizer has since consumed the inbox file.
async function deliver(cfg, name, text, retry) {
  const rel = "inbox/" + name;
  await assertPrivate(cfg);
  if (retry) {
    const history = await gh(cfg.token, "GET", "/repos/" + cfg.repo + "/commits?sha=main&per_page=1&path=" + encodeURIComponent(rel));
    if (!Array.isArray(history)) throw new Error("无法确认提交历史，待发内容已保留");
    if (history.length) return;
  }
  await putFile(cfg.token, cfg.repo, rel, text, "收件：提交变更说明");
}

export async function flushOutbox(cfg) {
  const dir = outboxDir(cfg);
  let sent = 0;
  for (const name of queued(dir)) {
    const file = path.join(dir, name);
    const text = fs.readFileSync(file, "utf8");
    await deliver(cfg, name, text, true);
    fs.rmSync(file, { force: true });
    sent++;
  }
  return sent;
}

async function send(cfg, item) {
  scopeDir(cfg);
  const rel = inboxName(cfg.device);
  const text = JSON.stringify(inboxItem(cfg, item), null, 2) + "\n";
  const name = path.basename(rel);
  try {
    await flushOutbox(cfg);
    await deliver(cfg, name, text, false);
    return { path: rel, queued: false };
  } catch (e) {
    if (!e.network) throw e;
    writePrivate(path.join(outboxDir(cfg), name), text);
    return { path: rel, queued: true };
  }
}

export function submitNote(cfg, item) {
  return send(cfg, { ...item, kind: "note" });
}

// The only session write accepts a hand-written summary, never a log object.
export function submitReview(cfg, summary) {
  if (typeof summary !== "string" || !summary.trim() || summary.length > 3000) throw new Error("请填写 1–3000 字的补录说明");
  return send(cfg, { content: summary.trim(), harness: "ctx", kind: "session" });
}
