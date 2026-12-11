// GitHub Action entry point (bundled to dist/action.mjs).
import fs from "node:fs";
import { makeApi } from "./github.mjs";
import { pickModel, runAction } from "./organize.mjs";
import { readConfig } from "./repo.mjs";

const input = (name) => (process.env[`INPUT_${name.replace(/ /g, "_").toUpperCase()}`] || "").trim();

async function main() {
  const dir = process.env.GITHUB_WORKSPACE || process.cwd();
  const token = input("github-token");
  const apiKey = input("api-key");
  const config = readConfig(dir);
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
    model: pickModel(config, apiKey, token),
    api: makeApi(token),
  });
}

main().catch((e) => {
  console.log(`::error::${String(e.message || e).replace(/\r?\n/g, " ")}`);
  process.exit(1);
});
