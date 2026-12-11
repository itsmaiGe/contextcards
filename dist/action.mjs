// ContextCards action 1.0.0 — built from src/action (https://github.com/itsmaige/contextcards)
import { createRequire as __ccCreateRequire } from "node:module"; const require = __ccCreateRequire(import.meta.url);

// src/action/main.mjs
import fs3 from "node:fs";

// src/action/github.mjs
function makeApi(token, base = process.env.GITHUB_API_URL || "https://api.github.com", fetchImpl = fetch) {
  return async function api(method, path3, body) {
    const res = await fetchImpl(`${base}${path3}`, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/vnd.github+json",
        "x-github-api-version": "2022-11-28",
        "user-agent": "contextcards-action",
        ...body ? { "content-type": "application/json" } : {}
      },
      body: body ? JSON.stringify(body) : void 0,
      signal: AbortSignal.timeout(3e4)
    });
    const text = await res.text();
    let data = null;
    try {
      data = text ? JSON.parse(text) : null;
    } catch {
      data = text;
    }
    if (!res.ok) {
      const err = new Error(`GitHub ${method} ${path3} \u8FD4\u56DE ${res.status}\uFF1A${typeof data === "object" ? data?.message : String(data).slice(0, 200)}`);
      err.status = res.status;
      throw err;
    }
    return data;
  };
}

// src/action/organize.mjs
import fs2 from "node:fs";
import path2 from "node:path";

// src/shared/cards.mjs
var CATEGORIES = { infra: "\u8BBE\u5907\u4E0E\u670D\u52A1\u5668", projects: "\u9879\u76EE", prefs: "\u504F\u597D\u4E0E\u4E60\u60EF" };
var CATEGORY_ORDER = ["infra", "projects", "prefs"];
var SLUG_RE = /^(infra|projects|prefs)\/[a-z0-9][a-z0-9-]{0,62}$/;
var INDEX_PATH = ".contextcards/index.json";
var STATUS_PATH = ".contextcards/status.json";
var DEVICES_DIR = ".contextcards/devices";
var CONFIG_PATH = "contextcards.json";
var INBOX_DIR = "inbox";
function normalizeSlug(raw) {
  const s = String(raw || "").trim().toLowerCase().replace(/\.md$/, "").replace(/^cards\//, "").replace(/\s+/g, "-").replace(/_/g, "-").replace(/[^a-z0-9/-]/g, "").replace(/-+/g, "-").replace(/\/-+/, "/").replace(/-+$/, "");
  return SLUG_RE.test(s) ? s : null;
}
var cardPath = (slug) => `cards/${slug}.md`;
function parseValue(raw) {
  const v = raw.trim();
  if (!v) return "";
  if (/^["[{]/.test(v)) {
    try {
      return JSON.parse(v);
    } catch {
    }
  }
  if (/^'.*'$/.test(v)) return v.slice(1, -1).replace(/''/g, "'");
  return v;
}
function parseCard(text, slug) {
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
    body
  };
}
function serializeCard(card) {
  const lines = [
    "---",
    `title: ${JSON.stringify(card.title || card.slug)}`,
    `summary: ${JSON.stringify(card.summary || "")}`,
    `tags: ${JSON.stringify(card.tags || [])}`,
    `updated: ${JSON.stringify(card.updated || (/* @__PURE__ */ new Date()).toISOString())}`,
    "---",
    ""
  ];
  return `${lines.join("\n")}${String(card.body || "").trim()}
`;
}
var DEFAULT_CONFIG = {
  model: { base_url: "https://api.deepseek.com/v1", name: "deepseek-chat" },
  language: "\u7B80\u4F53\u4E2D\u6587",
  card_max_chars: 2500,
  auto_apply_sessions: false
};
function parseConfig(text) {
  let c = {};
  try {
    c = JSON.parse(text || "{}");
  } catch {
    c = {};
  }
  return {
    ...DEFAULT_CONFIG,
    ...c,
    model: { ...DEFAULT_CONFIG.model, ...c.model || {} },
    card_max_chars: Math.max(800, Math.min(12e3, Number(c.card_max_chars) || DEFAULT_CONFIG.card_max_chars))
  };
}

// src/shared/llm.mjs
var LlmError = class extends Error {
  constructor(message, retryable, status) {
    super(message);
    this.retryable = retryable;
    this.status = status;
  }
};
var GITHUB_MODELS = { base_url: "https://models.github.ai/inference", name: "openai/gpt-4.1" };
function extractJson(text) {
  const t = String(text).trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/, "");
  try {
    return JSON.parse(t);
  } catch {
  }
  const start = t.indexOf("{");
  const end = t.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(t.slice(start, end + 1));
    } catch {
    }
  }
  throw new LlmError("\u6A21\u578B\u8FD4\u56DE\u7684\u5185\u5BB9\u4E0D\u662F\u6709\u6548\u7684 JSON", true);
}
async function chatJson(model, system, user, { maxTokens = 4096, timeoutMs = 12e4, fetchImpl = fetch } = {}) {
  if (!model?.api_key) throw new LlmError("\u8FD8\u6CA1\u6709\u586B\u5199 API Key", false);
  const url = `${String(model.base_url).replace(/\/+$/, "")}/chat/completions`;
  const base = {
    model: model.name,
    temperature: 0.1,
    max_tokens: maxTokens,
    messages: [
      { role: "system", content: system },
      { role: "user", content: user }
    ]
  };
  const attempt = async (withJsonMode) => {
    const body = withJsonMode ? { ...base, response_format: { type: "json_object" } } : base;
    let res;
    try {
      res = await fetchImpl(url, {
        method: "POST",
        headers: { "content-type": "application/json", authorization: `Bearer ${model.api_key}` },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeoutMs)
      });
    } catch (e) {
      const why = e?.name === "TimeoutError" ? `${Math.round(timeoutMs / 1e3)} \u79D2\u5185\u6CA1\u6709\u54CD\u5E94` : e?.cause?.code || e?.message || String(e);
      throw new LlmError(`\u8FDE\u63A5\u6A21\u578B\u63A5\u53E3\u5931\u8D25\uFF08${url}\uFF09\uFF1A${String(why).slice(0, 200)}`, true);
    }
    const text = await res.text();
    if (!res.ok) {
      const retryable = res.status === 429 || res.status >= 500;
      throw new LlmError(`\u6A21\u578B\u63A5\u53E3\u8FD4\u56DE ${res.status}\uFF1A${text.slice(0, 300)}`, retryable, res.status);
    }
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new LlmError("\u6A21\u578B\u63A5\u53E3\u8FD4\u56DE\u7684\u4E0D\u662F JSON\uFF08\u63A5\u53E3\u5730\u5740\u662F\u5426\u5C11\u4E86 /v1\uFF1F\uFF09", false);
    }
    const choice = data?.choices?.[0];
    const content = choice?.message?.content;
    if (typeof content !== "string" || !content.trim()) {
      if (choice?.finish_reason === "length") throw new LlmError("\u6A21\u578B\u8F93\u51FA\u957F\u5EA6\u7528\u5B8C\u4E86\u8FD8\u6CA1\u7ED9\u51FA\u7B54\u6848\uFF08\u601D\u8003\u578B\u6A21\u578B\u4F1A\u5148\u6D88\u8017\u4E00\u90E8\u5206\u957F\u5EA6\uFF09", true);
      throw new LlmError("\u6A21\u578B\u6CA1\u6709\u8FD4\u56DE\u5185\u5BB9", true);
    }
    return extractJson(content);
  };
  try {
    return await attempt(true);
  } catch (e) {
    if (e?.status === 400 && /response_format|json_object|json mode/i.test(String(e.message))) return attempt(false);
    throw e;
  }
}
function friendlyLlmError(e) {
  const s = e?.status;
  if (s === 401 || s === 403) return `API Key \u65E0\u6548\u6216\u6CA1\u6709\u6743\u9650\uFF08${e.message.slice(0, 160)}\uFF09`;
  if (s === 404) return `\u63A5\u53E3\u5730\u5740\u6216\u6A21\u578B\u540D\u4E0D\u5BF9\uFF08${e.message.slice(0, 160)}\uFF09`;
  return e?.message || String(e);
}

