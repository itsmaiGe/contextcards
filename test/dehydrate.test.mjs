import { describe, it, expect } from "vitest";
import { dehydrate } from "../cli/src/dehydrate.mjs";
import { F } from "./fixtures.mjs";

describe("dehydrate", () => {
  it("returns null without user messages", () => {
    expect(dehydrate({ harness: "Codex", cwd: "/x", events: [{ role: "assistant", text: "hi" }] })).toBeNull();
  });

  it("keeps user words, shortens code and tool output, and redacts", () => {
    const code = "```bash\n" + Array.from({ length: 30 }, (_, i) => `echo ${i}`).join("\n") + "\n```";
    const out = dehydrate({
      harness: "Codex",
      cwd: "/Users/me/proj",
      events: [
        { role: "user", text: "把路由器 SSH 端口改成 2222" },
        { role: "assistant", text: `好的，执行：\n${code}` },
        { role: "tool", name: "exec_command", text: `sshpass -p ${F.sshpass} ssh root@192.168.31.1`, result: "line1\nline2\nOK" },
        { role: "submitted", text: "路由器 SSH 端口改为 2222" },
      ],
    });
    expect(out).toContain("会话来源：Codex｜工作目录：/Users/me/proj");
    expect(out).toContain("用户：把路由器 SSH 端口改成 2222");
    expect(out).toMatch(/\[代码块 3\d 行，已省略\]/);
    expect(out).not.toContain(F.sshpass);
    expect(out).toContain("[AI 已通过 submit_update 提交档案变更]");
  });

  it("stays under the size limit", () => {
    const events = [];
    for (let i = 0; i < 400; i++) {
      events.push({ role: "user", text: "问题 " + i + " " + "x".repeat(200) });
      events.push({ role: "assistant", text: "回答 " + "y".repeat(1400) });
      events.push({ role: "tool", name: "bash", text: "ls", result: "z".repeat(300) });
    }
    const out = dehydrate({ harness: "Claude Code", cwd: "", events });
    expect(out.length).toBeLessThan(21000);
  });
});
