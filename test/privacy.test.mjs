import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { boundModel, parseConfig, modelReady } from "../src/shared/cards.mjs";
import { checkTest, chatJson } from "../src/shared/llm.mjs";
import { dehydrate } from "../src/cli/dehydrate.mjs";
import { initCursors, collectOnce, isIgnored } from "../src/cli/collect.mjs";
import { prepareRepo } from "../src/cli/github.mjs";
import { submitNote, submitReview, getCards, flushOutbox, queued } from "../src/cli/archive.mjs";
import { scopeDir, outboxDir } from "../src/cli/paths.mjs";
import { loadState } from "../src/cli/config.mjs";
import { renderSection } from "../src/action/readme.mjs";

let dir, cfg, file;
const json = (x) => Response.json(x);
const repo = { id: 2, private: true, default_branch: "main", full_name: "me/demo" };
const user = { id: 1 };
const local = (fn) => vi.stubGlobal("fetch", vi.fn(async (url, options) => {
  const p = new URL(url).pathname;
  if (p === "/user") return json(user);
  if (p === "/repos/me/demo") return json(repo);
  return fn(p, options);
}));
const offline = () => vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
const append = (text, cwd) => {
  if (cwd) fs.appendFileSync(file, JSON.stringify({ type: "turn_context", payload: { cwd } }) + "\n");
  fs.appendFileSync(file, JSON.stringify({ type: "response_item", payload: { type: "message", role: "user", content: text } }) + "\n");
  fs.utimesSync(file, 1, 1);
};

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "cc-privacy-"));
  vi.stubEnv("CONTEXTCARDS_DIR", dir);
  vi.stubEnv("CODEX_HOME", dir);
  file = path.join(dir, "sessions", "sample.jsonl");
  fs.mkdirSync(path.dirname(file));
  cfg = { repo: "me/demo", repoId: 2, userId: 1, device: "demo", collect: { enabled: true, adapters: ["codex"], ignore: [] } };
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  fs.rmSync(dir, { recursive: true, force: true });
});

describe("private repository boundary", () => {
  it.each([{ private: false }, { private: undefined }, { visibility: "internal" }, { default_branch: "dev" }, { id: 7 }])("rejects unsafe metadata %o before writes", async (change) => {
    vi.stubGlobal("fetch", vi.fn(async (url) => json(url.endsWith("/user") ? user : { ...repo, ...change })));
    await expect(prepareRepo(cfg)).rejects.toThrow();
    await expect(submitNote(cfg, { content: "sample" })).rejects.toThrow();
    expect(fetch.mock.calls.every(([, options]) => options.method === "GET")).toBe(true);
  });
  it("requires stable IDs and matches the logged-in user", async () => {
    expect(() => scopeDir({})).toThrow();
    local(() => { throw new Error(); });
    await expect(submitNote({ ...cfg, userId: 8 }, { content: "sample" })).rejects.toThrow(/账号/);
    await expect(getCards(cfg, ["invalid"])).rejects.toThrow(/编号/);
  });
  it("keeps cached reads and pending writes isolated across account and repository changes", async () => {
    local(() => json({ content: Buffer.from("A-only").toString("base64"), encoding: "base64" }));
    await getCards(cfg, ["projects/demo"]);
    offline();
    await submitNote(cfg, { content: "only for A" });
    for (const other of [{ ...cfg, repoId: 8 }, { ...cfg, userId: 7 }]) {
      expect((await getCards(other, ["projects/demo"])).found).toEqual([]);
      expect(await flushOutbox(other)).toBe(0);
    }
    expect(queued(outboxDir(cfg))).toHaveLength(1);
    expect((await getCards(cfg, ["projects/demo"])).found[0].body).toBe("A-only");
  });
  it("does not replay a lost response once the stable item is in history", async () => {
    offline();
    await submitNote(cfg, { content: "sample" });
    local(() => json([{ sha: "previous" }]));
    expect(await flushOutbox(cfg)).toBe(1);
    expect(fetch.mock.calls.some(([, o]) => o.method === "PUT")).toBe(false);
  });
  it("keeps unsent items after a partial retry and never replays the first one", async () => {
    offline();
    for (const content of ["one", "two"]) await submitNote(cfg, { content });
    let writes = 0;
    local((p, o) => {
      if (o.method === "GET") return json([]);
      if (++writes === 2) throw new Error("offline");
      return json({});
    });
    await expect(flushOutbox(cfg)).rejects.toThrow();
    expect(queued(outboxDir(cfg))).toHaveLength(1);
    expect(await flushOutbox(cfg)).toBe(1);
    expect(writes).toBe(3);
  });
});

