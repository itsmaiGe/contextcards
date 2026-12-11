// Connect/disconnect AI tools: register the remote MCP server and add a short
// instruction block to each tool's global instruction file. Every change is
// wrapped in markers so `ctx disconnect` can remove exactly what was added.

import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { home } from "./paths.mjs";

export const MCP_NAME = "contextcards";
const MD_START = "<!-- contextcards:start -->";
const MD_END = "<!-- contextcards:end -->";
const TOML_START = "# >>> contextcards (managed by `ctx connect`; remove with `ctx disconnect`)";
const TOML_END = "# <<< contextcards";

export const INSTRUCTION_BLOCK = `${MD_START}
## ContextCards（个人档案库）
- 已连接 MCP 服务 \`contextcards\`，里面是主人的设备、网络、服务器、服务、项目和工作偏好的当前状态档案。
- 任务涉及上述对象时，先用 \`list_cards\` / \`get_cards\` 读取相关档案，不要让主人重复交代背景。
- 改动了上述对象的状态，或主人说明了新的长期偏好后，调用 \`submit_update\` 提交最终结果（只写现状，不写过程；不写密码、token 等凭据，只写存放位置）。
${MD_END}`;

const p = (...parts) => path.join(home(), ...parts);
const exists = (f) => fs.existsSync(f);

