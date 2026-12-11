import { describe, it, expect, beforeEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { runAction } from "../src/action/organize.mjs";
import { parseConfig } from "../src/shared/cards.mjs";
import { LlmError } from "../src/shared/llm.mjs";

const git = (cwd, ...a) => execFileSync("git", a, { cwd, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const ID = ["-c", "user.name=t", "-c", "user.email=t@t"];
let tmp, remote, seed;

function seedPush(files, msg = "seed") {
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(seed, rel)), { recursive: true });
    if (text === null) fs.rmSync(path.join(seed, rel));
    else fs.writeFileSync(path.join(seed, rel), text);
  }
  git(seed, "add", "-A");
  git(seed, ...ID, "commit", "-q", "-m", msg);
  git(seed, "push", "-q", "origin", "main");
}

function checkout() {
  const d = fs.mkdtempSync(path.join(tmp, "run-"));
  git(tmp, "clone", "-q", "--depth", "1", remote, d);
  return d;
}

function remoteFile(rel, ref = "main") {
  try {
    return git(remote, "show", `${ref}:${rel}`);
  } catch {
    return null;
  }
}

const item = (kind, content, extra = {}) => JSON.stringify({ kind, content, harness: "Codex", cwd: "/x", slug_hint: "", device: "mac", created_at: "2026-12-12T00:00:00Z", ...extra });

function mockLlm(plan) {
  const calls = [];
  const fn = async (model, system, user) => {
    calls.push({ system, user });
    if (system.startsWith("Reply with JSON only")) return plan.test ? plan.test() : { ok: true };
    if (system.includes("decide which cards must change")) return plan.route(user);
    return plan.merge(user);
  };
  fn.calls = calls;
  return fn;
}

function mockApi() {
  const calls = [];
  const fn = async (method, p, body) => {
    calls.push({ method, path: p, body });
    if (method === "GET" && p.includes("/pulls")) return fn.pulls || [];
    if (method === "POST" && p.endsWith("/pulls")) {
      if (fn.prFails) throw new Error("GitHub POST /pulls 返回 403：GitHub Actions is not permitted to create or approve pull requests.");
      return { number: 7 };
    }
    return null;
  };
  fn.calls = calls;
  return fn;
}

const config = parseConfig(JSON.stringify({ model: { base_url: "http://m", name: "test-model" }, timezone: "UTC" }));
const model = { base_url: "http://m", name: "test-model", api_key: "k", free: false };
const ctxFor = (dir, extra) => ({ dir, repo: "me/cards", task: "organize", event: "push", payload: {}, config, model, log: () => {}, now: () => new Date("2026-12-12T08:00:00Z"), ...extra });

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cc-org-"));
  remote = path.join(tmp, "remote.git");
  git(tmp, "init", "-q", "--bare", "-b", "main", remote);
  seed = path.join(tmp, "seed");
  git(tmp, "clone", "-q", remote, seed);
  git(seed, "checkout", "-q", "-b", "main");
  const tpl = new URL("../template/", import.meta.url).pathname;
  fs.cpSync(tpl, seed, { recursive: true });
  seedPush({}, "template");
});

