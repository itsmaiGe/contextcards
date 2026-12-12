// Local checkout helpers: read cards, devices, status; run git.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { CONFIG_PATH, DEVICES_DIR, INBOX_DIR, INDEX_PATH, STATUS_PATH, cardPath, normalizeSlug, parseCard, parseConfig, serializeCard } from "../shared/cards.mjs";

export const BOT = { name: "github-actions[bot]", email: "41898282+github-actions[bot]@users.noreply.github.com" };

export function git(dir, args, { input, env, trim = true } = {}) {
  const out = execFileSync("git", args, {
    cwd: dir,
    input,
    env: { ...process.env, ...env },
    encoding: "utf8",
    stdio: ["pipe", "pipe", "pipe"],
    maxBuffer: 64 * 1024 * 1024,
  });
  return trim ? out.trim() : out;
}

const read = (dir, rel) => {
  try {
    return fs.readFileSync(path.join(dir, rel), "utf8");
  } catch {
    return null;
  }
};

export function readConfig(dir) {
  return parseConfig(read(dir, CONFIG_PATH));
}

export function readJson(dir, rel, fallback) {
  const t = read(dir, rel);
  if (t == null) return fallback;
  try {
    return JSON.parse(t);
  } catch {
    return fallback;
  }
}

export function writeFile(dir, rel, text) {
  const f = path.join(dir, rel);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, text);
}

export function removeFile(dir, rel) {
  fs.rmSync(path.join(dir, rel), { force: true });
}

export function readCard(dir, slug) {
  const t = read(dir, cardPath(slug));
  return t == null ? null : parseCard(t, slug);
}

export function writeCard(dir, card) {
  writeFile(dir, cardPath(card.slug), serializeCard(card));
}

function walk(dir, base = dir, out = []) {
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const f = path.join(dir, e.name);
    if (e.isDirectory()) walk(f, base, out);
    else out.push(path.relative(base, f).split(path.sep).join("/"));
  }
  return out;
}

/** All cards in the checkout, sorted by slug. */
export function listCards(dir) {
  const out = [];
  for (const rel of walk(path.join(dir, "cards"))) {
    if (!rel.endsWith(".md")) continue;
    const slug = normalizeSlug(rel);
    if (!slug || `${slug}.md` !== rel) continue;
    const c = readCard(dir, slug);
    if (c) out.push(c);
  }
  return out.sort((a, b) => a.slug.localeCompare(b.slug));
}

export function buildIndex(cards) {
  return {
    cards: cards.map((c) => ({ slug: c.slug, title: c.title, summary: c.summary, tags: c.tags, updated: c.updated })),
  };
}

export function listInbox(dir) {
  return walk(path.join(dir, INBOX_DIR))
    .filter((rel) => rel.endsWith(".json") && !rel.includes("/"))
    .sort()
    .map((rel) => `${INBOX_DIR}/${rel}`);
}

export function listFailed(dir) {
  return walk(path.join(dir, INBOX_DIR, "failed")).filter((r) => r.endsWith(".json"));
}

export function listDevices(dir) {
  return walk(path.join(dir, DEVICES_DIR))
    .filter((r) => r.endsWith(".json"))
    .map((r) => readJson(dir, `${DEVICES_DIR}/${r}`, null))
    .filter(Boolean)
    .sort((a, b) => String(a.name).localeCompare(String(b.name)));
}

export const readStatus = (dir) => readJson(dir, STATUS_PATH, {});
export const writeStatus = (dir, s) => writeFile(dir, STATUS_PATH, JSON.stringify(s, null, 2) + "\n");
export const writeIndex = (dir, idx) => writeFile(dir, INDEX_PATH, JSON.stringify(idx, null, 2) + "\n");

export function hasChanges(dir) {
  return git(dir, ["status", "--porcelain"]).length > 0;
}

export function commitAll(dir, message) {
  git(dir, ["add", "-A"]);
  if (!git(dir, ["status", "--porcelain"])) return false;
  git(dir, ["-c", `user.name=${BOT.name}`, "-c", `user.email=${BOT.email}`, "commit", "-q", "-m", message]);
  return true;
}

/** Push the current branch to main; on rejection rebase onto the remote and retry. */
export function pushMain(dir, branch = "main") {
  for (let i = 0; i < 4; i++) {
    try {
      git(dir, ["push", "-q", "origin", `HEAD:refs/heads/${branch}`]);
      return;
    } catch (e) {
      if (i === 3) throw e;
      git(dir, ["-c", `user.name=${BOT.name}`, "-c", `user.email=${BOT.email}`, "pull", "-q", "--rebase", "origin", branch]);
    }
  }
}

/** Create a commit on top of `parent` with the given card changes, without touching the work tree. */
export function commitOnTop(dir, parent, changes, message) {
  const idx = path.join(os.tmpdir(), `cc-index-${process.pid}-${Math.random().toString(36).slice(2)}`);
  const env = {
    GIT_INDEX_FILE: idx,
    GIT_AUTHOR_NAME: BOT.name,
    GIT_AUTHOR_EMAIL: BOT.email,
    GIT_COMMITTER_NAME: BOT.name,
    GIT_COMMITTER_EMAIL: BOT.email,
  };
  try {
    git(dir, ["read-tree", parent], { env });
    for (const c of changes) {
      const rel = cardPath(c.slug);
      if (c.action === "delete") {
        git(dir, ["update-index", "--force-remove", rel], { env });
        continue;
      }
      const sha = git(dir, ["hash-object", "-w", "--stdin"], { input: serializeCard(c.card), env });
      git(dir, ["update-index", "--add", "--cacheinfo", `100644,${sha},${rel}`], { env });
    }
    const tree = git(dir, ["write-tree"], { env });
    return git(dir, ["commit-tree", tree, "-p", parent, "-m", message], { env });
  } finally {
    fs.rmSync(idx, { force: true });
  }
}
