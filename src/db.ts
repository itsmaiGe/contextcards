import { CATEGORIES, type Category } from "./env.ts";
import { nowIso, parseTags } from "./util.ts";
import { redact } from "../cli/src/redact.mjs";

export interface Card {
  slug: string;
  category: Category;
  title: string;
  summary: string;
  tags: string[];
  body_md: string;
  version: number;
  created_at: string;
  updated_at: string;
}

export interface CardInput {
  slug: string;
  title: string;
  summary: string;
  tags: string[];
  body_md: string;
}

interface CardRow {
  slug: string;
  category: string;
  title: string;
  summary: string;
  tags_json: string;
  body_md: string;
  version: number;
  created_at: string;
  updated_at: string;
}

const SLUG_RE = /^(infra|projects|prefs)\/[a-z0-9][a-z0-9-]{0,62}$/;

export function normalizeSlug(raw: string): string | null {
  const s = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/_/g, "-")
    .replace(/[^a-z0-9/-]/g, "")
    .replace(/-+/g, "-")
    .replace(/\/-+/, "/")
    .replace(/-+$/, "");
  return SLUG_RE.test(s) ? s : null;
}

export function categoryOf(slug: string): Category {
  const c = slug.split("/")[0] as Category;
  return (CATEGORIES as readonly string[]).includes(c) ? c : "infra";
}

function toCard(r: CardRow): Card {
  return {
    slug: r.slug,
    category: r.category as Category,
    title: r.title,
    summary: r.summary,
    tags: parseTags(r.tags_json),
    body_md: r.body_md,
    version: r.version,
    created_at: r.created_at,
    updated_at: r.updated_at,
  };
}

export async function getCard(db: D1Database, slug: string): Promise<Card | null> {
  const r = await db.prepare("SELECT * FROM cards WHERE slug = ?").bind(slug).first<CardRow>();
  return r ? toCard(r) : null;
}

export async function getCards(db: D1Database, slugs: string[]): Promise<Card[]> {
  if (!slugs.length) return [];
  const qs = slugs.map(() => "?").join(",");
  const { results } = await db.prepare(`SELECT * FROM cards WHERE slug IN (${qs})`).bind(...slugs).all<CardRow>();
  const map = new Map(results.map((r) => [r.slug, toCard(r)]));
  return slugs.map((s) => map.get(s)).filter((c): c is Card => !!c);
}

export interface ListOptions {
  category?: string;
  query?: string;
}

export async function listCards(db: D1Database, opts: ListOptions = {}): Promise<Card[]> {
  const where: string[] = [];
  const binds: string[] = [];
  if (opts.category && (CATEGORIES as readonly string[]).includes(opts.category)) {
    where.push("category = ?");
    binds.push(opts.category);
  }
  const terms = (opts.query || "").trim().split(/\s+/).filter(Boolean).slice(0, 5);
  for (const t of terms) {
    where.push("(slug LIKE ? OR title LIKE ? OR summary LIKE ? OR tags_json LIKE ? OR body_md LIKE ?)");
    const like = `%${t.replace(/[%_]/g, "")}%`;
    binds.push(like, like, like, like, like);
  }
  const sql = `SELECT * FROM cards ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY category, slug`;
  const { results } = await db.prepare(sql).bind(...binds).all<CardRow>();
  return results.map(toCard);
}

export async function cardIndex(db: D1Database): Promise<{ slug: string; title: string; summary: string }[]> {
  const { results } = await db
    .prepare("SELECT slug, title, summary FROM cards ORDER BY slug")
    .all<{ slug: string; title: string; summary: string }>();
  return results;
}

function clean(input: CardInput): CardInput {
  return {
    slug: input.slug,
    title: redact(String(input.title || "").trim()).slice(0, 120) || input.slug,
    summary: redact(String(input.summary || "").trim()).slice(0, 300),
    tags: (input.tags || []).map((t) => redact(String(t)).trim().toLowerCase()).filter(Boolean).slice(0, 12),
    body_md: redact(String(input.body_md || "").trim()),
  };
}

/**
 * Create or replace a card and record a revision. If expectedVersion is given and the
 * card's current version differs, nothing is written and false is returned.
 */
