// GitHub Action entry point (bundled to dist/action.mjs).
import fs from "node:fs";
import { makeApi } from "./github.mjs";
import { pickModel, runAction } from "./organize.mjs";
import { listInbox, readConfig } from "./repo.mjs";

const input = (name) => (process.env[`INPUT_${name.replace(/ /g, "_").toUpperCase()}`] || "").trim();

async function main() {
  const dir = process.env.GITHUB_WORKSPACE || process.cwd();
  const token = input("github-token");
  const apiKey = input("api-key");
  const api = makeApi(token);
  const repo = process.env.GITHUB_REPOSITORY;
  const meta = await api("GET", "/repos/" + repo);
  if (meta?.private !== true || (meta.visibility && meta.visibility !== "private") || meta.default_branch !== "main" || String(meta.id) !== process.env.GITHUB_REPOSITORY_ID) {
    throw new Error("无法确认档案库为私有且默认分支为 main，已停止。");
  }
  const config = readConfig(dir);
  if (!apiKey && !config.model.revision && input("task") !== "test" && !listInbox(dir).length) {
    console.log("等待首次设置模型。");
    return;
  }
  let payload = {};
  try {
    payload = JSON.parse(fs.readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"));
  } catch {}
  await runAction({
    dir,
    repo: process.env.GITHUB_REPOSITORY,
    task: input("task") || "organize",
    event: process.env.GITHUB_EVENT_NAME,
    payload,
    config,
    model: pickModel(config, apiKey),
    api,
  });
}

main().catch((e) => {
  console.log(`::error::${String(e.message || e).replace(/\r?\n/g, " ")}`);
  process.exit(1);
});