describe("local preview", () => {
  it("does not replay the disabled interval on an existing conversation", async () => {
    append("old");
    await initCursors(cfg);
    cfg.collect.enabled = false;
    append("during pause");
    expect((await collectOnce(cfg)).sessions).toHaveLength(0);
    cfg.collect.enabled = true;
    await initCursors(cfg);
    append("after resume");
    const [s] = (await collectOnce(cfg)).sessions;
    expect(s.content).toContain("after resume");
    expect(s.content).not.toContain("during pause");
  });
  it("excludes missing, nested and mixed working directories", async () => {
    cfg.collect.ignore = ["/private-area"];
    expect(isIgnored("/private-area-2", cfg.collect.ignore)).toBe(false);
    append("before", "/private-area");
    await initCursors(cfg);
    append("unknown");
    expect((await collectOnce(cfg)).sessions).toHaveLength(0);
    append("skip", "/private-area/sub");
    append("other", "/other");
    expect((await collectOnce(cfg)).sessions).toHaveLength(0);
  });
  it("previews locally, never persists text, and sends only a typed summary", async () => {
    offline();
    await initCursors(cfg);
    append("private conversation", "/demo");
    const before = loadState(cfg);
    expect((await collectOnce(cfg)).sessions).toHaveLength(1);
    expect(loadState(cfg)).toEqual(before);
    expect(fetch).not.toHaveBeenCalled();
    await collectOnce(cfg, { review: async () => { await submitReview(cfg, "typed summary"); return true; } });
    const serialized = fs.readFileSync(path.join(outboxDir(cfg), queued(outboxDir(cfg))[0]), "utf8");
    expect(JSON.parse(serialized)).toMatchObject({ kind: "session", content: "typed summary", require_review: true });
    expect(serialized + JSON.stringify(loadState(cfg))).not.toContain("private conversation");
    expect((await collectOnce(cfg)).sessions).toHaveLength(0);
  });
  it("redacts full and unclosed multi-line blocks before clipping", () => {
    const body = "DEMO_BLOCK".repeat(500);
    for (const suffix of ["", "-----END " + "PRIVATE KEY-----"]) {
      const text = "-----BEGIN " + "PRIVATE KEY-----\n" + body + "\n" + suffix;
      expect(dehydrate({ harness: "test", events: [{ role: "user", text }] })).not.toContain("DEMO_BLOCK");
    }
  });
});

describe("model destination and status", () => {
  const model = { base_url: "https://example.org/v1", name: "test", revision: "a" };
  const config = parseConfig(JSON.stringify({ model }));
  it("fails closed on legacy, interrupted and mismatched settings", () => {
    const secret = JSON.stringify({ ...model, key: crypto.randomUUID() });
    expect(boundModel(config, secret).base_url).toBe(model.base_url);
    for (const change of [{ base_url: "https://another.example" }, { revision: "b" }, { name: "other" }]) {
      expect(() => boundModel({ model: { ...model, ...change } }, secret)).toThrow();
    }
    expect(() => boundModel(config, "legacy")).toThrow();
    expect(modelReady({ model: { ...model, revision: "b", ok: true } }, model)).toBe(false);
  });
  it("rejects ambiguous test results", () => {
    for (const r of [{ ok: false }, { ok: "true" }, {}, null]) expect(() => checkTest(r)).toThrow();
    expect(() => checkTest({ ok: true })).not.toThrow();
  });
  it("does not repeat provider error text or follow redirects", async () => {
    const fetchImpl = vi.fn(async () => new Response("sensitive marker", { status: 401 }));
    await expect(chatJson({ ...model, api_key: crypto.randomUUID() }, "s", "u", { fetchImpl })).rejects.not.toThrow(/sensitive marker/);
    expect(fetchImpl.mock.calls[0][1].redirect).toBe("error");
  });
  it("requires a connected tool, a matching test and an actual read-back", () => {
    const section = (device) => renderSection({ config, status: { model: { ...model, ok: true } }, devices: [device], cards: [], repo: "me/demo" });
    expect(section({ tools: [] })).not.toContain("开始使用（已完成）");
    expect(section({ tools: ["codex"] })).not.toContain("开始使用（已完成）");
    expect(section({ tools: ["codex"], verified: model.revision })).toContain("开始使用（已完成）");
  });
});