// src/shared/prompts.mjs
function headings(language) {
  const zh = /中文|chinese|zh/i.test(language);
  return zh ? { state: "## \u73B0\u72B6", usage: "## \u4F7F\u7528\u65B9\u6CD5", caveats: "## \u6CE8\u610F\u4E8B\u9879", todo: "## \u5F85\u529E" } : { state: "## Current state", usage: "## How to use", caveats: "## Caveats", todo: "## Todo" };
}
var KIND_DESCRIPTIONS = `Input kinds:
- note: a report written by an AI assistant right after it changed something for the owner. Treat it as reliable.
- session: an excerpt of a conversation log between the owner and an AI assistant. It contains failed attempts, guesses and proposals. Only count what was actually done and confirmed in the excerpt, or what the owner explicitly decided or stated.`;
var ROUTER_SYSTEM = `You maintain a library of "context cards". Each card records the CURRENT state of one long-lived subject in the owner's digital life, so that any AI assistant can read it later and help without asking the owner to repeat themselves.

Subjects and categories (slug = "<category>/<kebab-case-ascii-name>"):
- infra: devices, home network, routers, servers/VPS, domains/DNS, self-hosted services, computers and phones.
- projects: software, content or other long-running projects (stack, layout, how to build/deploy, current decisions).
- prefs: the owner's stable working preferences, conventions and style rules.

${KIND_DESCRIPTIONS}

Your job: given the card index and one input, decide which cards must change.

Rules:
1. Only durable facts count: hardware/OS, addresses, ports, domains, deployed services and their paths, how to access or operate something (never secrets), architecture decisions in effect, pitfalls that would cause outages or data loss, open todos, stable preferences.
2. Ignore one-off questions, general knowledge, debugging chatter, unverified plans and things an AI merely suggested.
3. Prefer "update" on an existing card. Use "create" only for a distinct long-lived subject that no existing card covers. Never create near-duplicates of existing cards; check titles and summaries carefully.
4. Use "delete" only when the input clearly says a whole subject is permanently gone (server cancelled, device sold, project abandoned).
5. At most 5 targets. Return an empty list when nothing durable changed \u2014 this is the most common correct answer for session excerpts.
6. If a slug hint is given and it matches the subject, use it.
7. Lines marked "[AI \u5DF2\u901A\u8FC7 submit_update \u63D0\u4EA4\u6863\u6848\u53D8\u66F4]" are already being merged separately. Only add targets for durable facts that such submissions missed.

Reply with JSON only:
{"targets":[{"action":"update","slug":"infra/home-router","why":"short reason"},{"action":"create","slug":"projects/example","title":"short title","why":"short reason"},{"action":"delete","slug":"infra/old-vps","why":"short reason"}]}`;
function inputBlock(item, withHint) {
  return `INPUT:
kind: ${item.kind}
source tool: ${item.harness || "unknown"}
working directory: ${item.cwd || "unknown"}${withHint ? `
slug hint: ${item.slug_hint || "none"}` : ""}
---
${item.content}
---`;
}
function routerUser(index, item) {
  const idx = index.length ? index.map((c) => `- ${c.slug} | ${c.title} | ${c.summary}`).join("\n") : "(no cards yet)";
  return `CARD INDEX:
${idx}

${inputBlock(item, true)}`;
}
function mergeSystem(language, maxChars) {
  const h = headings(language);
  return `You edit ONE context card and output its complete new version. Context cards record the CURRENT state of one subject in the owner's digital life for AI assistants to read later.

${KIND_DESCRIPTIONS}

Writing rules:
1. Current state only: what exists, where, how to use it, what must not be done. No history or narration ("previously", "changed from", "on <date> we", troubleshooting stories). Revision history is kept automatically elsewhere (git).
2. When the input supersedes something, replace the old statement. Never keep contradictory statements.
3. Keep every existing fact that the input does not contradict or retire. Never drop paths, ports, versions, commands, IDs or hostnames unless they are no longer true.
4. When something was removed or stopped, delete its description. Do not write "removed", "no longer", "used to". Exception: leftovers that still exist on the system are current state \u2014 describe what is there and its status.
5. Keep a "do not do X" warning only if an AI reading only the current state would plausibly do X and it would cause an outage, data loss or go against the owner's wishes. Write it as fact plus reason.
6. Never write secrets (passwords, tokens, API keys, cookies, private keys, recovery codes). Write where they are stored instead (e.g. "password manager entry <name>", "file <path>"). Text marked [REDACTED] must not be reproduced.
7. Do not invent anything. Use only the existing card and the input. For session excerpts, if it is unclear whether something was really done, leave that point unchanged.
8. Be precise and compact: phrases over sentences, lists and tables, exact values, absolute paths, commands in backticks. No filler words.
9. Body structure \u2014 use these level-2 headings in this order and omit empty ones:
${h.state}
${h.usage}
${h.caveats}
${h.todo}
   Inside sections you may use level-3 headings, lists and tables. Do not add a level-1 title; the title is stored separately.
10. body_md must be at most ${maxChars} characters. If it would be longer, compress wording first and drop the least important details last.
11. Write in ${language}. Keep proper nouns, commands, paths and identifiers as they are.
12. title: short noun phrase. summary: one line, at most 80 characters, saying what the card covers and the key facts. tags: 3\u20138 lowercase keywords.
13. If the input changes nothing in this card, reply {"no_change": true}.

Reply with JSON only:
{"no_change": false, "title": "...", "summary": "...", "tags": ["..."], "body_md": "...", "change_note": "one short line: what changed"}`;
}
function mergeUser(card, newSlug, newTitle, item) {
  const current = card ? `CURRENT CARD (${card.slug}):
title: ${card.title}
summary: ${card.summary}
tags: ${card.tags.join(", ")}
body_md:
${card.body}` : `CURRENT CARD: none \u2014 create a new card "${newSlug}"${newTitle ? ` titled "${newTitle}"` : ""}. Include only facts about this subject.`;
  return `${current}

${inputBlock(item, false)}`;
}
var TEST_SYSTEM = 'Reply with JSON only: {"ok": true}';
var TEST_USER = "ping";

