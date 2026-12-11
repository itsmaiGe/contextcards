// The archive repository's README: a getting-started checklist, the card list and status.
// Only the part between the markers is generated; anything outside is left alone.
import { CATEGORIES, CATEGORY_ORDER, modelReady } from "../shared/cards.mjs";

export const START = "<!-- contextcards:start -->";
export const END = "<!-- contextcards:end -->";
export const INSTALL_CMD = "curl -fsSL https://raw.githubusercontent.com/itsmaige/contextcards/main/install.sh | sh";
export const PROJECT_URL = "https://github.com/itsmaige/contextcards";

export function fmtTime(iso, timeZone) {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  try {
    const p = Object.fromEntries(
      new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false })
        .formatToParts(d)
        .map((x) => [x.type, x.value]),
    );
    return `${p.year}-${p.month}-${p.day} ${p.hour === "24" ? "00" : p.hour}:${p.minute}`;
  } catch {
    return iso.slice(0, 16).replace("T", " ") + " UTC";
  }
}

const cell = (s) => String(s || "").replace(/\|/g, "\\|").replace(/\n/g, " ");

export function renderSection({ repo, cards, devices, status, pending, failed, config }) {
  const tz = config.timezone || "Asia/Shanghai";
  const t = (iso) => fmtTime(iso, tz);
  const repoUrl = `https://github.com/${repo}`;
  const connected = devices.filter((d) => d.tools?.length);
  const step2 = connected.length > 0;
  const step3 = modelReady(status, config.model || {});
  const verified = step3 && connected.some((d) => d.verified === config.model.revision);
  const out = [];

  const steps = [
    `- [x] **① 创建档案库**`,
    step2
      ? `- [x] **② 连接电脑**：已连接 ${connected.map((d) => d.name).join("、")}。其他电脑运行同一行命令即可：\`${INSTALL_CMD}\``
      : `- [ ] **② 连接电脑**：在电脑终端运行下面这行命令，按提示登录 GitHub、选择这个仓库、填写模型 API Key。\n\n  \`\`\`sh\n  ${INSTALL_CMD}\n  \`\`\`\n`,
    step3
      ? `- [x] **③ 模型测试通过**：\`${status.model.name}\`，${t(status.model.at)}`
      : status.model?.error
        ? `- [ ] **③ 模型测试**：上次测试没有通过（${cell(status.model.error).slice(0, 200)}）。在电脑上运行 \`ctx model\` 重新填写。`
        : `- [ ] **③ 模型测试**：第 ② 步结束时会自动测试，通过后这里会打勾。`,
    verified ? "- [x] **④ AI 读写验证**" : "- [ ] **④ AI 读写验证**：运行 `ctx verify`，按提示提交测试资料，在新会话读回后再运行一次。",
    `- **手机（可选）**：在 ChatGPT 或 Claude 的设置里打开 GitHub 连接，授权时选择这个仓库，之后在对话里让它查阅档案即可（只读）。`,
  ];
  if (verified) out.push(`<details>\n<summary>开始使用（已完成）</summary>\n\n${steps.join("\n")}\n\n</details>`);
  else out.push(`## 开始使用\n\n${steps.join("\n")}`);

  out.push("## 档案");
  if (!cards.length) out.push("还没有档案。连接电脑后，AI 工具提交的内容会整理到这里。");
  for (const cat of CATEGORY_ORDER) {
    const list = cards.filter((c) => c.slug.startsWith(`${cat}/`));
    if (!list.length) continue;
    out.push(`### ${CATEGORIES[cat]}\n\n| 档案 | 简介 | 更新 |\n| --- | --- | --- |\n${list
      .map((c) => `| [${cell(c.title)}](cards/${c.slug}.md) | ${cell(c.summary)} | ${t(c.updated).slice(0, 10)} |`)
      .join("\n")}`);
  }

  const lines = [];
  if (pending?.length) lines.push(`- **待确认**：${pending.length} 个修改提议，[去查看](${repoUrl}/pulls)。合并后生效，不需要的直接关闭。`);
  else lines.push(`- **待确认**：没有`);
  if (status.model?.name) lines.push(`- **模型**：\`${status.model.name}\``);
  if (status.last_run?.at) {
    const r = status.last_run;
    lines.push(`- **最近整理**：${t(r.at)}，${r.error ? `出错：${cell(r.error).slice(0, 200)}` : r.summary || "完成"}`);
  }
  if (status.queue) {
    const q = status.queue;
    lines.push("- **收件箱**：待处理 " + q.pending + "，待重试 " + q.waiting + "，失败 " + q.failed);
    if (q.earliest) lines.push("- 最早可重试：" + t(q.earliest) + "。等待下次运行，或在到时后运行 `ctx sync`。");
  }
  if (status.pr_error) lines.push(`- **无法创建修改提议**：${cell(status.pr_error).slice(0, 200)}。请检查仓库权限与 Actions。`);
  if (failed?.length) lines.push(`- **整理失败**：${failed.length} 条，放在 \`inbox/failed/\`。移回 \`inbox/\` 会重新整理，直接删除则放弃。`);
  if (devices.length) lines.push(`- **电脑**：${devices.map((d) => `${d.name}（${t(d.connected_at).slice(0, 10)}）`).join("、")}`);
  out.push(`## 状态\n\n${lines.join("\n")}`);

  out.push(`<sub>这一段由 [ContextCards](${PROJECT_URL}) 自动生成，修改会被覆盖；写在标记之外的内容会保留。</sub>`);
  return `${START}\n${out.join("\n\n")}\n${END}`;
}

export function updateReadme(existing, section) {
  const text = existing || "# ContextCards 档案库\n";
  const s = text.indexOf(START);
  const e = text.indexOf(END);
  if (s >= 0 && e > s) return text.slice(0, s) + section + text.slice(e + END.length);
  return `${text.trimEnd()}\n\n${section}\n`;
}