export async function saveCard(
  db: D1Database,
  raw: CardInput,
  changeNote: string,
  source: string,
  expectedVersion?: number,
): Promise<{ ok: boolean; card?: Card }> {
  const input = clean(raw);
  const existing = await getCard(db, input.slug);
  if (expectedVersion !== undefined && (existing?.version ?? 0) !== expectedVersion) return { ok: false };
  const ts = nowIso();
  const version = (existing?.version ?? 0) + 1;
  const tagsJson = JSON.stringify(input.tags);
  const note = redact(changeNote || "").slice(0, 500);
  const stmts = [
    existing
      ? db
          .prepare(
            "UPDATE cards SET title=?, summary=?, tags_json=?, body_md=?, version=?, updated_at=? WHERE slug=? AND version=?",
          )
          .bind(input.title, input.summary, tagsJson, input.body_md, version, ts, input.slug, existing.version)
      : db
          .prepare(
            "INSERT INTO cards (slug, category, title, summary, tags_json, body_md, version, created_at, updated_at) VALUES (?,?,?,?,?,?,?,?,?)",
          )
          .bind(input.slug, categoryOf(input.slug), input.title, input.summary, tagsJson, input.body_md, version, ts, ts),
    db
      .prepare(
        "INSERT INTO card_revisions (slug, version, title, summary, tags_json, body_md, change_note, source, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
      )
      .bind(input.slug, version, input.title, input.summary, tagsJson, input.body_md, note, source, ts),
  ];
  try {
    const res = await db.batch(stmts);
    if (existing && (res[0].meta?.changes ?? 1) === 0) {
      // concurrent writer won; drop our revision row
      await db.prepare("DELETE FROM card_revisions WHERE slug=? AND version=? AND created_at=?").bind(input.slug, version, ts).run();
      return { ok: false };
    }
  } catch (e) {
    if (String(e).includes("UNIQUE")) return { ok: false };
    throw e;
  }
  return { ok: true, card: (await getCard(db, input.slug)) ?? undefined };
}

export async function deleteCard(db: D1Database, slug: string, note: string, source: string): Promise<boolean> {
  const existing = await getCard(db, slug);
  if (!existing) return false;
  const ts = nowIso();
  await db.batch([
    db
      .prepare(
        "INSERT INTO card_revisions (slug, version, title, summary, tags_json, body_md, change_note, source, created_at) VALUES (?,?,?,?,?,?,?,?,?)",
      )
      .bind(slug, existing.version + 1, existing.title, existing.summary, JSON.stringify(existing.tags), "", redact(note || "删除"), source, ts),
    db.prepare("DELETE FROM cards WHERE slug=?").bind(slug),
  ]);
  return true;
}

export interface Revision {
  id: number;
  slug: string;
  version: number;
  title: string;
  summary: string;
  body_md: string;
  change_note: string;
  source: string;
  created_at: string;
}

export async function listRevisions(db: D1Database, slug: string, limit = 50): Promise<Revision[]> {
  const { results } = await db
    .prepare(
      "SELECT id, slug, version, title, summary, body_md, change_note, source, created_at FROM card_revisions WHERE slug=? ORDER BY version DESC LIMIT ?",
    )
    .bind(slug, limit)
    .all<Revision>();
  return results;
}

export async function getRevision(db: D1Database, slug: string, version: number) {
  return db
    .prepare("SELECT * FROM card_revisions WHERE slug=? AND version=?")
    .bind(slug, version)
    .first<Revision & { tags_json: string }>();
}

export async function recentRevisions(db: D1Database, limit = 30): Promise<Revision[]> {
  const { results } = await db
    .prepare(
      "SELECT id, slug, version, title, summary, '' AS body_md, change_note, source, created_at FROM card_revisions ORDER BY created_at DESC, id DESC LIMIT ?",
    )
    .bind(limit)
    .all<Revision>();
  return results;
}

export function renderCardMarkdown(card: Card): string {
  const head = [
    `# ${card.title}`,
    ``,
    `- 档案编号：\`${card.slug}\``,
    card.summary ? `- 简介：${card.summary}` : "",
    card.tags.length ? `- 标签：${card.tags.join("、")}` : "",
    `- 最后更新：${card.updated_at.slice(0, 16).replace("T", " ")} UTC（第 ${card.version} 版）`,
  ].filter(Boolean);
  return `${head.join("\n")}\n\n${card.body_md}\n`;
}
