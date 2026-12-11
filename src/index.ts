import { OAuthProvider } from "@cloudflare/workers-oauth-provider";
import type { Env } from "./env.ts";
import { handleApi } from "./api.ts";
import { deviceFromToken } from "./auth.ts";
import { handleMcp, type McpIdentity } from "./mcp.ts";
import { handleAuthorize } from "./oauth-page.ts";
import { processInbox } from "./processor.ts";
import { panelHtml } from "./ui.ts";
import { bundleResponse, installScript } from "./install.ts";
import { publicOrigin, randomToken } from "./util.ts";

async function app(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
  const url = new URL(request.url);
  const p = url.pathname;
  if (p.startsWith("/api/") || p === "/api") return handleApi(request, env, ctx);
  if (p === "/authorize") return handleAuthorize(request, env);
  if (p === "/install" || p === "/install.sh") {
    return new Response(installScript(url.origin), { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
  }
  if (p === "/cli/bundle.json") return bundleResponse();
  if (p === "/robots.txt") return new Response("User-agent: *\nDisallow: /\n", { headers: { "content-type": "text/plain" } });
  if (p === "/favicon.ico") return new Response(null, { status: 204 });
  if (p === "/" || p === "/index.html") {
    const nonce = randomToken(12);
    return new Response(panelHtml(nonce), {
      headers: {
        "content-type": "text/html; charset=utf-8",
        "cache-control": "no-store",
        "content-security-policy": `default-src 'self'; script-src 'nonce-${nonce}'; style-src 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'self'`,
        "x-frame-options": "DENY",
        "referrer-policy": "no-referrer",
        "x-content-type-options": "nosniff",
      },
    });
  }
  return new Response("Not found", { status: 404 });
}

function identity(props: any): McpIdentity {
  if (props?.via === "device") return { via: "device", deviceId: props.deviceId, deviceName: props.deviceName };
  return { via: "oauth", clientId: props?.clientId };
}

const providers = new Map<string, OAuthProvider<Env>>();

// Remember that a phone / web connector has used MCP once (onboarding checklist). One write per isolate at most.
let oauthSeen = false;
function markOauthSeen(env: Env, ctx: ExecutionContext, props: any): void {
  if (oauthSeen || props?.via === "device") return;
  oauthSeen = true;
  ctx.waitUntil(env.DB.prepare("INSERT OR IGNORE INTO settings (key, value) VALUES ('oauth_seen_at', ?)").bind(new Date().toISOString()).run().then(() => undefined, () => (oauthSeen = false)));
}

function providerFor(origin: string): OAuthProvider<Env> {
  let p = providers.get(origin);
  if (p) return p;
  const resource = `${origin}/mcp`;
  p = new OAuthProvider<Env>({
    apiRoute: "/mcp",
    apiHandler: {
      fetch: (req: Request, env: Env, ctx: ExecutionContext) => {
        markOauthSeen(env, ctx, (ctx as any).props);
        return handleMcp(req, env, ctx, identity((ctx as any).props));
      },
    } as any,
    defaultHandler: { fetch: app } as any,
    authorizeEndpoint: "/authorize",
    tokenEndpoint: "/oauth/token",
    clientRegistrationEndpoint: "/oauth/register",
    scopesSupported: ["cards"],
    resourceMetadata: { resource, authorization_servers: [origin], resource_name: "ContextCards" } as any,
    accessTokenTTL: 3600,
    refreshTokenTTL: 90 * 86400,
    refreshTokenIdleTTL: 30 * 86400,
    resolveExternalToken: async ({ token, env }) => {
      const d = await deviceFromToken(env, token);
      return d ? { props: { via: "device", deviceId: d.id, deviceName: d.name }, audience: resource } : null;
    },
  });
  providers.set(origin, p);
  return p;
}

export default {
  async fetch(request: Request, env: Env, ctx: ExecutionContext): Promise<Response> {
    return providerFor(publicOrigin(request, env.PUBLIC_URL)).fetch(request, env, ctx);
  },

  async scheduled(_event: ScheduledController, env: Env, ctx: ExecutionContext): Promise<void> {
    ctx.waitUntil(
      (async () => {
        await processInbox(env, { maxItems: 8, budgetMs: 8 * 60_000 });
        const cutoff = new Date(Date.now() - 30 * 86400_000).toISOString();
        await env.DB.batch([
          env.DB.prepare("DELETE FROM inbox WHERE status='done' AND updated_at < ?").bind(cutoff),
          env.DB.prepare("DELETE FROM proposals WHERE status != 'pending' AND resolved_at < ?").bind(cutoff),
        ]);
      })(),
    );
  },
} satisfies ExportedHandler<Env>;
