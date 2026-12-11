import type { OAuthHelpers } from "@cloudflare/workers-oauth-provider";

export interface Env {
  DB: D1Database;
  OAUTH_KV: KVNamespace;
  /** Owner passcode. Set with `wrangler secret put ADMIN_PASSCODE`. */
  ADMIN_PASSCODE: string;
  /** Optional canonical public URL, e.g. https://ctx.example.com (no trailing slash). */
  PUBLIC_URL?: string;
  /** Injected by OAuthProvider for non-API routes. */
  OAUTH_PROVIDER: OAuthHelpers;
}

export const CATEGORIES = ["infra", "projects", "prefs"] as const;
export type Category = (typeof CATEGORIES)[number];

export const CATEGORY_LABELS: Record<Category, string> = {
  infra: "设备与服务器",
  projects: "项目",
  prefs: "偏好与习惯",
};
