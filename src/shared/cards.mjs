// Card files: cards/<category>/<name>.md with a small front matter block.
// Values in the front matter are written as JSON (which is also valid YAML),
// so titles with colons or quotes survive a round trip.

export const CATEGORIES = { infra: "设备与服务器", projects: "项目", prefs: "偏好与习惯" };
export const CATEGORY_ORDER = ["infra", "projects", "prefs"];
const SLUG_RE = /^(infra|projects|prefs)\/[a-z0-9][a-z0-9-]{0,62}$/;

export const INDEX_PATH = ".contextcards/index.json";
export const STATUS_PATH = ".contextcards/status.json";
export const DEVICES_DIR = ".contextcards/devices";
export const CONFIG_PATH = "contextcards.json";
export const INBOX_DIR = "inbox";
export const WORKFLOW_FILE = "contextcards.yml";

export function normalizeSlug(raw) {
  const s = String(raw || "")
    .trim()
    .toLowerCase()
    .replace(/\.md$/, "")
    .replace(/^cards\//, "")
    .replace(/\s+/g, "-")
    .replace(/_/g, "-")
    .replace(/[^a-z0-9/-]/g, "")
    .replace(/-+/g, "-")
    .replace(/\/-+/, "/")
    .replace(/-+$/, "");
  return SLUG_RE.test(s) ? s : null;
}

export const cardPath = (slug) => `cards/${slug}.md`;

function parseValue(raw) {
  const v = raw.trim();
  if (!v) return "";
  if (/^["[{]/.test(v)) {
    try {
      return JSON.parse(v);
    } catch {}
  }
  if (/^'.*'$/.test(v)) return v.slice(1, -1).replace(/''/g, "'");
  return v;
}

/** Parse a card file. Missing front matter is fine (hand-written cards). */
export function parseCard(text, slug) {
  const src = String(text || "").replace(/^\uFEFF/, "").replace(/\r\n/g, "\n");
  const meta = {};
  let body = src;
  const m = src.match(/^---\n([\s\S]*?)\n---\n?/);
  if (m) {
    for (const line of m[1].split("\n")) {
      const kv = line.match(/^([A-Za-z_][\w-]*)\s*:\s*(.*)$/);
      if (kv) meta[kv[1]] = parseValue(kv[2]);
    }
    body = src.slice(m[0].length);
  }
  let tags = meta.tags;
  if (typeof tags === "string") tags = tags.replace(/^\[|\]$/g, "").split(",").map((t) => t.trim()).filter(Boolean);
  if (!Array.isArray(tags)) tags = [];
  body = body.replace(/^\s*\n/, "").trimEnd();
  let title = typeof meta.title === "string" ? meta.title : "";
  if (!title) {
    const h = body.match(/^#\s+(.+)$/m);
    title = h ? h[1].trim() : slug.split("/")[1];
  }
  return {
    slug,
    title,
    summary: typeof meta.summary === "string" ? meta.summary : "",
    tags: tags.map(String),
    updated: typeof meta.updated === "string" ? meta.updated : "",
    body,
  };
}

export function serializeCard(card) {
  const lines = [
    "---",
    `title: ${JSON.stringify(card.title || card.slug)}`,
    `summary: ${JSON.stringify(card.summary || "")}`,
    `tags: ${JSON.stringify(card.tags || [])}`,
    `updated: ${JSON.stringify(card.updated || new Date().toISOString())}`,
    "---",
    "",
  ];
  return `${lines.join("\n")}${String(card.body || "").trim()}\n`;
}

/** Markdown shown to AI tools when they read a card. */
export function renderCard(card, fmtUpdated = (iso) => `${iso.slice(0, 16).replace("T", " ")} UTC`) {
  const head = [
    `# ${card.title}`,
    "",
    `- 档案编号：\`${card.slug}\``,
    card.summary ? `- 简介：${card.summary}` : "",
    card.tags?.length ? `- 标签：${card.tags.join("、")}` : "",
    card.updated ? `- 最后更新：${fmtUpdated(card.updated)}` : "",
  ].filter(Boolean);
  return `${head.join("\n")}\n\n${card.body}\n`;
}

export function filterIndex(cards, { query, category } = {}) {
  let list = cards;
  if (category) list = list.filter((c) => c.slug.startsWith(`${category}/`));
  const words = String(query || "")
    .toLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  if (words.length) {
    list = list.filter((c) => {
      const hay = `${c.slug} ${c.title} ${c.summary} ${(c.tags || []).join(" ")}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
  }
  return list;
}

/** A safe, short, ASCII name for file paths (device names, inbox ids). */
export function fileSafe(s, fallback = "x") {
  const t = String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
  return t || fallback;
}

export function inboxName(device, date = new Date()) {
  const stamp = date.toISOString().replace(/[-:]/g, "").replace(/\.\d+Z$/, "Z");
  const rand = Math.random().toString(36).slice(2, 8);
  return `${INBOX_DIR}/${stamp}-${fileSafe(device, "device")}-${rand}.json`;
}

export const DEFAULT_CONFIG = {
  model: { base_url: "https://api.deepseek.com/v1", name: "deepseek-chat" },
  language: "简体中文",
  card_max_chars: 2500,
  auto_apply_sessions: false,
};

export function parseConfig(text) {
  let c = {};
  try {
    c = JSON.parse(text || "{}");
  } catch {
    c = {};
  }
  return {
    ...DEFAULT_CONFIG,
    ...c,
    model: { ...DEFAULT_CONFIG.model, ...(c.model || {}) },
    card_max_chars: Math.max(800, Math.min(12000, Number(c.card_max_chars) || DEFAULT_CONFIG.card_max_chars)),
  };
}
