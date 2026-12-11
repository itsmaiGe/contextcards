import { describe, it, expect, beforeEach } from "vitest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { TOOLS, INSTRUCTION_BLOCK, cleanupSharedGeminiBlock } from "../cli/src/tools.mjs";

let tmp;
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
    T("codex").connect("https://ctx.example.com/mcp", "cc_test");
    T("codex").connect("https://ctx.example.com/mcp", "cc_test2"); // idempotent
    const toml = fs.readFileSync(cfgFile, "utf8");
    expect(toml.match(/\[mcp_servers\.contextcards\]/g).length).toBe(1);
    expect(toml).toContain('http_headers = { Authorization = "Bearer cc_test2" }');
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
    T("claude-code").connect("https://x/mcp", "cc_t");
    const d = JSON.parse(fs.readFileSync(path.join(tmp, ".claude.json"), "utf8"));
    expect(d.numStartups).toBe(3);
    expect(d.mcpServers.contextcards).toEqual({ type: "http", url: "https://x/mcp", headers: { Authorization: "Bearer cc_t" } });
    expect(fs.readFileSync(path.join(tmp, ".claude", "CLAUDE.md"), "utf8")).toContain(INSTRUCTION_BLOCK);
    T("claude-code").disconnect();
    const d2 = JSON.parse(fs.readFileSync(path.join(tmp, ".claude.json"), "utf8"));
    expect(d2.mcpServers).toEqual({ a: { type: "stdio" } });
    expect(fs.existsSync(path.join(tmp, ".claude", "CLAUDE.md"))).toBe(false);
  });

  it("antigravity prefers an existing config file and shares GEMINI.md", () => {
    fs.mkdirSync(path.join(tmp, ".gemini", "config"), { recursive: true });
    fs.writeFileSync(path.join(tmp, ".gemini", "config", "mcp_config.json"), JSON.stringify({ mcpServers: {} }));
    T("antigravity").connect("https://x/mcp", "cc_t");
    const d = JSON.parse(fs.readFileSync(path.join(tmp, ".gemini", "config", "mcp_config.json"), "utf8"));
    expect(d.mcpServers.contextcards.serverUrl).toBe("https://x/mcp");
    expect(fs.readFileSync(path.join(tmp, ".gemini", "GEMINI.md"), "utf8")).toContain("contextcards:start");
    T("antigravity").disconnect();
    expect(cleanupSharedGeminiBlock([])).toBe(true);
    expect(fs.existsSync(path.join(tmp, ".gemini", "GEMINI.md"))).toBe(false);
  });

  it("refuses to overwrite invalid JSON", () => {
    fs.mkdirSync(path.join(tmp, ".cursor"));
    fs.writeFileSync(path.join(tmp, ".cursor", "mcp.json"), "{ not json");
    expect(() => T("cursor").connect("https://x/mcp", "cc_t")).toThrow(/不是有效的 JSON/);
    expect(fs.readFileSync(path.join(tmp, ".cursor", "mcp.json"), "utf8")).toBe("{ not json");
  });
});
