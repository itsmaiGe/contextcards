// Turn raw session events into a compact, readable excerpt for the cloud model.
import { redact, redactDeep } from "../shared/redact.mjs";

const LIMITS = { user: 3000, assistant: 1500, submitted: 3000, tool: 300, total: 20000 };

function squeezeCode(text) {
  // Replace long fenced code blocks with a short marker.
  return text.replace(/```[^\n]*\n([\s\S]*?)```/g, (m, body) => {
    const n = body.split("\n").length;
    return n > 12 ? `[代码块 ${n} 行，已省略]` : m;
  });
}

function clip(text, max) {
  const t = String(text || "").trim();
  return t.length > max ? t.slice(0, max) + "…" : t;
}

function line(ev) {
  if (ev.role === "user") return `用户：${clip(ev.text, LIMITS.user)}`;
  if (ev.role === "assistant") return `AI：${clip(squeezeCode(ev.text), LIMITS.assistant)}`;
  if (ev.role === "submitted") return `[AI 已通过 submit_update 提交档案变更] ${clip(ev.text, LIMITS.submitted)}`;
  const res = ev.result ? ` → ${clip(ev.result, LIMITS.tool).replace(/\n/g, " ⏎ ")}` : "";
  return `[工具 ${ev.name || "tool"}] ${clip(ev.text, LIMITS.tool)}${res}`;
}

/**
 * Build the excerpt. Returns null when there is nothing worth sending
 * (no user message, or nothing but chatter).
 */
export function dehydrate({ harness, cwd, events }) {
  if (!events.some((e) => e.role === "user")) return null;
  let lines = redactDeep(events).map((e) => ({ role: e.role, text: line(e) }));
  const total = () => lines.reduce((n, l) => n + l.text.length + 1, 0);
  // 1) drop tool lines from the middle, keeping the last ones
  if (total() > LIMITS.total) {
    const toolIdx = lines.map((l, i) => (l.role === "tool" ? i : -1)).filter((i) => i >= 0);
    const drop = new Set(toolIdx.slice(0, Math.max(0, toolIdx.length - 15)));
    lines = lines.filter((_, i) => !drop.has(i));
  }
  // 2) shorten assistant lines, oldest first
  for (let i = 0; i < lines.length && total() > LIMITS.total; i++) {
    if (lines[i].role === "assistant" && lines[i].text.length > 300) lines[i].text = lines[i].text.slice(0, 300) + "…";
  }
  // 3) still too long: keep the start and the end
  let body = lines.map((l) => l.text).join("\n");
  if (body.length > LIMITS.total) {
    const half = Math.floor(LIMITS.total / 2) - 50;
    body = `${body.slice(0, half)}\n…（中间省略）…\n${body.slice(-half)}`;
  }
  const header = `会话来源：${harness}${cwd ? `｜工作目录：${cwd}` : ""}`;
  return redact(`${header}\n${body}`);
}
