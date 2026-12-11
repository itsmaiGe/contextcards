import { describe, it, expect, beforeEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { codex } from "../src/cli/adapters/codex.mjs";
import { claudeCode } from "../src/cli/adapters/claude-code.mjs";
import { antigravity } from "../src/cli/adapters/antigravity.mjs";
import { hermes } from "../src/cli/adapters/hermes.mjs";

let tmp;
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cc-ad-"));
  process.env.HOME = tmp;
  process.env.CODEX_HOME = path.join(tmp, ".codex");
  delete process.env.CLAUDE_CONFIG_DIR;
  delete process.env.HERMES_HOME;
});

const jsonl = (rows) => rows.map((r) => JSON.stringify(r)).join("\n") + "\n";

describe("codex adapter", () => {
  it("extracts user text, replies, commands; skips injected context; reads incrementally", () => {
    const dir = path.join(tmp, ".codex", "sessions", "2026", "12", "11");
    fs.mkdirSync(dir, { recursive: true });
    const f = path.join(dir, "rollout-a.jsonl");
    fs.writeFileSync(
      f,
      jsonl([
        { type: "session_meta", payload: { cwd: "/Users/me/proj" } },
        { type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text: "<environment_context>x</environment_context>" }], internal_chat_message_metadata_passthrough: { content_item_kinds: ["environments.environment_context"] } } },
        { type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text: "改一下端口" }], internal_chat_message_metadata_passthrough: { content_item_kinds: ["user.text"] } } },
        { type: "response_item", payload: { type: "function_call", name: "exec_command", arguments: JSON.stringify({ cmd: "uci set x=1" }), call_id: "c1" } },
        { type: "response_item", payload: { type: "function_call_output", call_id: "c1", output: [{ type: "input_text", text: "done\nexit 0" }] } },
        { type: "response_item", payload: { type: "message", role: "assistant", content: [{ type: "output_text", text: "已改好" }] } },
      ]),
    );
    expect(codex.listFiles()).toEqual([f]);
    const r = codex.read(f, {});
    const ev = r.sessions[0].events;
    expect(r.sessions[0].cwd).toBe("/Users/me/proj");
    expect(ev.map((e) => e.role)).toEqual(["user", "tool", "assistant"]);
    expect(ev[1]).toMatchObject({ name: "exec_command", text: "uci set x=1", result: "done\nexit 0" });
    // incremental: nothing new
    expect(codex.read(f, r.cursor).sessions).toEqual([]);
    fs.appendFileSync(f, jsonl([{ type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text: "再改一次" }] } }]));
    const r2 = codex.read(f, r.cursor);
    expect(r2.sessions[0].events).toEqual([{ role: "user", text: "再改一次" }]);
    expect(r2.sessions[0].cwd).toBe("/Users/me/proj");
  });

  it("ignores a trailing partial line", () => {
    const dir = path.join(tmp, ".codex", "sessions");
    fs.mkdirSync(dir, { recursive: true });
    const f = path.join(dir, "b.jsonl");
    fs.writeFileSync(f, jsonl([{ type: "response_item", payload: { type: "message", role: "user", content: [{ type: "input_text", text: "一" }] } }]) + '{"type":"resp');
    const r = codex.read(f, {});
    expect(r.sessions[0].events.length).toBe(1);
    expect(r.cursor.offset).toBeLessThan(fs.statSync(f).size);
  });
});

describe("claude code adapter", () => {
  it("strips system reminders and pairs tool results", () => {
    const dir = path.join(tmp, ".claude", "projects", "-Users-me-proj");
    fs.mkdirSync(dir, { recursive: true });
    const f = path.join(dir, "s1.jsonl");
    fs.writeFileSync(
      f,
      jsonl([
        { type: "user", cwd: "/Users/me/proj", message: { role: "user", content: "<system-reminder>ignore me</system-reminder>部署到 VPS" } },
        { type: "assistant", message: { role: "assistant", content: [{ type: "text", text: "开始部署" }, { type: "tool_use", id: "t1", name: "Bash", input: { command: "docker compose up -d" } }] } },
        { type: "user", message: { role: "user", content: [{ type: "tool_result", tool_use_id: "t1", content: "Started" }] } },
        { type: "user", isMeta: true, message: { role: "user", content: "meta" } },
      ]),
    );
    const r = claudeCode.read(f, {});
    const ev = r.sessions[0].events;
    expect(ev[0]).toEqual({ role: "user", text: "部署到 VPS" });
    expect(ev[2]).toMatchObject({ role: "tool", name: "Bash", text: "docker compose up -d", result: "Started" });
    expect(ev.length).toBe(3);
  });
});

describe("antigravity adapter", () => {
  it("reads USER_REQUEST and planner output", () => {
    const dir = path.join(tmp, ".gemini", "antigravity", "brain", "abc", ".system_generated", "logs");
    fs.mkdirSync(dir, { recursive: true });
    const f = path.join(dir, "transcript.jsonl");
    fs.writeFileSync(
      f,
      jsonl([
        { type: "USER_INPUT", content: "<USER_REQUEST>\n给路由器装 AdGuard\n</USER_REQUEST>\n<ADDITIONAL_METADATA>x</ADDITIONAL_METADATA>" },
        { type: "PLANNER_RESPONSE", content: "好的", tool_calls: [{ name: "run_command", args: { CommandLine: "opkg install adguardhome" } }] },
        { type: "GENERIC", content: "Installed" },
      ]),
    );
    expect(antigravity.listFiles()).toEqual([f]);
    const r = antigravity.read(f, {});
    expect(r.sessions[0].ref).toBe("abc");
    expect(r.sessions[0].events[0]).toEqual({ role: "user", text: "给路由器装 AdGuard" });
    expect(r.sessions[0].events[2]).toMatchObject({ name: "run_command", text: "opkg install adguardhome", result: "Installed" });
  });
});

describe("hermes adapter", () => {
  it("initialises at the current end and only returns idle sessions", async () => {
    const { DatabaseSync } = await import("node:sqlite");
    fs.mkdirSync(path.join(tmp, ".hermes"));
    const f = path.join(tmp, ".hermes", "state.db");
    const db = new DatabaseSync(f);
    db.exec("CREATE TABLE sessions (id TEXT PRIMARY KEY, source TEXT, cwd TEXT); CREATE TABLE messages (id INTEGER PRIMARY KEY AUTOINCREMENT, session_id TEXT, role TEXT, content TEXT, tool_name TEXT, timestamp REAL)");
    const now = Date.now() / 1000;
    db.prepare("INSERT INTO sessions VALUES ('s1','cli','/w'),('s2','cli','/v')").run();
    db.prepare("INSERT INTO messages (session_id, role, content, timestamp) VALUES ('s1','user','old',?)").run(now - 9999);
    const init = await hermes.readDb(f, {}, 180, true);
    db.prepare("INSERT INTO messages (session_id, role, content, timestamp) VALUES ('s1','user','新问题',?), ('s1','assistant','回答',?), ('s2','user','进行中',?)").run(now - 600, now - 590, now - 5);
    db.close();
    const r = await hermes.readDb(f, init.cursor, 180);
    expect(r.sessions.length).toBe(1);
    expect(r.sessions[0].events.map((e) => e.text)).toEqual(["新问题", "回答"]);
    const r2 = await hermes.readDb(f, r.cursor, 180);
    expect(r2.sessions.length).toBe(0);
  });
});
