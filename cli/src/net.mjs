// Network helpers: optional HTTP proxy and a friendly reachability check.
import { spawnSync } from "node:child_process";

export function envProxy() {
  const e = process.env;
  return e.HTTPS_PROXY || e.https_proxy || e.HTTP_PROXY || e.http_proxy || "";
}

function nodeSupportsEnvProxy() {
  const [maj, min] = process.versions.node.split(".").map(Number);
  return maj >= 24 || (maj === 22 && min >= 21);
}

/**
 * Node's fetch ignores proxies unless NODE_USE_ENV_PROXY=1 is set at startup.
 * When a proxy is wanted, re-run this command once with that switch and the proxy variables.
 */
export function reexecWithProxy(proxy) {
  if (!proxy || proxy === "off" || process.env.NODE_USE_ENV_PROXY === "1") return;
  if (!/^https?:\/\//.test(proxy)) {
    console.error(`代理地址需要以 http:// 开头，例如 http://127.0.0.1:7890（收到：${proxy}）`);
    process.exit(1);
  }
  if (!nodeSupportsEnvProxy()) {
    console.error(`当前 Node.js ${process.versions.node} 不支持代理设置，需要 22.21 或 24 以上版本；也可以改用代理软件的 TUN / 全局模式。`);
    return;
  }
  const env = { ...process.env, NODE_USE_ENV_PROXY: "1", HTTPS_PROXY: proxy, HTTP_PROXY: proxy };
  const r = spawnSync(process.execPath, process.argv.slice(1), { stdio: "inherit", env });
  process.exit(r.status ?? 1);
}

function hint(server) {
  const lines = [];
  if (/\.workers\.dev$/i.test(new URL(server).hostname)) {
    lines.push("在中国大陆，*.workers.dev 地址经常无法直连。可以：");
    lines.push("  1. 打开代理软件的 TUN / 全局模式后重试；");
    lines.push("  2. 或指定代理：在命令末尾加 --proxy http://127.0.0.1:7890（端口按你的代理软件填写）；");
    lines.push("  3. 或在 Cloudflare 后台给 Worker 绑定自己的域名，然后改用新地址（见项目说明「绑定自己的域名」）。");
  } else {
    lines.push("请检查：地址是否写对、这台电脑能否用浏览器打开它；需要代理时在命令末尾加 --proxy http://127.0.0.1:7890。");
  }
  return lines.join("\n");
}

/** Check that the server is reachable and the token is valid. Throws an Error with a readable message. */
export async function checkServer(server, token) {
  let res;
  try {
    res = await fetch(`${server}/api/health`, { signal: AbortSignal.timeout(15_000) });
  } catch (e) {
    const why = e.name === "TimeoutError" ? "15 秒内没有响应" : e.cause?.code || e.cause?.errors?.[0]?.code || e.cause?.message || e.message;
    throw new Error(`连不上 ${server}（${why}）。\n${hint(server)}`);
  }
  const health = await res.json().catch(() => null);
  if (!res.ok || !health?.ok) throw new Error(`${server} 能打开，但不是 ContextCards 服务器（返回 ${res.status}）。请确认地址。`);
  if (!token) return { health };
  const w = await fetch(`${server}/api/whoami`, { headers: { authorization: `Bearer ${token}` }, signal: AbortSignal.timeout(15_000) });
  const who = await w.json().catch(() => ({}));
  if (w.status === 401) throw new Error("令牌无效或已作废。请在网页面板「设备与连接」里重新生成连接命令。");
  if (!w.ok) throw new Error(who.error || `服务器返回 ${w.status}`);
  return { health, who };
}