// src/shared/redact.mjs
var REDACTED = "[REDACTED]";
var PRIVATE_KEY_MARK = "[REDACTED PRIVATE KEY]";
var KEY_NAMES = "(?:password|passwd|passphrase|secret|client_secret|api[_-]?key|apikey|access[_-]?key(?:[_-]?id)?|secret[_-]?key|access[_-]?token|auth[_-]?token|refresh[_-]?token|session[_-]?token|bearer[_-]?token|private[_-]?key|token|cookie|credentials?)";
var RULES = [
  // PEM private key blocks
  [/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g, () => PRIVATE_KEY_MARK],
  // Well-known token formats
  [/\bsk-ant-[A-Za-z0-9_-]{16,}/g, REDACTED],
  [/\bsk-(?:proj-|live-|test-)?[A-Za-z0-9_-]{16,}/g, REDACTED],
  [/\bgh[pousr]_[A-Za-z0-9]{20,}/g, REDACTED],
  [/\bgithub_pat_[A-Za-z0-9_]{20,}/g, REDACTED],
  [/\bglpat-[A-Za-z0-9_-]{16,}/g, REDACTED],
  [/\bAIza[0-9A-Za-z_-]{35}/g, REDACTED],
  [/\bya29\.[0-9A-Za-z_-]{20,}/g, REDACTED],
  [/\bxox[abprs]-[A-Za-z0-9-]{10,}/g, REDACTED],
  [/\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g, REDACTED],
  [/\bhf_[A-Za-z0-9]{30,}/g, REDACTED],
  [/\bcc_[A-Za-z0-9_-]{30,}/g, REDACTED],
  [/\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g, REDACTED],
  [/\b\d{8,10}:AA[A-Za-z0-9_-]{30,}/g, REDACTED],
  // Telegram bot token
  [/\b[MN][A-Za-z\d_-]{23,25}\.[A-Za-z\d_-]{6}\.[A-Za-z\d_-]{27,}/g, REDACTED],
  // Discord bot token
  // Authorization headers
  [/\b(Authorization\s*[:=]\s*["']?(?:Bearer|Basic|Token)\s+)[^\s"'`]+/gi, `$1${REDACTED}`],
  [/\b(Bearer\s+)[A-Za-z0-9._~+/=-]{16,}/g, `$1${REDACTED}`],
  // Credentials inside URLs: scheme://user:pass@host
  [/\b([a-zA-Z][a-zA-Z0-9+.-]*:\/\/[^:\s/@]+:)([^@\s/]+)(@)/g, `$1${REDACTED}$3`],
  // Secrets in URL query strings
  [/([?&](?:token|key|api_key|apikey|access_token|secret|password|sig|signature)=)[^&\s"'#]+/gi, `$1${REDACTED}`],
  // Command-line passwords
  [/\b(sshpass\s+-p\s*)(?:"[^"]*"|'[^']*'|\S+)/g, `$1${REDACTED}`],
  [/\b(mysql(?:dump|admin)?\b[^\n]*?\s-p)(?!\s)(\S+)/g, `$1${REDACTED}`],
  [/(\s--(?:password|passwd|token|api-key|secret)[= ])(?:"[^"]*"|'[^']*'|\S+)/gi, `$1${REDACTED}`],
  // Chinese labels: 密码：xxx / 口令是 xxx / 密钥=xxx
  [/((?:密码|口令|密钥|秘钥|令牌|验证码|恢复码|PIN 码|PIN码)\s*(?:是|为|[:：=])\s*)(?:"[^"\n]*"|'[^'\n]*'|`[^`\n]*`|「[^」\n]*」|[^\s，。,;；)）]+)/g, (m, prefix) => {
    const value = m.slice(prefix.length).replace(/^["'`「]|["'`」]$/g, "");
    return isHarmlessValue(value) || /^(空|无|未设置|不变|已保存|见|在|存|放)/.test(value) ? m : `${prefix}${REDACTED}`;
  }],
  // JSON / YAML / TOML / env style: key: value, key = "value", "key": "value"
  [new RegExp(`(["']?\\b[A-Za-z0-9_.-]*${KEY_NAMES}["']?\\s*[:=]\\s*)("(?:[^"\\\\\\n]|\\\\.)*"|'[^'\\n]*'|[^\\s,;}\\]]+)`, "gi"), (m, prefix, value) => {
    const bare = value.replace(/^["']|["']$/g, "");
    if (isHarmlessValue(bare)) return m;
    const quote = /^["']/.test(value) ? value[0] : "";
    return `${prefix}${quote}${REDACTED}${quote}`;
  }]
];
function isHarmlessValue(v) {
  if (!v) return true;
  if (v === REDACTED || v.includes(REDACTED)) return true;
  if (/^\$\{?[A-Za-z_][A-Za-z0-9_]*\}?$/.test(v)) return true;
  if (/^\$\(.*\)$/.test(v)) return true;
  if (/^<[^>]*>$/.test(v)) return true;
  if (/^(true|false|null|none|undefined|required|optional|string|number|boolean|\*+|x+|\.\.\.|…)$/i.test(v)) return true;
  if (/^(env|process\.env|os\.environ)\b/.test(v)) return true;
  if (v.length < 4) return true;
  return false;
}
function redact(text) {
  if (typeof text !== "string" || !text) return text;
  let out = text;
  for (const [re, rep] of RULES) out = out.replace(re, rep);
  return out;
}

// src/action/readme.mjs
var START = "<!-- contextcards:start -->";
var END = "<!-- contextcards:end -->";
var INSTALL_CMD = "curl -fsSL https://raw.githubusercontent.com/itsmaige/contextcards/main/install.sh | sh";
var PROJECT_URL = "https://github.com/itsmaige/contextcards";
function fmtTime(iso, timeZone) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  try {
    const p = Object.fromEntries(
      new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).formatToParts(d).map((x) => [x.type, x.value])
    );
    return `${p.year}-${p.month}-${p.day} ${p.hour === "24" ? "00" : p.hour}:${p.minute}`;
  } catch {
    return iso.slice(0, 16).replace("T", " ") + " UTC";
  }
}
var cell = (s) => String(s || "").replace(/\|/g, "\\|").replace(/\n/g, " ");
function renderSection({ repo, cards, devices, status, pending, failed, config }) {
  const tz = config.timezone || "Asia/Shanghai";
  const t = (iso) => fmtTime(iso, tz);
  const repoUrl = `https://github.com/${repo}`;
  const step2 = devices.length > 0;
  const step3 = !!status.model?.ok;
  const out = [];
  const steps = [
    `- [x] **\u2460 \u521B\u5EFA\u6863\u6848\u5E93**`,
    step2 ? `- [x] **\u2461 \u8FDE\u63A5\u7535\u8111**\uFF1A\u5DF2\u8FDE\u63A5 ${devices.map((d) => d.name).join("\u3001")}\u3002\u5176\u4ED6\u7535\u8111\u8FD0\u884C\u540C\u4E00\u884C\u547D\u4EE4\u5373\u53EF\uFF1A\`${INSTALL_CMD}\`` : `- [ ] **\u2461 \u8FDE\u63A5\u7535\u8111**\uFF1A\u5728\u7535\u8111\u7EC8\u7AEF\u8FD0\u884C\u4E0B\u9762\u8FD9\u884C\u547D\u4EE4\uFF0C\u6309\u63D0\u793A\u767B\u5F55 GitHub\u3001\u9009\u62E9\u8FD9\u4E2A\u4ED3\u5E93\u3001\u586B\u5199\u6A21\u578B API Key\u3002

  \`\`\`sh
  ${INSTALL_CMD}
  \`\`\`
`,
    step3 ? `- [x] **\u2462 \u6A21\u578B\u6D4B\u8BD5\u901A\u8FC7**\uFF1A\`${status.model.name}\`\uFF0C${t(status.model.at)}` : status.model?.error ? `- [ ] **\u2462 \u6A21\u578B\u6D4B\u8BD5**\uFF1A\u4E0A\u6B21\u6D4B\u8BD5\u6CA1\u6709\u901A\u8FC7\uFF08${cell(status.model.error).slice(0, 200)}\uFF09\u3002\u5728\u7535\u8111\u4E0A\u8FD0\u884C \`ctx model\` \u91CD\u65B0\u586B\u5199\u3002` : `- [ ] **\u2462 \u6A21\u578B\u6D4B\u8BD5**\uFF1A\u7B2C \u2461 \u6B65\u7ED3\u675F\u65F6\u4F1A\u81EA\u52A8\u6D4B\u8BD5\uFF0C\u901A\u8FC7\u540E\u8FD9\u91CC\u4F1A\u6253\u52FE\u3002`,
    `- **\u2463 \u624B\u673A\uFF08\u53EF\u9009\uFF09**\uFF1A\u5728 ChatGPT \u6216 Claude \u7684\u8BBE\u7F6E\u91CC\u6253\u5F00 GitHub \u8FDE\u63A5\uFF0C\u6388\u6743\u65F6\u9009\u62E9\u8FD9\u4E2A\u4ED3\u5E93\uFF0C\u4E4B\u540E\u5728\u5BF9\u8BDD\u91CC\u8BA9\u5B83\u67E5\u9605\u6863\u6848\u5373\u53EF\uFF08\u53EA\u8BFB\uFF09\u3002`
  ];
  if (step2 && step3) out.push(`<details>
<summary>\u5F00\u59CB\u4F7F\u7528\uFF08\u5DF2\u5B8C\u6210\uFF09</summary>

${steps.join("\n")}

</details>`);
  else out.push(`## \u5F00\u59CB\u4F7F\u7528

${steps.join("\n")}`);
  out.push("## \u6863\u6848");
  if (!cards.length) out.push("\u8FD8\u6CA1\u6709\u6863\u6848\u3002\u8FDE\u63A5\u7535\u8111\u540E\uFF0CAI \u5DE5\u5177\u63D0\u4EA4\u7684\u5185\u5BB9\u4F1A\u6574\u7406\u5230\u8FD9\u91CC\u3002");
  for (const cat of CATEGORY_ORDER) {
    const list = cards.filter((c) => c.slug.startsWith(`${cat}/`));
    if (!list.length) continue;
    out.push(`### ${CATEGORIES[cat]}

| \u6863\u6848 | \u7B80\u4ECB | \u66F4\u65B0 |
| --- | --- | --- |
${list.map((c) => `| [${cell(c.title)}](cards/${c.slug}.md) | ${cell(c.summary)} | ${t(c.updated).slice(0, 10)} |`).join("\n")}`);
  }
  const lines = [];
  if (pending?.length) lines.push(`- **\u5F85\u786E\u8BA4**\uFF1A${pending.length} \u4E2A\u4FEE\u6539\u63D0\u8BAE\uFF0C[\u53BB\u67E5\u770B](${repoUrl}/pulls)\u3002\u5408\u5E76\u540E\u751F\u6548\uFF0C\u4E0D\u9700\u8981\u7684\u76F4\u63A5\u5173\u95ED\u3002`);
  else lines.push(`- **\u5F85\u786E\u8BA4**\uFF1A\u6CA1\u6709`);
  if (status.model?.name) lines.push(`- **\u6A21\u578B**\uFF1A\`${status.model.name}\`${status.model.free ? "\uFF08GitHub \u514D\u8D39\u6A21\u578B\uFF0C\u9002\u5408\u8BD5\u7528\uFF09" : ""}`);
  if (status.last_run?.at) {
    const r = status.last_run;
    lines.push(`- **\u6700\u8FD1\u6574\u7406**\uFF1A${t(r.at)}\uFF0C${r.error ? `\u51FA\u9519\uFF1A${cell(r.error).slice(0, 200)}` : r.summary || "\u5B8C\u6210"}`);
  }
  if (status.pr_error) lines.push(`- **\u65E0\u6CD5\u521B\u5EFA\u4FEE\u6539\u63D0\u8BAE**\uFF1A${cell(status.pr_error).slice(0, 200)}\u3002\u5728\u7535\u8111\u4E0A\u8FD0\u884C\u4E00\u6B21 \`ctx setup\` \u53EF\u4EE5\u4FEE\u590D\u3002`);
  if (failed?.length) lines.push(`- **\u6574\u7406\u5931\u8D25**\uFF1A${failed.length} \u6761\uFF0C\u653E\u5728 \`inbox/failed/\`\u3002\u79FB\u56DE \`inbox/\` \u4F1A\u91CD\u65B0\u6574\u7406\uFF0C\u76F4\u63A5\u5220\u9664\u5219\u653E\u5F03\u3002`);
  if (devices.length) lines.push(`- **\u7535\u8111**\uFF1A${devices.map((d) => `${d.name}\uFF08${t(d.connected_at).slice(0, 10)}\uFF09`).join("\u3001")}`);
  out.push(`## \u72B6\u6001

${lines.join("\n")}`);
  out.push(`<sub>\u8FD9\u4E00\u6BB5\u7531 [ContextCards](${PROJECT_URL}) \u81EA\u52A8\u751F\u6210\uFF0C\u4FEE\u6539\u4F1A\u88AB\u8986\u76D6\uFF1B\u5199\u5728\u6807\u8BB0\u4E4B\u5916\u7684\u5185\u5BB9\u4F1A\u4FDD\u7559\u3002</sub>`);
  return `${START}
${out.join("\n\n")}
${END}`;
}
function updateReadme(existing, section) {
  const text = existing || "# ContextCards \u6863\u6848\u5E93\n";
  const s = text.indexOf(START);
  const e = text.indexOf(END);
  if (s >= 0 && e > s) return text.slice(0, s) + section + text.slice(e + END.length);
  return `${text.trimEnd()}

${section}
`;
}

// src/action/repo.mjs
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
var BOT = { name: "github-actions[bot]", email: "41898282+github-actions[bot]@users.noreply.github.com" };
function git(dir, args, { input: input2, env } = {}) {
  return execFileSync("git", args, {
    cwd: dir,
    input: input2,
    env: { ...process.env, ...env },
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
    maxBuffer: 64 * 1024 * 1024
  }).trim();
}
var read = (dir, rel) => {
  try {
    return fs.readFileSync(path.join(dir, rel), "utf8");
  } catch {
    return null;
  }
};
function readConfig(dir) {
  return parseConfig(read(dir, CONFIG_PATH));
}
function readJson(dir, rel, fallback) {
  const t = read(dir, rel);
  if (t == null) return fallback;
  try {
    return JSON.parse(t);
  } catch {
    return fallback;
  }
}
function writeFile(dir, rel, text) {
  const f = path.join(dir, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, text);
}
function removeFile(dir, rel) {
  fs.rmSync(path.join(dir, rel), { force: true });
}
function readCard(dir, slug) {
  const t = read(dir, cardPath(slug));
  return t == null ? null : parseCard(t, slug);
}
function writeCard(dir, card) {
  writeFile(dir, cardPath(card.slug), serializeCard(card));
}
function walk(dir, base = dir, out = []) {
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walk(f, base, out);
    else out.push(path.relative(base, f).split(path.sep).join("/"));
  }
  return out;
}
function listCards(dir) {
  const out = [];
  for (const rel of walk(path.join(dir, "cards"))) {
    if (!rel.endsWith(".md")) continue;
    const slug = normalizeSlug(rel);
    if (!slug || `${slug}.md` !== rel) continue;
    const c = readCard(dir, slug);
    if (c) out.push(c);
  }
  return out.sort((a, b) => a.slug.localeCompare(b.slug));
}
function buildIndex(cards) {
  return {
    cards: cards.map((c) => ({ slug: c.slug, title: c.title, summary: c.summary, tags: c.tags, updated: c.updated }))
  };
}
function listInbox(dir) {
  return walk(path.join(dir, INBOX_DIR)).filter((rel) => rel.endsWith(".json") && !rel.includes("/")).sort().map((rel) => `${INBOX_DIR}/${rel}`);
}
function listFailed(dir) {
  return walk(path.join(dir, INBOX_DIR, "failed")).filter((r) => r.endsWith(".json"));
}
function listDevices(dir) {
  return walk(path.join(dir, DEVICES_DIR)).filter((r) => r.endsWith(".json")).map((r) => readJson(dir, `${DEVICES_DIR}/${r}`, null)).filter(Boolean).sort((a, b) => String(a.name).localeCompare(String(b.name)));
}
var readStatus = (dir) => readJson(dir, STATUS_PATH, {});
var writeStatus = (dir, s) => writeFile(dir, STATUS_PATH, JSON.stringify(s, null, 2) + "\n");
var writeIndex = (dir, idx) => writeFile(dir, INDEX_PATH, JSON.stringify(idx, null, 2) + "\n");
function hasChanges(dir) {
  return git(dir, ["status", "--porcelain"]).length > 0;
}
function commitAll(dir, message) {
  git(dir, ["add", "-A"]);
  if (!git(dir, ["status", "--porcelain"])) return false;
  git(dir, ["-c", `user.name=${BOT.name}`, "-c", `user.email=${BOT.email}`, "commit", "-q", "-m", message]);
  return true;
}
function pushMain(dir, branch = "main") {
  for (let i = 0; i < 4; i++) {
    try {
      git(dir, ["push", "-q", "origin", `HEAD:refs/heads/${branch}`]);
      return;
    } catch (e) {
      if (i === 3) throw e;
      git(dir, ["-c", `user.name=${BOT.name}`, "-c", `user.email=${BOT.email}`, "pull", "-q", "--rebase", "origin", branch]);
    }
  }
}
function commitOnTop(dir, parent, changes, message) {
  const idx = path.join(os.tmpdir(), `cc-index-${process.pid}-${Math.random().toString(36).slice(2)}`);
  const env = {
    GIT_INDEX_FILE: idx,
    GIT_AUTHOR_NAME: BOT.name,
    GIT_AUTHOR_EMAIL: BOT.email,
    GIT_COMMITTER_NAME: BOT.name,
    GIT_COMMITTER_EMAIL: BOT.email
  };
  try {
    git(dir, ["read-tree", parent], { env });
    for (const c of changes) {
      const rel = cardPath(c.slug);
      if (c.action === "delete") {
        git(dir, ["update-index", "--force-remove", rel], { env });
        continue;
      }
      const sha = git(dir, ["hash-object", "-w", "--stdin"], { input: serializeCard(c.card), env });
      git(dir, ["update-index", "--add", "--cacheinfo", `100644,${sha},${rel}`], { env });
    }
    const tree = git(dir, ["write-tree"], { env });
    return git(dir, ["commit-tree", tree, "-p", parent, "-m", message], { env });
  } finally {
    fs.rmSync(idx, { force: true });
  }
}

// src/action/organize.mjs
var VERSION = "1.0.0";
var MAX_ATTEMPTS = 5;
var MAX_ITEMS = 20;
var BUDGET_MS = 9 * 6e4;
var FREE_INPUT_CHARS = 6e3;
var BRANCH_PREFIX = "contextcards/";
var KIND_LABEL = { create: "\u65B0\u5EFA", update: "\u4FEE\u6539", delete: "\u5220\u9664" };
function pickModel(config, apiKey, githubToken) {
  if (apiKey) return { base_url: config.model.base_url, name: config.model.name, api_key: apiKey, free: false };
  return { ...GITHUB_MODELS, api_key: githubToken, free: true };
}
function parseTargets(raw) {
  const list = Array.isArray(raw?.targets) ? raw.targets : [];
  const out = [];
  const seen = /* @__PURE__ */ new Set();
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
  const maxTokens = model.free ? 4e3 : Math.min(2e4, Math.ceil(config.card_max_chars * 1.5) + 4e3);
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
      updated: ctx.now().toISOString()
    },
    note: redact(String(raw.change_note || target.why || "\u66F4\u65B0").trim()).slice(0, 300)
  };
}
async function plan(ctx, item) {
  const index = listCards(ctx.dir);
  const input2 = { ...item, content: ctx.model.free ? String(item.content).slice(0, FREE_INPUT_CHARS) : String(item.content) };
  const routed = await ctx.llm(ctx.model, ROUTER_SYSTEM, routerUser(index, input2), { maxTokens: 4e3 });
  const changes = [];
  for (const t of parseTargets(routed)) {
    const card = readCard(ctx.dir, t.slug);
    if (t.action === "delete") {
      if (card) changes.push({ action: "delete", slug: t.slug, title: card.title, note: t.why || "\u5220\u9664\u6863\u6848" });
      continue;
    }
    const m = await merge(ctx, card, t, input2);
    if (m) changes.push({ action: card ? "update" : "create", slug: t.slug, title: m.card.title, card: m.card, note: m.note });
  }
  return changes;
}
var describe = (changes) => changes.map((c) => `${KIND_LABEL[c.action]} ${c.slug}`).join("\uFF1B");
function prBody(item, changes) {
  const fence = "~~~~";
  const excerpt = String(item.content || "").slice(0, 4e3).replaceAll(fence, "~~~");
  return [
    `\u4ECE **${item.harness || "AI \u5DE5\u5177"}** \u7684\u4F1A\u8BDD\u8BB0\u5F55\u91CC\u6574\u7406\u51FA\u4E0B\u9762\u7684\u4FEE\u6539\u3002\u5408\u5E76\u540E\u751F\u6548\uFF1B\u4E0D\u9700\u8981\u7684\u8BDD\u76F4\u63A5\u5173\u95ED\u3002`,
    "",
    "| \u6863\u6848 | \u6539\u52A8 | \u8BF4\u660E |",
    "| --- | --- | --- |",
    ...changes.map((c) => `| \`${c.slug}\` | ${KIND_LABEL[c.action]} | ${String(c.note).replace(/\|/g, "\\|")} |`),
    "",
    "<details>",
    "<summary>\u4F1A\u8BDD\u6458\u5F55\uFF08\u5DF2\u53BB\u9664\u5BC6\u7801\u7B49\u5185\u5BB9\uFF09</summary>",
    "",
    `${fence}text`,
    excerpt,
    fence,
    "",
    "</details>"
  ].join("\n");
}
function readItem(dir, rel) {
  const it = readJson(dir, rel, null);
  if (!it || typeof it.content !== "string") return null;
  return { ...it, kind: it.kind === "session" ? "session" : "note", _path: rel };
}
function writeBack(dir, item, patch) {
  const { _path, ...rest } = item;
  writeFile(dir, _path, JSON.stringify({ ...rest, ...patch }, null, 2) + "\n");
}
async function runAction(ctx) {
  ctx.llm ??= chatJson;
  ctx.now ??= () => /* @__PURE__ */ new Date();
  const { dir } = ctx;
  const log = ctx.log || ((m) => console.log(m));
  const status = readStatus(dir);
  status.version = VERSION;
  let failRun = null;
  if (ctx.event === "pull_request" && ctx.payload?.action === "closed") {
    const ref = ctx.payload.pull_request?.head?.ref || "";
    if (ref.startsWith(BRANCH_PREFIX)) {
      await ctx.api("DELETE", `/repos/${ctx.repo}/git/refs/heads/${ref}`).catch(() => void 0);
      log(`\u5DF2\u5220\u9664\u5206\u652F ${ref}`);
    }
  }
  if (ctx.task === "test") {
    try {
      await ctx.llm(ctx.model, TEST_SYSTEM, TEST_USER, { maxTokens: 300, timeoutMs: 6e4 });
      status.model = { ok: true, at: ctx.now().toISOString(), name: ctx.model.name, free: !!ctx.model.free, error: "" };
      log(`\u6A21\u578B\u6D4B\u8BD5\u901A\u8FC7\uFF1A${ctx.model.name}`);
    } catch (e) {
      const msg = friendlyLlmError(e);
      status.model = { ok: false, at: ctx.now().toISOString(), name: ctx.model.name, free: !!ctx.model.free, error: msg };
      failRun = `\u6A21\u578B\u6D4B\u8BD5\u6CA1\u6709\u901A\u8FC7\uFF1A${msg}`;
    }
  }
  if (ctx.task !== "test") {
    const started = Date.now();
    const now = ctx.now();
    const items = listInbox(dir).map((rel) => readItem(dir, rel)).filter((it) => it && (!it.retry_after || new Date(it.retry_after) <= now)).sort((a, b) => a.kind === b.kind ? a._path.localeCompare(b._path) : a.kind === "note" ? -1 : 1).slice(0, MAX_ITEMS);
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
        for (const c of now2) writeCard(dir, c.card);
        if (now2.length) results.push(describe(now2));
        if (later.length) proposals.push({ item, changes: later });
        else done.push(item);
        if (!changes.length) log(`${item._path}\uFF1A\u65E0\u9700\u6539\u52A8`);
      } catch (e) {
        const err = e instanceof LlmError ? e : new LlmError(String(e?.message || e), true);
        if (!err.retryable) {
          stop = friendlyLlmError(err);
          break;
        }
        const attempts = (item.attempts || 0) + 1;
        if (attempts >= MAX_ATTEMPTS) {
          const { _path, ...rest } = item;
          writeFile(dir, _path.replace(`${INBOX_DIR}/`, `${INBOX_DIR}/failed/`), JSON.stringify({ ...rest, attempts, last_error: err.message }, null, 2) + "\n");
          removeFile(dir, _path);
        } else {
          const retry = new Date(now.getTime() + Math.min(60, 2 ** attempts) * 6e4).toISOString();
          writeBack(dir, item, { attempts, last_error: err.message, retry_after: retry });
        }
        log(`${item._path}\uFF1A${err.message}`);
      }
    }
    for (const it of done) removeFile(dir, it._path);
    if (hasChanges(dir)) {
      commitAll(dir, `\u6574\u7406\uFF1A${results.join("\uFF1B") || "\u5904\u7406\u6536\u4EF6\u7BB1"}`);
      pushMain(dir);
    }
    let prError = "";
    let opened = 0;
    for (const p of proposals) {
      const branch = `${BRANCH_PREFIX}${p.item._path.replace(`${INBOX_DIR}/`, "").replace(/\.json$/, "")}`;
      const title = `\u5F85\u786E\u8BA4\uFF1A${describe(p.changes)}`.slice(0, 120);
      try {
        const head = git(dir, ["rev-parse", "HEAD"]);
        const commit = commitOnTop(dir, head, p.changes, title);
        git(dir, ["push", "-q", "-f", "origin", `${commit}:refs/heads/${branch}`]);
        await ctx.api("POST", `/repos/${ctx.repo}/pulls`, { title, head: branch, base: "main", body: prBody(p.item, p.changes) });
        removeFile(dir, p.item._path);
        opened++;
        results.push(`${title}\uFF08\u7B49\u5F85\u786E\u8BA4\uFF09`);
      } catch (e) {
        prError = /not permitted to create or approve pull requests/i.test(String(e.message)) ? "\u4ED3\u5E93\u8BBE\u7F6E\u4E0D\u5141\u8BB8 GitHub Actions \u521B\u5EFA Pull Request" : String(e.message).slice(0, 200);
        await ctx.api("DELETE", `/repos/${ctx.repo}/git/refs/heads/${branch}`).catch(() => void 0);
        log(`\u521B\u5EFA\u4FEE\u6539\u63D0\u8BAE\u5931\u8D25\uFF1A${e.message}`);
        break;
      }
    }
    status.pr_error = prError;
    const touched = items.length > 0 || stop;
    if (touched) {
      status.last_run = {
        at: ctx.now().toISOString(),
        processed: done.length + opened,
        summary: results.length ? results.join("\uFF1B").slice(0, 300) : items.length ? `\u5904\u7406 ${items.length} \u6761\uFF0C\u6CA1\u6709\u9700\u8981\u4FEE\u6539\u7684\u6863\u6848` : "\u5B8C\u6210",
        error: stop || ""
      };
    }
    if (stop) failRun = `\u6574\u7406\u505C\u6B62\uFF1A${stop}`;
  }
  const cards = listCards(dir);
  writeIndex(dir, buildIndex(cards));
  let pending = [];
  try {
    const prs = await ctx.api("GET", `/repos/${ctx.repo}/pulls?state=open&per_page=100`);
    pending = (prs || []).filter((p) => String(p.head?.ref || "").startsWith(BRANCH_PREFIX));
  } catch (e) {
    log(`\u8BFB\u53D6 Pull Request \u5217\u8868\u5931\u8D25\uFF1A${e.message}`);
  }
  writeStatus(dir, status);
  const section = renderSection({
    repo: ctx.repo,
    cards,
    devices: listDevices(dir),
    status,
    pending,
    failed: listFailed(dir),
    config: ctx.config
  });
  let readme = null;
  try {
    readme = fs2.readFileSync(path2.join(dir, "README.md"), "utf8");
  } catch {
  }
  writeFile(dir, "README.md", updateReadme(readme, section));
  if (hasChanges(dir)) {
    commitAll(dir, ctx.task === "test" ? "\u66F4\u65B0\u72B6\u6001\uFF1A\u6A21\u578B\u6D4B\u8BD5" : "\u66F4\u65B0\u7D22\u5F15\u548C\u72B6\u6001");
    pushMain(dir);
  }
  if (failRun) throw new Error(failRun);
  return { status, cards };
}

// src/action/main.mjs
var input = (name) => (process.env[`INPUT_${name.replace(/ /g, "_").toUpperCase()}`] || "").trim();
async function main() {
  const dir = process.env.GITHUB_WORKSPACE || process.cwd();
  const token = input("github-token");
  const apiKey = input("api-key");
  const config = readConfig(dir);
  let payload = {};
  try {
    payload = JSON.parse(fs3.readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
  } catch {
  }
  await runAction({
    dir,
    repo: process.env.GITHUB_REPOSITORY,
    task: input("task") || "organize",
    event: process.env.GITHUB_EVENT_NAME,
    payload,
    config,
    model: pickModel(config, apiKey, token),
    api: makeApi(token)
  });
}
main().catch((e) => {
  console.log(`::error::${String(e.message || e).replace(/\r?\n/g, " ")}`);
  process.exit(1);
});
