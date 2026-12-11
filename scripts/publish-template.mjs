// Push template/ to the public template repository itsmaige/contextcards-template.
//   node scripts/publish-template.mjs
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const root = new URL("..", import.meta.url).pathname;
const REPO = "itsmaige/contextcards-template";
const run = (cmd, args, cwd = root) => execFileSync(cmd, args, { cwd, stdio: ["ignore", "inherit", "inherit"] });
const ok = (cmd, args) => {
  try {
    execFileSync(cmd, args, { stdio: "ignore" });
    return true;
  } catch {
    return false;
  }
};

run("node", ["scripts/build.mjs"]);
if (!ok("gh", ["repo", "view", REPO])) {
  run("gh", ["repo", "create", REPO, "--public", "--description", "ContextCards 档案库模板。用 Use this template 创建一个私有仓库。"]);
}
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "cc-template-"));
fs.cpSync(path.join(root, "template"), dir, { recursive: true });
run("git", ["init", "-q", "-b", "main"], dir);
run("git", ["add", "-A"], dir);
run("git", ["-c", "user.name=itsmaige", "-c", "user.email=itsmaige@users.noreply.github.com", "commit", "-q", "-m", "ContextCards 档案库模板"], dir);
run("git", ["push", "-q", "-f", `https://github.com/${REPO}.git`, "main"], dir);
run("gh", ["api", "-X", "PATCH", `repos/${REPO}`, "-F", "is_template=true", "--silent"]);
fs.rmSync(dir, { recursive: true, force: true });
console.log(`published ${REPO}`);
