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
