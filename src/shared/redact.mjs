// Deterministic secret redaction. Shared by the local collector (before upload)
// and the GitHub Action (before anything is stored). Pure JS, no dependencies.

export const REDACTED = "[REDACTED]";
const PRIVATE_KEY_MARK = "[REDACTED " + "PRIVATE" + " KEY]";

const KEY_NAMES =
  "(?:password|passwd|passphrase|secret|client_secret|api[_-]?key|apikey|access[_-]?key(?:[_-]?id)?|secret[_-]?key|access[_-]?token|auth[_-]?token|refresh[_-]?token|session[_-]?token|bearer[_-]?token|private[_-]?key|token|cookie|credentials?)";

// Order matters: block-level patterns first, then specific token formats, then generic assignments.
const RULES = [
  // PEM private key blocks
  [/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g, () => PRIVATE_KEY_MARK],
  // If a log was already cut at either end, discard the incomplete block.
  [/-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----[\s\S]*$/g, () => PRIVATE_KEY_MARK],
  [/^[\s\S]*?-----END [A-Z0-9 ]*PRIVATE KEY-----/g, () => PRIVATE_KEY_MARK],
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
  [/\b\d{8,10}:AA[A-Za-z0-9_-]{30,}/g, REDACTED], // Telegram bot token
  [/\b[MN][A-Za-z\d_-]{23,25}\.[A-Za-z\d_-]{6}\.[A-Za-z\d_-]{27,}/g, REDACTED], // Discord bot token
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
  }],
];

function isHarmlessValue(v) {
  if (!v) return true;
  if (v === REDACTED || v.includes(REDACTED)) return true;
  // references and placeholders are fine to keep
  if (/^\$\{?[A-Za-z_][A-Za-z0-9_]*\}?$/.test(v)) return true; // $VAR / ${VAR}
  if (/^\$\(.*\)$/.test(v)) return true; // $(bw get password ...)
  if (/^<[^>]*>$/.test(v)) return true; // <placeholder>
  if (/^(true|false|null|none|undefined|required|optional|string|number|boolean|\*+|x+|\.\.\.|…)$/i.test(v)) return true;
  if (/^(env|process\.env|os\.environ)\b/.test(v)) return true;
  if (v.length < 4) return true;
  return false;
}

/** Redact secrets from a string. Returns the redacted string. */
export function redact(text) {
  if (typeof text !== "string" || !text) return text;
  let out = text;
  for (const [re, rep] of RULES) out = out.replace(re, rep);
  return out;
}

/** Recursively redact all strings in a JSON-like value. */
export function redactDeep(value) {
  if (typeof value === "string") return redact(value);
  if (Array.isArray(value)) return value.map(redactDeep);
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = redactDeep(v);
    return out;
  }
  return value;
}
