import type { Env } from "./env.ts";
import { b64url, b64urlDecode, clientIp, hkdfKey, nowIso, randomToken, safeEqual, sha256Hex } from "./util.ts";

const COOKIE = "cc_session";
const SESSION_DAYS = 30;
const MAX_FAILURES = 10; // per 10 minutes, across all IPs
const enc = new TextEncoder();

export function passcodeConfigured(env: Env): boolean {
  return typeof env.ADMIN_PASSCODE === "string" && env.ADMIN_PASSCODE.length >= 8;
}

export async function tooManyFailures(env: Env): Promise<boolean> {
  const since = new Date(Date.now() - 10 * 60_000).toISOString();
  const r = await env.DB.prepare("SELECT COUNT(*) AS n FROM login_failures WHERE created_at > ?").bind(since).first<{ n: number }>();
  return (r?.n ?? 0) >= MAX_FAILURES;
}

/** Verify the owner passcode with a global failure limit. */
export async function checkPasscode(env: Env, req: Request, passcode: string): Promise<"ok" | "wrong" | "locked"> {
  if (!passcodeConfigured(env)) return "wrong";
  if (await tooManyFailures(env)) return "locked";
  if (await safeEqual(String(passcode || ""), env.ADMIN_PASSCODE)) return "ok";
  const ts = nowIso();
  await env.DB.batch([
    env.DB.prepare("INSERT INTO login_failures (ip, created_at) VALUES (?, ?)").bind(clientIp(req), ts),
    env.DB.prepare("DELETE FROM login_failures WHERE created_at < ?").bind(new Date(Date.now() - 86400_000).toISOString()),
  ]);
  return "wrong";
}

async function sign(env: Env, payload: string): Promise<string> {
  const key = await hkdfKey(env.ADMIN_PASSCODE, "session-cookie", "HMAC");
  return b64url(await crypto.subtle.sign("HMAC", key, enc.encode(payload)));
}

export async function sessionCookie(env: Env, req: Request): Promise<string> {
  const exp = Date.now() + SESSION_DAYS * 86400_000;
  const payload = `${exp}.${randomToken(9)}`;
  const value = `${payload}.${await sign(env, payload)}`;
  const secure = new URL(req.url).protocol === "https:" ? "; Secure" : "";
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_DAYS * 86400}${secure}`;
}

export function clearSessionCookie(): string {
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`;
}

export async function hasSession(env: Env, req: Request): Promise<boolean> {
  if (!passcodeConfigured(env)) return false;
  const cookie = req.headers.get("cookie") || "";
  const m = cookie.match(new RegExp(`(?:^|;\\s*)${COOKIE}=([^;]+)`));
  if (!m) return false;
  const parts = m[1].split(".");
  if (parts.length !== 3) return false;
  const [exp, nonce, sig] = parts;
  if (!(Number(exp) > Date.now())) return false;
  try {
    const key = await hkdfKey(env.ADMIN_PASSCODE, "session-cookie", "HMAC");
    return await crypto.subtle.verify("HMAC", key, b64urlDecode(sig), enc.encode(`${exp}.${nonce}`));
  } catch {
    return false;
  }
}

/** Reject cross-site state-changing requests from browsers. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return true; // non-browser clients
  return origin === new URL(req.url).origin;
}

// ---------- device tokens ----------

export interface Device {
  id: string;
  name: string;
  token_hint: string;
  created_at: string;
  last_seen_at: string | null;
  revoked_at: string | null;
}

export async function createDevice(env: Env, name: string): Promise<{ device: Device; token: string }> {
  const token = `cc_${randomToken(32)}`;
  const id = randomToken(9);
  const device: Device = {
    id,
    name: name.trim().slice(0, 60) || "未命名设备",
    token_hint: `${token.slice(0, 7)}…${token.slice(-4)}`,
    created_at: nowIso(),
    last_seen_at: null,
    revoked_at: null,
  };
  await env.DB.prepare("INSERT INTO devices (id, name, token_hash, token_hint, created_at) VALUES (?,?,?,?,?)")
    .bind(device.id, device.name, await sha256Hex(token), device.token_hint, device.created_at)
    .run();
  return { device, token };
}

export async function listDevices(env: Env): Promise<Device[]> {
  const { results } = await env.DB.prepare(
    "SELECT id, name, token_hint, created_at, last_seen_at, revoked_at FROM devices ORDER BY created_at DESC",
  ).all<Device>();
  return results;
}

export async function revokeDevice(env: Env, id: string): Promise<boolean> {
  const r = await env.DB.prepare("UPDATE devices SET revoked_at=? WHERE id=? AND revoked_at IS NULL").bind(nowIso(), id).run();
  return (r.meta?.changes ?? 0) > 0;
}

export async function deviceFromToken(env: Env, token: string): Promise<Device | null> {
  if (!token || !token.startsWith("cc_")) return null;
  const hash = await sha256Hex(token);
  const d = await env.DB.prepare(
    "SELECT id, name, token_hint, created_at, last_seen_at, revoked_at FROM devices WHERE token_hash=? AND revoked_at IS NULL",
  )
    .bind(hash)
    .first<Device>();
  if (!d) return null;
  // update last_seen at most every 10 minutes
  if (!d.last_seen_at || Date.now() - Date.parse(d.last_seen_at) > 600_000) {
    await env.DB.prepare("UPDATE devices SET last_seen_at=? WHERE id=?").bind(nowIso(), d.id).run();
  }
  return d;
}

export function bearer(req: Request): string {
  const h = req.headers.get("authorization") || "";
  const m = h.match(/^Bearer\s+(.+)$/i);
  return m ? m[1].trim() : "";
}
