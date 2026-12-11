// Self-update from the latest GitHub release of itsmaige/contextcards.
import fs from "node:fs";
import path from "node:path";
import { appDir, installedEntry } from "./paths.mjs";

export const RELEASES = () => process.env.CONTEXTCARDS_RELEASES || "https://api.github.com/repos/itsmaige/contextcards/releases/latest";

export async function latestRelease() {
  const res = await fetch(RELEASES(), { headers: { accept: "application/vnd.github+json", "user-agent": "contextcards-ctx" }, signal: AbortSignal.timeout(20_000) });
  if (!res.ok) throw new Error(`查询新版本失败（GitHub 返回 ${res.status}）`);
  const r = await res.json();
  const asset = (r.assets || []).find((a) => a.name === "ctx.mjs");
  if (!asset) throw new Error("最新版本里没有 ctx.mjs");
  return { version: String(r.tag_name || "").replace(/^v/, ""), url: asset.browser_download_url };
}

export async function installRelease(rel) {
  const res = await fetch(rel.url, { redirect: "follow", signal: AbortSignal.timeout(60_000) });
  if (!res.ok) throw new Error(`下载失败（${res.status}）`);
  const text = await res.text();
  if (!text.includes("ContextCards")) throw new Error("下载的内容不完整");
  const dest = installedEntry();
  fs.mkdirSync(path.dirname(dest), { recursive: true, mode: 0o700 });
  const tmp = `${dest}.new-${process.pid}`;
  fs.writeFileSync(tmp, text, { mode: 0o644 });
  fs.renameSync(tmp, dest);
  return dest;
}

const newer = (a, b) => {
  const pa = String(a).split(".").map(Number);
  const pb = String(b).split(".").map(Number);
  for (let i = 0; i < 3; i++) if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) > (pb[i] || 0);
  return false;
};
export { newer };

/** Links named ctx that point into our directory (created by the installer). */
export function launcherLinks(home) {
  const out = [];
  for (const d of [path.join(home, ".local", "bin"), "/opt/homebrew/bin", "/usr/local/bin"]) {
    const f = path.join(d, "ctx");
    try {
      if (fs.lstatSync(f).isSymbolicLink() && fs.readlinkSync(f).startsWith(appDir())) out.push(f);
    } catch {}
  }
  return out;
}
