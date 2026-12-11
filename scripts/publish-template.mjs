// Publish only the committed template tree. The template remains a separate
// history; an intervening push is a conflict rather than a reason to force.
import { fileURLToPath } from "node:url";
import { execFileSync } from "node:child_process";

const root = fileURLToPath(new URL("..", import.meta.url));
const repo = "itsmaige/contextcards-template";
const remote = "https://github.com/" + repo + ".git";
const git = (...args) => execFileSync("git", args, { cwd: root, encoding: "utf8" }).trim();
execFileSync(process.execPath, ["scripts/build.mjs"], { cwd: root, stdio: "inherit" });
if (git("status", "--porcelain")) throw new Error("请先提交源码与生成文件。");
const meta = JSON.parse(execFileSync("gh", ["api", "repos/" + repo], { encoding: "utf8" }));
if (!meta.is_template || meta.private || meta.default_branch !== "main") throw new Error("模板仓库状态不符。");
git("fetch", "--quiet", "--no-tags", remote, "refs/heads/main");
const parent = git("rev-parse", "FETCH_HEAD");
const tree = git("rev-parse", "HEAD:template");
if (git("rev-parse", parent + "^{tree}") !== tree) {
  const commit = git("commit-tree", tree, "-p", parent, "-m", "ContextCards 档案库模板 " + git("rev-parse", "--short", "HEAD"));
  git("push", remote, commit + ":refs/heads/main");
}
console.log("published " + repo + " " + tree);
