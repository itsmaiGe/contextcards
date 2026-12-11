// Update the installed copy of ctx (~/.contextcards/app) from the connected server.
import fs from "node:fs";
import path from "node:path";
import { appDir } from "./paths.mjs";

export const installedDir = () => path.join(appDir(), "app");

export async function fetchBundle(server) {
  const res = await fetch(`${server}/cli/bundle.json`, { signal: AbortSignal.timeout(30_000) });
  if (!res.ok) throw new Error(`下载失败（服务器返回 ${res.status}）`);
  const b = await res.json();
  if (!b?.version || !b?.files?.["src/cli.mjs"]) throw new Error("服务器返回的内容不完整");
  return b;
}

export function writeBundle(b, dest = installedDir()) {
  const staging = `${dest}.new-${process.pid}`;
  fs.rmSync(staging, { recursive: true, force: true });
  for (const [rel, text] of Object.entries(b.files)) {
    if (!/^src\/[a-z0-9_\/.-]+\.mjs$/i.test(rel) || rel.includes("..")) throw new Error(`文件名不合法：${rel}`);
    const f = path.join(staging, rel);
    fs.mkdirSync(path.dirname(f), { recursive: true, mode: 0o700 });
    fs.writeFileSync(f, text);
  }
  fs.writeFileSync(path.join(staging, "package.json"), JSON.stringify({ type: "module", version: b.version }) + "\n");
  fs.rmSync(path.join(dest, "src"), { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true, mode: 0o700 });
  fs.renameSync(path.join(staging, "src"), path.join(dest, "src"));
  fs.renameSync(path.join(staging, "package.json"), path.join(dest, "package.json"));
  fs.rmSync(staging, { recursive: true, force: true });
}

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
