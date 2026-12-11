import { describe, it, expect, beforeEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { TOOLS, INSTRUCTION_BLOCK, cleanupSharedGeminiBlock } from "../src/cli/tools.mjs";

let tmp;
const E = { command: "/usr/local/bin/node", args: ["/home/u/.contextcards/app/ctx.mjs", "mcp"] };
const E2 = { command: "/opt/homebrew/bin/node", args: ["/home/u/.contextcards/app/ctx.mjs", "mcp"] };
const T = (id) => TOOLS.find((t) => t.id === id);
beforeEach(() => {
  tmp = fs.mkdtempSync(path.join(os.tmpdir(), "cc-tools-"));
  process.env.HOME = tmp;
  process.env.CODEX_HOME = path.join(tmp, ".codex");
  process.env.PATH = "/usr/bin:/bin"; // make sure no real `claude` CLI is used
});

describe("codex", () => {
  it("adds and removes a marked block without touching other settings", () => {
    fs.mkdirSync(path.join(tmp, ".codex"));
    const cfgFile = path.join(tmp, ".codex", "config.toml");
    const original = 'model = "x"\n\n[mcp_servers.other]\ncommand = "foo"\n';
    fs.writeFileSync(cfgFile, original);
    fs.writeFileSync(path.join(tmp, ".codex", "AGENTS.md"), "# Mine\n\nkeep this\n");
    T("codex").connect(E);
    T("codex").connect(E2); // idempotent
    const toml = fs.readFileSync(cfgFile, "utf8");
    expect(toml.match(/\[mcp_servers\.contextcards\]/g).length).toBe(1);
    expect(toml).toContain('command = "/opt/homebrew/bin/node"\nargs = ["/home/u/.contextcards/app/ctx.mjs", "mcp"]');
    expect(toml).not.toContain("/usr/local/bin/node");
    expect(toml.startsWith(original.trim())).toBe(true);
    const md = fs.readFileSync(path.join(tmp, ".codex", "AGENTS.md"), "utf8");
    expect(md).toContain("keep this");
    expect(md.match(/contextcards:start/g).length).toBe(1);
    expect(T("codex").disconnect()).toBe(true);
    expect(fs.readFileSync(cfgFile, "utf8").trim()).toBe(original.trim());
    expect(fs.readFileSync(path.join(tmp, ".codex", "AGENTS.md"), "utf8").trim()).toBe("# Mine\n\nkeep this");
  });
});

describe("json-based tools", () => {
  it("claude code via ~/.claude.json", () => {
    fs.writeFileSync(path.join(tmp, ".claude.json"), JSON.stringify({ numStartups: 3, mcpServers: { a: { type: "stdio" } } }));
    T("claude-code").connect(E);
    const d = JSON.parse(fs.readFileSync(path.join(tmp, ".claude.json"), "utf8"));
    expect(d.numStartups).toBe(3);
    expect(d.mcpServers.contextcards).toEqual({ type: "stdio", command: E.command, args: E.args, env: {} });
    expect(fs.readFileSync(path.join(tmp, ".claude", "CLAUDE.md"), "utf8")).toContain(INSTRUCTION_BLOCK);
    T("claude-code").disconnect();
    const d2 = JSON.parse(fs.readFileSync(path.join(tmp, ".claude.json"), "utf8"));
    expect(d2.mcpServers).toEqual({ a: { type: "stdio" } });
    expect(fs.existsSync(path.join(tmp, ".claude", "CLAUDE.md"))).toBe(false);
  });

  it("antigravity prefers an existing config file and shares GEMINI.md", () => {
    fs.mkdirSync(path.join(tmp, ".gemini", "config"), { recursive: true });
    fs.writeFileSync(path.join(tmp, ".gemini", "config", "mcp_config.json"), JSON.stringify({ mcpServers: {} }));
    T("antigravity").connect(E);
    const d = JSON.parse(fs.readFileSync(path.join(tmp, ".gemini", "config", "mcp_config.json"), "utf8"));
    expect(d.mcpServers.contextcards).toEqual({ command: E.command, args: E.args });
    expect(fs.readFileSync(path.join(tmp, ".gemini", "GEMINI.md"), "utf8")).toContain("contextcards:start");
    T("antigravity").disconnect();
    expect(cleanupSharedGeminiBlock([])).toBe(true);
    expect(fs.existsSync(path.join(tmp, ".gemini", "GEMINI.md"))).toBe(false);
  });

  it("opencode uses a local command array", () => {
    T("opencode").connect(E);
    const d = JSON.parse(fs.readFileSync(path.join(tmp, ".config", "opencode", "opencode.json"), "utf8"));
    expect(d.mcp.contextcards).toEqual({ type: "local", command: [E.command, ...E.args], enabled: true });
    expect(T("opencode").disconnect()).toBe(true);
  });

  it("refuses to overwrite invalid JSON", () => {
    fs.mkdirSync(path.join(tmp, ".cursor"));
    fs.writeFileSync(path.join(tmp, ".cursor", "mcp.json"), "{ not json");
    expect(() => T("cursor").connect(E)).toThrow(/不是有效的 JSON/);
    expect(fs.readFileSync(path.join(tmp, ".cursor", "mcp.json"), "utf8")).toBe("{ not json");
  });
});