function which(cmd) {
  try {
    return execFileSync("/usr/bin/env", ["which", cmd], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim() || null;
  } catch {
    return null;
  }
}

function readText(f) {
  try {
    return fs.readFileSync(f, "utf8");
  } catch {
    return "";
  }
}

function writeText(f, text) {
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const mode = exists(f) ? fs.statSync(f).mode & 0o777 : 0o600;
  const tmp = `${f}.ctx-${process.pid}.tmp`;
  fs.writeFileSync(tmp, text, { mode });
  fs.renameSync(tmp, f);
}

function stripBlock(text, start, end) {
  const re = new RegExp(`\\n?${escapeRe(start)}[\\s\\S]*?${escapeRe(end)}\\n?`, "g");
  return text.replace(re, "\n").replace(/\n{3,}$/g, "\n\n");
}
const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function upsertMarkdownBlock(file) {
  const before = readText(file);
  const cleaned = stripBlock(before, MD_START, MD_END).replace(/\s+$/, "");
  writeText(file, `${cleaned ? cleaned + "\n\n" : ""}${INSTRUCTION_BLOCK}\n`);
}

function removeMarkdownBlock(file) {
  if (!exists(file)) return false;
  const before = readText(file);
  if (!before.includes(MD_START)) return false;
  const after = stripBlock(before, MD_START, MD_END).replace(/\s+$/, "");
  if (!after.trim()) fs.rmSync(file);
  else writeText(file, after + "\n");
  return true;
}

function editJson(file, fn) {
  let data = {};
  if (exists(file)) {
    const raw = readText(file);
    if (raw.trim()) {
      try {
        data = JSON.parse(raw);
      } catch {
        throw new Error(`${file} 不是有效的 JSON，未修改。请手动配置。`);
      }
    }
  }
  const changed = fn(data);
  if (changed !== false) writeText(file, JSON.stringify(data, null, 2) + "\n");
}

const tomlString = (s) => `"${String(s).replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;

/** Tool definitions. Each has detect(), connect(url, token), disconnect(). */
export const TOOLS = [
  {
    id: "codex",
    label: "Codex（CLI / 桌面版）",
    detect: () => exists(p(".codex")) || !!which("codex"),
    files: () => [codexHome("config.toml"), codexHome("AGENTS.md")],
    connect(url, token) {
      const f = codexHome("config.toml");
      const cleaned = stripBlock(readText(f), TOML_START, TOML_END).replace(/\s+$/, "");
      if (/^\s*\[mcp_servers\.contextcards\]/m.test(cleaned)) throw new Error(`${f} 里已有手写的 [mcp_servers.contextcards]，请先删掉再连接`);
      const block = `${TOML_START}\n[mcp_servers.${MCP_NAME}]\nurl = ${tomlString(url)}\nhttp_headers = { Authorization = ${tomlString(`Bearer ${token}`)} }\n${TOML_END}`;
      writeText(f, `${cleaned ? cleaned + "\n\n" : ""}${block}\n`);
      upsertMarkdownBlock(codexHome("AGENTS.md"));
    },
    disconnect() {
      const f = codexHome("config.toml");
      let changed = false;
      if (exists(f) && readText(f).includes(TOML_START)) {
        writeText(f, stripBlock(readText(f), TOML_START, TOML_END).replace(/\s+$/, "") + "\n");
        changed = true;
      }
      return removeMarkdownBlock(codexHome("AGENTS.md")) || changed;
    },
  },
  {
    id: "claude-code",
    label: "Claude Code",
    detect: () => exists(p(".claude")) || exists(p(".claude.json")) || !!which("claude"),
    files: () => [p(".claude.json"), p(".claude", "CLAUDE.md")],
    connect(url, token) {
      const cli = which("claude");
      let done = false;
      if (cli) {
        try {
          execFileSync(cli, ["mcp", "remove", MCP_NAME, "-s", "user"], { stdio: "ignore" });
        } catch {}
        try {
          execFileSync(cli, ["mcp", "add", "--transport", "http", "-s", "user", MCP_NAME, url, "--header", `Authorization: Bearer ${token}`], { stdio: "ignore" });
          done = true;
        } catch {}
      }
      if (!done) {
        editJson(p(".claude.json"), (d) => {
          d.mcpServers ??= {};
          d.mcpServers[MCP_NAME] = { type: "http", url, headers: { Authorization: `Bearer ${token}` } };
        });
      }
      upsertMarkdownBlock(p(".claude", "CLAUDE.md"));
    },
    disconnect() {
      let changed = false;
      const cli = which("claude");
      if (cli) {
        try {
          execFileSync(cli, ["mcp", "remove", MCP_NAME, "-s", "user"], { stdio: "ignore" });
          changed = true;
        } catch {}
      }
      if (exists(p(".claude.json"))) {
        editJson(p(".claude.json"), (d) => {
          if (!d.mcpServers?.[MCP_NAME]) return false;
          delete d.mcpServers[MCP_NAME];
          changed = true;
        });
      }
      return removeMarkdownBlock(p(".claude", "CLAUDE.md")) || changed;
    },
  },
  {
    id: "gemini-cli",
    label: "Gemini CLI",
    detect: () => exists(p(".gemini", "settings.json")) || !!which("gemini"),
    files: () => [p(".gemini", "settings.json"), p(".gemini", "GEMINI.md")],
    connect(url, token) {
      editJson(p(".gemini", "settings.json"), (d) => {
        d.mcpServers ??= {};
        d.mcpServers[MCP_NAME] = { httpUrl: url, headers: { Authorization: `Bearer ${token}` } };
      });
      upsertMarkdownBlock(p(".gemini", "GEMINI.md"));
    },
    disconnect() {
      let changed = false;
      if (exists(p(".gemini", "settings.json"))) {
        editJson(p(".gemini", "settings.json"), (d) => {
          if (!d.mcpServers?.[MCP_NAME]) return false;
          delete d.mcpServers[MCP_NAME];
          changed = true;
        });
      }
      // GEMINI.md is shared with Antigravity; only remove it when Antigravity is not connected either.
      return changed;
    },
  },
  {
    id: "antigravity",
    label: "Google Antigravity",
    detect: () => exists(p(".gemini", "antigravity")) || exists("/Applications/Antigravity.app"),
    files: () => [antigravityMcpFile(), p(".gemini", "GEMINI.md")],
    connect(url, token) {
      editJson(antigravityMcpFile(), (d) => {
        d.mcpServers ??= {};
        d.mcpServers[MCP_NAME] = { serverUrl: url, headers: { Authorization: `Bearer ${token}` } };
      });
      upsertMarkdownBlock(p(".gemini", "GEMINI.md"));
    },
    disconnect() {
      let changed = false;
      for (const f of ANTIGRAVITY_MCP_FILES()) {
        if (!exists(f)) continue;
        editJson(f, (d) => {
          if (!d.mcpServers?.[MCP_NAME]) return false;
          delete d.mcpServers[MCP_NAME];
          changed = true;
        });
      }
      return changed;
    },
  },
  {
    id: "opencode",
    label: "OpenCode",
    detect: () => exists(p(".config", "opencode")) || !!which("opencode"),
    files: () => [opencodeConfig(), p(".config", "opencode", "AGENTS.md")],
    connect(url, token) {
      editJson(opencodeConfig(), (d) => {
        d.$schema ??= "https://opencode.ai/config.json";
        d.mcp ??= {};
        d.mcp[MCP_NAME] = { type: "remote", url, enabled: true, headers: { Authorization: `Bearer ${token}` } };
      });
      upsertMarkdownBlock(p(".config", "opencode", "AGENTS.md"));
    },
    disconnect() {
      let changed = false;
      if (exists(opencodeConfig())) {
        editJson(opencodeConfig(), (d) => {
          if (!d.mcp?.[MCP_NAME]) return false;
          delete d.mcp[MCP_NAME];
          changed = true;
        });
      }
      return removeMarkdownBlock(p(".config", "opencode", "AGENTS.md")) || changed;
    },
  },
  {
    id: "cursor",
    label: "Cursor",
    detect: () => exists(p(".cursor")),
    files: () => [p(".cursor", "mcp.json")],
    connect(url, token) {
      editJson(p(".cursor", "mcp.json"), (d) => {
        d.mcpServers ??= {};
        d.mcpServers[MCP_NAME] = { url, headers: { Authorization: `Bearer ${token}` } };
      });
    },
    disconnect() {
      let changed = false;
      if (exists(p(".cursor", "mcp.json"))) {
        editJson(p(".cursor", "mcp.json"), (d) => {
          if (!d.mcpServers?.[MCP_NAME]) return false;
          delete d.mcpServers[MCP_NAME];
          changed = true;
        });
      }
      return changed;
    },
  },
];

function codexHome(...parts) {
  return path.join(process.env.CODEX_HOME || p(".codex"), ...parts);
}

const ANTIGRAVITY_MCP_FILES = () => [p(".gemini", "config", "mcp_config.json"), p(".gemini", "antigravity", "mcp_config.json")];
function antigravityMcpFile() {
  return ANTIGRAVITY_MCP_FILES().find(exists) || ANTIGRAVITY_MCP_FILES()[1];
}

function opencodeConfig() {
  const dir = p(".config", "opencode");
  const jsonc = path.join(dir, "opencode.jsonc");
  return exists(jsonc) ? jsonc : path.join(dir, "opencode.json");
}

/** Remove the shared GEMINI.md block once neither Gemini CLI nor Antigravity uses it. */
export function cleanupSharedGeminiBlock(stillConnected) {
  if (stillConnected.includes("gemini-cli") || stillConnected.includes("antigravity")) return false;
  return removeMarkdownBlock(p(".gemini", "GEMINI.md"));
}

export function detectTools() {
  return TOOLS.map((t) => ({ id: t.id, label: t.label, found: safe(() => t.detect()) }));
}

function safe(fn) {
  try {
    return !!fn();
  } catch {
    return false;
  }
}
