import { fileURLToPath } from "node:url";
// Publish a release: tag vX.Y.Z, move the v1 tag (used by `uses: itsmaige/contextcards@v1`),
// and upload dist/ctx.mjs (downloaded by install.sh and `ctx update`).
//   node scripts/release.mjs
import { execFileSync } from "node:child_process";
import fs from "node:fs";

const root = fileURLToPath(new URL("..", import.meta.url));
const run = (cmd, args) => execFileSync(cmd, args, { cwd: root, stdio: "inherit" });
const out = (cmd, args) => execFileSync(cmd, args, { cwd: root, encoding: "utf8" }).trim();
const { version } = JSON.parse(fs.readFileSync(`${root}package.json`, "utf8"));
const major = `v${version.split(".")[0]}`;

run("node", ["scripts/build.mjs"]);
if (out("git", ["status", "--porcelain"])) throw new Error("工作区有未提交的改动（含构建产物），先提交再发布。");
if (out("git", ["branch", "--show-current"]) !== "main") throw new Error("请从 main 发布。");
const tag = "v" + version;
const prior = out("git", ["ls-remote", "--refs", "origin", "refs/tags/" + major]).split("\t")[0];
if (out("git", ["ls-remote", "--refs", "origin", "refs/tags/" + tag]) || out("git", ["tag", "-l", tag])) {
  throw new Error("版本标签已存在，拒绝覆盖：" + tag);
}
run("git", ["push", "--atomic", "--force-with-lease=refs/tags/" + major + ":" + prior, "origin",
  "main", "HEAD:refs/tags/" + tag, "HEAD:refs/tags/" + major]);
run("git", ["tag", tag]);
run("git", ["tag", "-f", major]);
const notes = "docs/" + version + ".md";
const noteArgs = fs.existsSync(root + notes) ? ["--notes-file", notes] : ["--notes", "ContextCards " + version];
run("gh", ["release", "create", tag, "--verify-tag", "dist/ctx.mjs", "--title", tag, ...noteArgs, "--latest"]);
console.log("released " + tag + " (" + major + " → " + out("git", ["rev-parse", "--short", "HEAD"]) + ")");
