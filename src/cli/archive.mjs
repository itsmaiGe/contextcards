// Reading and writing the archive repository, with a local cache for reads and an
// outbox for writes, so AI tools keep working when GitHub is briefly unreachable.
import fs from "node:fs";
import path from "node:path";
import { INDEX_PATH, cardPath, filterIndex, inboxName, normalizeSlug, parseCard } from "../shared/cards.mjs";
import { redact } from "../shared/redact.mjs";
import { commitFiles, getFile, putFile } from "./github.mjs";
import { cacheDir, outboxDir } from "./paths.mjs";
import { writePrivate } from "./config.mjs";

const cacheFile = (rel) => path.join(cacheDir(), ...rel.split("/"));

function readCache(rel) {
  try {
    return fs.readFileSync(cacheFile(rel), "utf8");
  } catch {
    return null;
  }
}

function writeCache(rel, text) {
  try {
    writePrivate(cacheFile(rel), text);
  } catch {}
}

async function fetchText(cfg, rel) {
  try {
    const f = await getFile(cfg.token, cfg.repo, rel);
    if (f) writeCache(rel, f.text);
    else fs.rmSync(cacheFile(rel), { force: true });
    return { text: f ? f.text : null, offline: false };
  } catch (e) {
    if (!e.network) throw e;
    return { text: readCache(rel), offline: true, error: e };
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
    const slug = normalizeSlug(raw) || String(raw);
    const r = await fetchText(cfg, cardPath(slug));
    offline ||= r.offline;
    if (r.text == null) missing.push(slug);
    else found.push(parseCard(r.text, slug));
  }
  return { found, missing, offline };
}

function inboxItem(cfg, item) {
  return {
    kind: item.kind || "note",
    content: redact(String(item.content || "")),
    harness: String(item.harness || "").slice(0, 40),
    cwd: redact(String(item.cwd || "")).slice(0, 500),
    slug_hint: normalizeSlug(item.slug_hint || "") || "",
    session_ref: String(item.session_ref || "").slice(0, 200),
    device: cfg.device || "",
    created_at: new Date().toISOString(),
  };
}

/** Send anything queued while offline. Returns the number sent. */
export async function flushOutbox(cfg) {
  let names = [];
  try {
    names = fs.readdirSync(outboxDir()).filter((n) => n.endsWith(".json")).sort();
  } catch {
    return 0;
  }
  let sent = 0;
  for (const n of names) {
    const f = path.join(outboxDir(), n);
    const text = fs.readFileSync(f, "utf8");
    await putFile(cfg.token, cfg.repo, `inbox/${n}`, text, `收件：${JSON.parse(text).harness || "ctx"}`);
    fs.rmSync(f, { force: true });
    sent++;
  }
  return sent;
}

/** Submit one note. Returns { path, queued }. */
export async function submitNote(cfg, item) {
  const rel = inboxName(cfg.device);
  const text = JSON.stringify(inboxItem(cfg, { ...item, kind: "note" }), null, 2) + "\n";
  try {
    await flushOutbox(cfg).catch((e) => {
      if (!e.network) throw e;
    });
    await putFile(cfg.token, cfg.repo, rel, text, `收件：${item.harness || "ctx"} 提交的变更`);
    return { path: rel, queued: false };
  } catch (e) {
    if (!e.network) throw e;
    writePrivate(path.join(outboxDir(), path.basename(rel)), text);
    return { path: rel, queued: true };
  }
}

/** Upload several collected sessions in one commit. Throws when offline (the collector retries later). */
export async function submitSessions(cfg, sessions) {
  if (!sessions.length) return 0;
  const files = sessions.map((s) => ({ path: inboxName(cfg.device), text: JSON.stringify(inboxItem(cfg, { ...s, kind: "session" }), null, 2) + "\n" }));
  await commitFiles(cfg.token, cfg.repo, files, `收件：${sessions.length} 段会话记录（${cfg.device}）`);
  return files.length;
}
