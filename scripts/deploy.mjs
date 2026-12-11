// Deploy the Worker and apply D1 migrations.
// Used by the Deploy to Cloudflare button (Workers Builds runs `npm run deploy`) and by `npm run setup`.
// Uses wrangler.deploy.jsonc when present (written by setup, git-ignored), otherwise wrangler.jsonc.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { writeBundle } from "./build-cli-bundle.mjs";

export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const wranglerBin = path.join(root, "node_modules", ".bin", "wrangler");

export function configFile() {
  const local = path.join(root, "wrangler.deploy.jsonc");
  return fs.existsSync(local) ? local : path.join(root, "wrangler.jsonc");
}

function wrangler(args, { quiet = false } = {}) {
  const r = spawnSync(wranglerBin, [...args, "--config", configFile()], { cwd: root, encoding: "utf8", env: { ...process.env, CI: "1" } });
  const out = `${r.stdout || ""}${r.stderr || ""}`;
  if (!quiet) process.stdout.write(out);
  if (r.status !== 0) {
    const err = new Error(`wrangler ${args[0]} 失败`);
    err.output = out;
    throw err;
  }
  return out;
}

export function deploy({ quiet = false } = {}) {
  writeBundle();
  const hasDbId = /"database_id"\s*:/.test(fs.readFileSync(configFile(), "utf8"));
  const migrate = () => wrangler(["d1", "migrations", "apply", "DB", "--remote"], { quiet });
  let out = "";
  if (hasDbId) {
    migrate();
    out = wrangler(["deploy"], { quiet });
  } else {
    // First deploy from the command line: wrangler creates the D1 database and KV namespace, then we migrate.
    out = wrangler(["deploy"], { quiet });
    migrate();
  }
  const url = out.match(/https:\/\/[a-z0-9.-]+\.workers\.dev/)?.[0] || "";
  return { url, output: out };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    deploy();
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