describe("organizer", () => {
  it("applies notes directly and keeps the README, index and status in sync", async () => {
    seedPush({ "inbox/20261212T000000Z-mac-aaaa.json": item("note", "路由器换成了 TR3000，地址 192.168.100.1") });
    const llm = mockLlm({
      route: () => ({ targets: [{ action: "create", slug: "infra/home-router", title: "家里的路由器", why: "新设备" }] }),
      merge: (u) => {
        expect(u).toContain("CURRENT CARD: none");
        return { title: "家里的路由器", summary: "TR3000，192.168.100.1", tags: ["router"], body_md: "## 现状\n- TR3000\n- 地址 192.168.100.1", change_note: "新建" };
      },
    });
    const api = mockApi();
    await runAction(ctxFor(checkout(), { llm, api }));
    const card = remoteFile("cards/infra/home-router.md");
    expect(card).toContain('title: "家里的路由器"');
    expect(card).toContain("- 地址 192.168.100.1");
    expect(remoteFile("inbox/20261212T000000Z-mac-aaaa.json")).toBe(null);
    expect(JSON.parse(remoteFile(".contextcards/index.json")).cards[0]).toMatchObject({ slug: "infra/home-router", title: "家里的路由器" });
    const readme = remoteFile("README.md");
    expect(readme).toContain("[家里的路由器](cards/infra/home-router.md)");
    expect(readme).toContain("这个私有仓库存放"); // text outside the markers is kept
    expect(JSON.parse(remoteFile(".contextcards/status.json")).last_run.summary).toContain("新建 infra/home-router");
    expect(git(remote, "log", "-1", "--format=%an", "main")).toBe("github-actions[bot]");
  });

  it("opens a pull request for sessions instead of changing main", async () => {
    seedPush({
      "cards/infra/home-router.md": '---\ntitle: "家里的路由器"\nsummary: "TR3000"\ntags: []\nupdated: "2026-12-01T00:00:00Z"\n---\n\n## 现状\n- TR3000\n',
      "inbox/20261212T010000Z-mac-bbbb.json": item("session", "用户：把 Wi-Fi 信道改成 36\nAI：已改为 36 并验证"),
    });
    const llm = mockLlm({
      route: () => ({ targets: [{ action: "update", slug: "infra/home-router", why: "信道" }] }),
      merge: () => ({ title: "家里的路由器", summary: "TR3000，信道 36", tags: ["router"], body_md: "## 现状\n- TR3000\n- 5G 信道 36", change_note: "信道改为 36" }),
    });
    const api = mockApi();
    await runAction(ctxFor(checkout(), { llm, api }));
    expect(remoteFile("cards/infra/home-router.md")).not.toContain("信道 36");
    const branch = "contextcards/20261212T010000Z-mac-bbbb";
    expect(remoteFile("cards/infra/home-router.md", branch)).toContain("5G 信道 36");
    const pr = api.calls.find((c) => c.method === "POST" && c.path === "/repos/me/cards/pulls");
    expect(pr.body).toMatchObject({ head: branch, base: "main" });
    expect(pr.body.title).toBe("待确认：修改 infra/home-router");
    expect(pr.body.body).toContain("信道改为 36");
    expect(remoteFile("inbox/20261212T010000Z-mac-bbbb.json")).toBe(null);
    // the branch only differs from main in the card
    expect(git(remote, "diff", "--name-only", `main...${branch}`)).toBe("cards/infra/home-router.md");
  });

  it("keeps the session when the pull request cannot be created", async () => {
    seedPush({ "inbox/20261212T020000Z-mac-cccc.json": item("session", "做了点事") });
    const llm = mockLlm({
      route: () => ({ targets: [{ action: "create", slug: "projects/x", title: "X", why: "y" }] }),
      merge: () => ({ title: "X", summary: "s", tags: [], body_md: "## 现状\n- x", change_note: "n" }),
    });
    const api = mockApi();
    api.prFails = true;
    await runAction(ctxFor(checkout(), { llm, api }));
    expect(remoteFile("inbox/20261212T020000Z-mac-cccc.json")).not.toBe(null);
    const status = JSON.parse(remoteFile(".contextcards/status.json"));
    expect(status.pr_error).toBe("仓库设置不允许 GitHub Actions 创建 Pull Request");
    expect(remoteFile("README.md")).toContain("无法创建修改提议");
    expect(api.calls.some((c) => c.method === "DELETE" && c.path.includes("contextcards/20261212T020000Z-mac-cccc"))).toBe(true);
  });

  it("retries temporary model errors later and stops on a bad key", async () => {
    seedPush({ "inbox/20261212T030000Z-mac-dddd.json": item("note", "临时错误测试内容") });
    const flaky = mockLlm({ route: () => { throw new LlmError("模型接口返回 503", true, 503); } });
    await runAction(ctxFor(checkout(), { llm: flaky, api: mockApi() }));
    const it1 = JSON.parse(remoteFile("inbox/20261212T030000Z-mac-dddd.json"));
    expect(it1.attempts).toBe(1);
    expect(it1.retry_after).toBe("2026-12-12T08:02:00.000Z");

    const bad = mockLlm({ route: () => { throw new LlmError("模型接口返回 401：bad key", false, 401); } });
    const later = ctxFor(checkout(), { llm: bad, api: mockApi(), now: () => new Date("2026-12-12T09:00:00Z") });
    await expect(runAction(later)).rejects.toThrow(/API Key 无效/);
    const status = JSON.parse(remoteFile(".contextcards/status.json"));
    expect(status.last_run.error).toMatch(/API Key 无效/);
    expect(JSON.parse(remoteFile("inbox/20261212T030000Z-mac-dddd.json")).attempts).toBe(1);
  });

  it("moves an item to inbox/failed after five attempts", async () => {
    seedPush({ "inbox/20261212T040000Z-mac-eeee.json": item("note", "总是失败的内容", { attempts: 4 }) });
    const flaky = mockLlm({ route: () => { throw new LlmError("模型返回的内容不是有效的 JSON", true); } });
    await runAction(ctxFor(checkout(), { llm: flaky, api: mockApi() }));
    expect(remoteFile("inbox/20261212T040000Z-mac-eeee.json")).toBe(null);
    expect(JSON.parse(remoteFile("inbox/failed/20261212T040000Z-mac-eeee.json")).attempts).toBe(5);
    expect(remoteFile("README.md")).toContain("整理失败**：1 条");
  });

  it("records model tests and lists devices in the checklist", async () => {
    seedPush({ ".contextcards/devices/mac.json": JSON.stringify({ name: "mac", connected_at: "2026-12-12T00:00:00Z" }) });
    await runAction(ctxFor(checkout(), { task: "test", llm: mockLlm({}), api: mockApi() }));
    const status = JSON.parse(remoteFile(".contextcards/status.json"));
    expect(status.model).toMatchObject({ ok: true, name: "test-model" });
    const readme = remoteFile("README.md");
    expect(readme).toContain("<summary>开始使用（已完成）</summary>");
    expect(readme).toContain("- [x] **② 连接电脑**：已连接 mac");

    const failing = mockLlm({ test: () => { throw new LlmError("模型接口返回 404：no such model", false, 404); } });
    await expect(runAction(ctxFor(checkout(), { task: "test", llm: failing, api: mockApi() }))).rejects.toThrow(/模型测试没有通过/);
    expect(JSON.parse(remoteFile(".contextcards/status.json")).model.ok).toBe(false);
    expect(remoteFile("README.md")).toContain("上次测试没有通过");
  });

  it("deletes the branch of a closed pull request and does not commit when nothing changed", async () => {
    await runAction(ctxFor(checkout(), { llm: mockLlm({}), api: mockApi() }));
    const head = git(remote, "rev-parse", "main");
    const api = mockApi();
    await runAction(ctxFor(checkout(), { event: "pull_request", payload: { action: "closed", pull_request: { head: { ref: "contextcards/x" } } }, llm: mockLlm({}), api }));
    expect(api.calls.some((c) => c.method === "DELETE" && c.path === "/repos/me/cards/git/refs/heads/contextcards/x")).toBe(true);
    expect(git(remote, "rev-parse", "main")).toBe(head);
  });
});
