import type { Env } from "./env.ts";
import { b64url, b64urlDecode, hkdfKey } from "./util.ts";

export interface Settings {
  llm_base_url: string;
  llm_model: string;
  llm_api_key: string; // decrypted; "" when unset or undecryptable
  llm_api_key_set: boolean;
  llm_api_key_broken: boolean;
  auto_apply_notes: boolean;
  auto_apply_sessions: boolean;
  card_max_chars: number;
  card_language: string;
}

export const DEFAULTS = {
  llm_base_url: "https://api.deepseek.com/v1",
  llm_model: "deepseek-chat",
  auto_apply_notes: true,
  auto_apply_sessions: false,
  card_max_chars: 2500,
  card_language: "简体中文",
};

async function encrypt(env: Env, plain: string): Promise<string> {
  const key = await hkdfKey(env.ADMIN_PASSCODE, "settings-encryption", "AES-GCM");
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(plain));
  return `v1.${b64url(iv)}.${b64url(ct)}`;
}

async function decrypt(env: Env, stored: string): Promise<string | null> {
  try {
    const [v, iv, ct] = stored.split(".");
    if (v !== "v1") return null;
    const key = await hkdfKey(env.ADMIN_PASSCODE, "settings-encryption", "AES-GCM");
    const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv: b64urlDecode(iv) }, key, b64urlDecode(ct));
    return new TextDecoder().decode(pt);
  } catch {
    return null;
  }
}

export async function loadSettings(env: Env): Promise<Settings> {
  const { results } = await env.DB.prepare("SELECT key, value FROM settings").all<{ key: string; value: string }>();
  const m = new Map(results.map((r) => [r.key, r.value]));
  const encKey = m.get("llm_api_key_enc") || "";
  const apiKey = encKey ? await decrypt(env, encKey) : "";
  return {
    llm_base_url: m.get("llm_base_url") || DEFAULTS.llm_base_url,
    llm_model: m.get("llm_model") || DEFAULTS.llm_model,
    llm_api_key: apiKey || "",
    llm_api_key_set: !!encKey && apiKey !== null,
    llm_api_key_broken: !!encKey && apiKey === null,
    auto_apply_notes: (m.get("auto_apply_notes") ?? String(DEFAULTS.auto_apply_notes)) === "true",
    auto_apply_sessions: (m.get("auto_apply_sessions") ?? String(DEFAULTS.auto_apply_sessions)) === "true",
    card_max_chars: Number(m.get("card_max_chars") || DEFAULTS.card_max_chars) || DEFAULTS.card_max_chars,
    card_language: m.get("card_language") || DEFAULTS.card_language,
  };
}

export function publicSettings(s: Settings) {
  const { llm_api_key, ...rest } = s;
  return { ...rest, llm_api_key_hint: llm_api_key ? `${llm_api_key.slice(0, 3)}…${llm_api_key.slice(-4)}` : "" };
}

export async function saveSettings(env: Env, patch: Record<string, unknown>): Promise<void> {
  const stmts: D1PreparedStatement[] = [];
  const put = (k: string, v: string) =>
    stmts.push(env.DB.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(k, v));
  if (typeof patch.llm_base_url === "string" && patch.llm_base_url.trim()) {
    const url = patch.llm_base_url.trim().replace(/\/+$/, "");
    if (!/^https?:\/\//.test(url)) throw new Error("接口地址必须以 http:// 或 https:// 开头");
    put("llm_base_url", url);
  }
  if (typeof patch.llm_model === "string" && patch.llm_model.trim()) put("llm_model", patch.llm_model.trim());
  if (typeof patch.llm_api_key === "string" && patch.llm_api_key.trim()) put("llm_api_key_enc", await encrypt(env, patch.llm_api_key.trim()));
  if (typeof patch.auto_apply_notes === "boolean") put("auto_apply_notes", String(patch.auto_apply_notes));
  if (typeof patch.auto_apply_sessions === "boolean") put("auto_apply_sessions", String(patch.auto_apply_sessions));
  if (patch.card_max_chars !== undefined) {
    const n = Math.round(Number(patch.card_max_chars));
    if (!(n >= 500 && n <= 20000)) throw new Error("单份档案字数上限需在 500 到 20000 之间");
    put("card_max_chars", String(n));
  }
  if (typeof patch.card_language === "string" && patch.card_language.trim()) put("card_language", patch.card_language.trim().slice(0, 40));
  if (stmts.length) await env.DB.batch(stmts);
}

/** Write raw settings rows (internal flags such as setup progress). */
export async function putFlags(env: Env, flags: Record<string, string>): Promise<void> {
  const stmts = Object.entries(flags).map(([k, v]) =>
    env.DB.prepare("INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value").bind(k, v),
  );
  if (stmts.length) await env.DB.batch(stmts);
}

/**
 * Onboarding checklist state, derived from real activity:
 * model = a model test (or an inbox item) succeeded with the current settings;
 * computer = a device token has been used at least once; phone = an OAuth client has called /mcp.
 */
export async function setupState(env: Env, s: Settings) {
  const { results } = await env.DB.prepare(
    "SELECT key, value FROM settings WHERE key IN ('llm_ok_at','oauth_seen_at','setup_phone_skipped','setup_dismissed')",
  ).all<{ key: string; value: string }>();
  const m = new Map(results.map((r) => [r.key, r.value]));
  let modelOk = !!m.get("llm_ok_at");
  // Instances set up before this flag existed: a processed inbox item proves the model works.
  if (!m.has("llm_ok_at") && s.llm_api_key_set) modelOk = !!(await env.DB.prepare("SELECT 1 AS x FROM inbox WHERE status='done' LIMIT 1").first());
  const dev = await env.DB.prepare(
    "SELECT name FROM devices WHERE revoked_at IS NULL AND last_seen_at IS NOT NULL ORDER BY last_seen_at DESC LIMIT 1",
  ).first<{ name: string }>();
  const model = { done: s.llm_api_key_set && modelOk, key_set: s.llm_api_key_set, model: s.llm_model };
  const computer = { done: !!dev, name: dev?.name || "" };
  const phone = { done: !!m.get("oauth_seen_at"), skipped: m.get("setup_phone_skipped") === "true" };
  return { model, computer, phone, complete: model.done && computer.done && (phone.done || phone.skipped), dismissed: m.get("setup_dismissed") === "true" };
}
