import { AuthorizationError, type ConsentDescription } from "@cloudflare/workers-oauth-provider";
import type { Env } from "./env.ts";
import { checkPasscode } from "./auth.ts";
import { escapeHtml } from "./util.ts";
import { BASE_CSS, FAVICON, logoSvg } from "./ui.ts";

function page(title: string, inner: string): string {
  return `<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title><link rel="icon" href="${FAVICON}"><style>${BASE_CSS}
body{min-height:100vh;display:flex;align-items:center;justify-content:center;padding:24px;background:
radial-gradient(600px 400px at 15% 10%,color-mix(in srgb,var(--blue) 14%,transparent),transparent 70%),
radial-gradient(500px 380px at 88% 18%,color-mix(in srgb,var(--violet) 14%,transparent),transparent 70%),
radial-gradient(600px 420px at 70% 100%,color-mix(in srgb,var(--orange) 12%,transparent),transparent 70%),var(--page)}
main{width:100%;max-width:440px;background:var(--surface);border:1px solid var(--line);border-radius:28px;box-shadow:var(--shadow-lg);padding:32px 30px 28px}
.logo{margin:0 0 18px}
h1{font-size:19px;line-height:1.4;margin:0 0 12px} p{color:var(--fg-2);font-size:13.5px;line-height:1.7;margin:0 0 10px}
form{margin-top:20px}
input[type=password]{height:46px;border-radius:999px;padding:0 18px;margin:0 0 16px}
.row{display:flex;gap:10px}.row button{flex:1;height:44px}
</style></head><body><main>${logoSvg(48, "op")}${inner}</main></body></html>`;
}

function consentPage(d: ConsentDescription, handle: string, error = ""): string {
  const name = escapeHtml(d.clientName);
  return page(
    `授权 ${d.clientName}`,
    `<h1>允许「${name}」读取和提交你的档案？</h1>
<p>${d.clientDomain ? `发布方：<strong>${escapeHtml(d.clientDomain)}</strong>。` : "这个应用的名称由它自己填写，未经验证。"}
授权后令牌会发送到 <strong>${escapeHtml(d.redirectHost)}</strong>。</p>
${d.redirectIsLoopback ? "<p><strong>令牌会发给你电脑上的本地程序。</strong>只有你刚刚在本机发起了连接时才继续。</p>" : ""}
${error ? `<p class="err">${escapeHtml(error)}</p>` : ""}
<form method="post">
<input type="hidden" name="handle" value="${escapeHtml(handle)}">
<label>管理口令<input type="password" name="passcode" autocomplete="current-password" autofocus required></label>
<div class="row"><button class="primary" name="decision" value="approve">允许</button><button name="decision" value="deny" formnovalidate>拒绝</button></div>
</form>`,
  );
}

function html(body: string, status = 200, headers?: Headers): Response {
  const h = headers ?? new Headers();
  h.set("content-type", "text/html; charset=utf-8");
  h.set("cache-control", "no-store");
  return new Response(body, { status, headers: h });
}

function errorPage(message: string): Response {
  return html(page("授权失败", `<h1>授权失败</h1><p>${escapeHtml(message)}</p><p>请回到原应用重新发起连接。</p>`), 400);
}

export async function handleAuthorize(req: Request, env: Env): Promise<Response> {
  const oauth = env.OAUTH_PROVIDER;
  try {
    if (req.method === "GET") {
      const authReq = await oauth.parseAuthRequest(req);
      const details = await oauth.describeConsent(authReq);
      const consent = await oauth.beginConsent(authReq);
      return html(consentPage(details, consent.handle), 200, consent.headers);
    }
    if (req.method === "POST") {
      const form = await req.formData();
      const handle = String(form.get("handle") || "");
      if (form.get("decision") !== "approve") {
        const denied = await oauth.denyConsent(req, handle);
        return new Response(null, { status: 302, headers: denied.headers });
      }
      const verdict = await checkPasscode(env, req, String(form.get("passcode") || ""));
      if (verdict !== "ok") {
        if (verdict === "locked") return html(page("失败次数太多", `<h1>失败次数太多</h1><p>请 10 分钟后回到原应用重新发起连接。</p>`), 429);
        return html(
          page(
            "口令不对",
            `<h1>口令不对，请再输入一次</h1>
<form method="post"><input type="hidden" name="handle" value="${escapeHtml(handle)}">
<label>管理口令<input type="password" name="passcode" autocomplete="current-password" autofocus required></label>
<div class="row"><button class="primary" name="decision" value="approve">允许</button><button name="decision" value="deny" formnovalidate>拒绝</button></div></form>`,
          ),
          401,
        );
      }
      const approved = await oauth.approveConsent(req, handle, {});
      const { redirectTo } = await oauth.completeAuthorization({
        request: approved.request,
        userId: "owner",
        metadata: { label: "owner" },
        scope: approved.request.scope,
        props: { via: "oauth" },
      });
      approved.headers.set("Location", redirectTo);
      return new Response(null, { status: 302, headers: approved.headers });
    }
    return new Response("Method not allowed", { status: 405 });
  } catch (e) {
    if (e instanceof AuthorizationError) {
      if (e.redirectTo) return Response.redirect(e.redirectTo, 302);
      return errorPage(e.description || e.message);
    }
    throw e;
  }
}
