import { fileURLToPath } from "node:url";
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

const config = parseConfig(JSON.stringify({ model: { base_url: "https://m", name: "test-model" }, timezone: "UTC" }));
const model = { base_url: "https://m", name: "test-model", api_key: "k", free: false };
const ctxFor = (dir, extra) => ({ dir, repo: "me/cards", task: "organize", event: "push", payload: {}, config, model, log: () => {}, now: () => new Date("2026-12-12T08:00:00Z"), ...extra });

beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cc-org-"));
  remote = path.join(tmp, "remote.git");
  git(tmp, "init", "-q", "--bare", "-b", "main", remote);
  seed = path.join(tmp, "seed");
  git(tmp, "clone", "-q", remote, seed);
  git(seed, "checkout", "-q", "-b", "main");
  const tpl = fileURLToPath(new URL("../template/", import.meta.url));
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
    expect(pr.body.body).toContain("Files changed");
    expect(pr.body.body).not.toContain("信道改为 36");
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
    await expect(runAction(ctxFor(checkout(), { llm, api }))).rejects.toThrow(/Pull Request/);
    expect(remoteFile("inbox/20261212T020000Z-mac-cccc.json")).not.toBe(null);
    const status = JSON.parse(remoteFile(".contextcards/status.json"));
    expect(status.pr_error).toContain("仓库设置不允许 GitHub Actions 创建 Pull Request");
    expect(status.pr_error).toContain("ctx sync");
    expect(remoteFile("README.md")).toContain("无法创建修改提议");
    expect(api.calls.some((c) => c.method === "DELETE" && c.path.includes("contextcards/20261212T020000Z-mac-cccc"))).toBe(false);
  });

  it("retries temporary model errors later and stops on a bad key", async () => {
    seedPush({ "inbox/20261212T030000Z-mac-dddd.json": item("note", "临时错误测试内容") });
    const flaky = mockLlm({ route: () => { throw new LlmError("模型接口返回 503", true, 503); } });
    await runAction(ctxFor(checkout(), { llm: flaky, api: mockApi() }));
    const it1 = JSON.parse(remoteFile("inbox/20261212T030000Z-mac-dddd.json"));
    expect(it1.attempts).toBe(1);
    expect(remoteFile("README.md")).toContain("待重试 1");
    expect(remoteFile("README.md")).not.toContain("没有需要修改");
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
    expect(readme).not.toContain("开始使用（已完成）");
    expect(readme).toContain("- [ ] **② 连接电脑**");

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

describe("review and recovery", () => {
  const slug = "projects/demo";
  const target = { action: "update", slug };
  const old = "## 现状\n" + "资料".repeat(990) + "\n必须保留 /opt/demo 和 8080";
  const file = "cards/" + slug + ".md";
  const inbox = "inbox/check.json";
  const run = async (route, merge, extra = {}) => {
    seedPush({ [file]: old, [inbox]: item("note", "synthetic input") });
    const api = mockApi();
    const llm = mockLlm({ route: () => route, merge: () => merge });
    const result = await runAction(ctxFor(checkout(), { api, llm, ...extra }));
    return { ...result, pr: api.calls.find((x) => x.method === "POST") };
  };
  it.each([{}, { targets: [{}] }, { targets: [target, target] }])("keeps malformed routing results %#", async (route) => {
    const { status } = await run(route);
    expect(status.queue.waiting).toBe(1);
    expect(remoteFile(inbox)).not.toBeNull();
    expect(remoteFile(file)).toBe(old);
  });
  it.each([{ no_change: false }, { body_md: "x".repeat(4000) }])("never truncates or consumes an invalid merge %#", async (answer) => {
    const { status } = await run({ targets: [target] }, answer);
    expect(status.queue.waiting).toBe(1);
    expect(remoteFile(file)).toBe(old);
  });
  it.each(["新", old.replace("8080", "8081"), "x".repeat(2070)])("sends destructive updates to review %#", async (body_md) => {
    const { pr } = await run({ targets: [target] }, { body_md });
    expect(pr.body.body).not.toContain("synthetic input");
    expect(remoteFile(file)).toBe(old);
    expect(remoteFile(file, pr.body.head)).toContain(body_md);
  });
  it("accepts small additions", async () => {
    const { pr } = await run({ targets: [target] }, { body_md: old + "\n新信息" });
    expect(pr).toBeUndefined();
    expect(remoteFile(file)).toContain("新信息");
  });
  it("never directly deletes a card", async () => {
    const { pr } = await run({ targets: [{ ...target, action: "delete" }] });
    expect(remoteFile(file)).toBe(old);
    expect(remoteFile(file, pr.body.head)).toBeNull();
  });
  it("does not mark a negative test as successful", async () => {
    await expect(runAction(ctxFor(checkout(), { task: "test", api: mockApi(), llm: async () => ({ ok: false }) }))).rejects.toThrow();
    expect(JSON.parse(remoteFile(".contextcards/status.json")).model.ok).toBe(false);
  });
  it("reports work remaining after the processing limit", async () => {
    seedPush(Object.fromEntries(Array.from({ length: 21 }, (_, i) => ["inbox/" + i + ".json", item("note", "test")])));
    const { status } = await runAction(ctxFor(checkout(), { api: mockApi(), llm: async () => ({ targets: [] }) }));
    expect(status.queue.pending).toBe(1);
    expect(status.last_run.processed).toBe(20);
  });
});

describe("routine updates", () => {
  const slug = "projects/app";
  const file = "cards/" + slug + ".md";
  const card = (body) => '---\ntitle: "App"\nsummary: "s"\ntags: []\nupdated: "2026-12-01T00:00:00Z"\n---\n\n' + body + "\n";
  const oldBody = "## 现状\n- 版本 v2.14.3\n- 本地启动 `npm run dev -- --port 3001`\n- 部署在 app.example.com\n- 最后更新：2026-12-01";
  const run = async (note, body_md) => {
    seedPush({ [file]: card(oldBody), "inbox/u.json": item("note", note) });
    const api = mockApi();
    const llm = mockLlm({ route: () => ({ targets: [{ action: "update", slug }] }), merge: () => ({ body_md }) });
    await runAction(ctxFor(checkout(), { api, llm }));
    return api.calls.find((x) => x.method === "POST");
  };
  it.each([
    ["升级到 2.15.0", oldBody.replace("v2.14.3", "v2.15.0").replace("2026-12-01", "2026-12-12")],
    ["端口改成3002", oldBody.replace("3001", "3002")],
    ["换了措辞", oldBody.replace("本地启动", "本机运行")],
  ])("applies a routine update directly: %s", async (note, body) => {
    expect(await run(note, body)).toBeUndefined();
    expect(remoteFile(file)).toContain(body.split("\n")[1]);
  });
  it.each([
    ["随便聊聊", oldBody.replace("3001", "3002")],
    ["迁移到新服务器 10.0.0.9", oldBody.replace("v2.14.3", "v9.9.9").replace("3001", "4000").replace("app.example.com", "new.example.org").replace("npm run dev", "pnpm start")],
  ])("sends unexplained or broad fact changes to review: %s", async (note, body) => {
    const pr = await run(note, body);
    expect(pr).toBeDefined();
    expect(remoteFile(file)).toContain("3001");
  });
});

describe("blocked pull requests", () => {
  it("keeps the planned change, backs off and does not call the model again", async () => {
    seedPush({ "inbox/s.json": item("session", "typed summary", { require_review: true }) });
    const llm = mockLlm({ route: () => ({ targets: [{ action: "create", slug: "projects/b", title: "B" }] }), merge: () => ({ body_md: "## 现状\n- B" }) });
    const api = mockApi();
    api.prFails = true;
    await expect(runAction(ctxFor(checkout(), { llm, api }))).rejects.toThrow(/Pull Request/);
    expect(llm.calls).toHaveLength(2);
    const saved = JSON.parse(remoteFile("inbox/s.json"));
    expect(saved).toMatchObject({ pr_attempts: 1, retry_after: "2026-12-12T09:00:00.000Z" });
    expect(saved.planned.changes[0].slug).toBe("projects/b");

    // scheduled run before the retry time: nothing to do, no model call, no failure, warning kept
    const later = await runAction(ctxFor(checkout(), { llm, api, event: "schedule", now: () => new Date("2026-12-12T08:30:00Z") }));
    expect(llm.calls).toHaveLength(2);
    expect(later.status.pr_error).toContain("Allow GitHub Actions");
    expect(remoteFile("README.md")).toContain("无法创建修改提议");

    // still blocked at the retry time: backs off longer, still no model call
    await expect(runAction(ctxFor(checkout(), { llm, api, event: "schedule", now: () => new Date("2026-12-12T09:05:00Z") }))).rejects.toThrow(/Pull Request/);
    expect(llm.calls).toHaveLength(2);
    expect(JSON.parse(remoteFile("inbox/s.json"))).toMatchObject({ pr_attempts: 2, retry_after: "2026-12-12T12:05:00.000Z" });

    // the owner fixes the setting and runs ctx sync (workflow_dispatch): opens the PR from the saved plan
    api.prFails = false;
    const fixed = await runAction(ctxFor(checkout(), { llm, api, event: "workflow_dispatch", now: () => new Date("2026-12-12T09:10:00Z") }));
    expect(llm.calls).toHaveLength(2);
    expect(remoteFile("inbox/s.json")).toBeNull();
    expect(remoteFile("cards/projects/b.md", "contextcards/s")).toContain("- B");
    expect(fixed.status.pr_error).toBe("");
  });

  it("plans again when the card changed after the plan was saved", async () => {
    seedPush({ "cards/projects/c.md": '---\ntitle: "C"\nsummary: ""\ntags: []\nupdated: "2026-12-01T00:00:00Z"\n---\n\n## 现状\n- old\n', "inbox/s.json": item("session", "typed", { require_review: true }) });
    const llm = mockLlm({ route: () => ({ targets: [{ action: "update", slug: "projects/c" }] }), merge: () => ({ body_md: "## 现状\n- old\n- new" }) });
    const api = mockApi();
    api.prFails = true;
    await expect(runAction(ctxFor(checkout(), { llm, api }))).rejects.toThrow();
    git(seed, "pull", "-q", "--ff-only", "origin", "main");
    seedPush({ "cards/projects/c.md": '---\ntitle: "C"\nsummary: ""\ntags: []\nupdated: "2026-12-02T00:00:00Z"\n---\n\n## 现状\n- edited by hand\n' });
    api.prFails = false;
    await runAction(ctxFor(checkout(), { llm, api, event: "workflow_dispatch", now: () => new Date("2026-12-12T08:10:00Z") }));
    expect(llm.calls).toHaveLength(4);
    expect(remoteFile("inbox/s.json")).toBeNull();
  });
});

describe("pull requests next to direct updates", () => {
  it("does not undo a direct update made in the same run", async () => {
    const card = (body, day = "01") => `---\ntitle: "D"\nsummary: ""\ntags: []\nupdated: "2026-12-${day}T00:00:00Z"\n---\n\n${body}`;
    seedPush({
      "cards/projects/d.md": card("## 现状\n- one\n- two\n- three\n- four\n"),
      "inbox/a.json": item("note", "A-change: one 改为 one A", { require_review: true }),
      "inbox/b.json": item("note", "B-change: 新增 five"),
    });
    const llm = mockLlm({
      route: () => ({ targets: [{ action: "update", slug: "projects/d" }] }),
      merge: (u) => ({ body_md: u.includes("A-change") ? "## 现状\n- one A\n- two\n- three\n- four" : "## 现状\n- one\n- two\n- three\n- four\n- five" }),
    });
    const start = git(remote, "rev-parse", "main");
    await runAction(ctxFor(checkout(), { llm, api: mockApi() }));
    expect(remoteFile("cards/projects/d.md")).toContain("- five");
    // the proposal starts from the version it was planned on, so merging it keeps "five"
    expect(git(remote, "rev-parse", "contextcards/a^")).toBe(start);
    const tree = git(remote, "merge-tree", "--write-tree", "main", "contextcards/a");
    const merged = git(remote, "show", `${tree.split("\n")[0]}:cards/projects/d.md`);
    expect(merged).toContain("- one A");
    expect(merged).toContain("- five");
  });
});

describe("legacy inputs and interrupted updates", () => {
  it("never applies a session without review, including a formerly enabled auto setting", async () => {
    seedPush({ "inbox/manual.json": item("session", "typed summary", { require_review: true }) });
    const llm = mockLlm({ route: () => ({ targets: [{ action: "create", slug: "projects/a" }] }), merge: () => ({ body_md: "Summary" }) });
    const api = mockApi();
    await runAction(ctxFor(checkout(), { llm, api, config: { ...config, auto_apply_sessions: true } }));
    expect(remoteFile("cards/projects/a.md")).toBeNull();
    expect(remoteFile("cards/projects/a.md", "contextcards/manual")).toContain("Summary");
  });
  it("preserves malformed input and reports it", async () => {
    seedPush({ "inbox/broken.json": "bad data" });
    await expect(runAction(ctxFor(checkout(), { api: mockApi(), llm: mockLlm({}) }))).rejects.toThrow(/格式错误/);
    expect(remoteFile("inbox/broken.json")).toBe("bad data");
    expect(remoteFile("README.md")).toContain("格式错误");
  });
  it("does not invoke the model before that revision has passed cloud testing", async () => {
    seedPush({ "inbox/pending.json": item("note", "sample") });
    const llm = mockLlm({});
    await expect(runAction(ctxFor(checkout(), { api: mockApi(), llm, model: { ...model, revision: "new" } }))).rejects.toThrow(/尚未/);
    expect(llm.calls).toHaveLength(0);
    expect(remoteFile("inbox/pending.json")).not.toBeNull();
  });
});
