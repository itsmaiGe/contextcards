// Publish a release: tag vX.Y.Z, move the v1 tag (used by `uses: itsmaige/contextcards@v1`),
// and upload dist/ctx.mjs (downloaded by install.sh and `ctx update`).
//   node scripts/release.mjs
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const root = new URL("..", import.meta.url).pathname;
const run = (cmd, args) => execFileSync(cmd, args, { cwd: root, stdio: "inherit" });
const out = (cmd, args) => execFileSync(cmd, args, { cwd: root, encoding: "utf8" }).trim();
const { version } = JSON.parse(fs.readFileSync(`${root}package.json`, "utf8"));
const major = `v${version.split(".")[0]}`;

run("node", ["scripts/build.mjs"]);
if (out("git", ["status", "--porcelain"])) throw new Error("工作区有未提交的改动（含构建产物），先提交再发布。");
run("git", ["push", "origin", "main"]);
run("git", ["tag", "-f", `v${version}`]);
run("git", ["tag", "-f", major]);
run("git", ["push", "-f", "origin", `v${version}`, major]);
let exists = true;
try {
  out("gh", ["release", "view", `v${version}`]);
} catch {
  exists = false;
}
if (exists) run("gh", ["release", "upload", `v${version}`, "dist/ctx.mjs", "--clobber"]);
else run("gh", ["release", "create", `v${version}`, "dist/ctx.mjs", "--title", `v${version}`, "--notes", `ContextCards ${version}`, "--latest"]);
console.log(`released v${version} (${major} → ${out("git", ["rev-parse", "--short", "HEAD"])})`);
